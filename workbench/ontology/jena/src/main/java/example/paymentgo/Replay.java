package example.paymentgo;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.apache.jena.query.QueryExecution;
import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.rdf.model.Property;
import org.apache.jena.rdf.model.Resource;
import org.apache.jena.riot.RDFDataMgr;
import org.apache.jena.shacl.ShaclValidator;
import org.apache.jena.shacl.Shapes;
import org.apache.jena.vocabulary.RDF;

/** A narrow Java projection of the OWL entailments needed by the bundled PG-242 replay. */
public final class Replay {
    static final String PG = "https://paymentgo.example/ontology/delivery#";
    static final String EX = "https://paymentgo.example/demo/";
    static final String PROV = "http://www.w3.org/ns/prov#";
    private static final String CONSEQUENCES = """
        PREFIX pg: <https://paymentgo.example/ontology/delivery#>
        PREFIX owl: <http://www.w3.org/2002/07/owl#>
        PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
        CONSTRUCT {
          ?node pg:suggestsTool ?tool .
          ?run pg:hasEvidence ?receipt .
          ?receipt ?parent ?run .
          ?item a ?superclass .
        } WHERE {
          {
            pg:suggestsTool owl:propertyChainAxiom (pg:reusesCase pg:hasStep pg:usesTool) .
            ?node pg:reusesCase/pg:hasStep/pg:usesTool ?tool .
          } UNION {
            pg:evidenceFor owl:inverseOf pg:hasEvidence ; rdfs:subPropertyOf ?parent .
            ?receipt pg:evidenceFor ?run .
          } UNION {
            ?item a/rdfs:subClassOf+ ?superclass .
          }
        }
        """;

    private final Model base;
    private final Model observations;
    private final Shapes shapes;
    private final String classify;
    private final String method;
    final JsonObject reference;

    record Finding(boolean conforms, String code) {}

    private void verifyReceipt(Resource receipt, JsonObject row) {
        check(receipt.hasProperty(property("callId"), row.get("callId").getAsString())
                && receipt.getRequiredProperty(property("ok")).getBoolean() == row.get("ok").getAsBoolean(),
                "回执标识或工具状态不一致");
        var expected = row.getAsJsonObject("counts");
        Map.of("requestCount", "requests", "issuanceCount", "issuances", "eventCount", "successEvents")
                .forEach((key, alias) -> {
                    var number = expected.get(alias);
                    var values = receipt.listProperties(property(key)).toList();
                    check(number.isJsonNull() ? values.isEmpty()
                            : values.size() == 1 && values.get(0).getLong() == number.getAsLong(),
                            "业务计数不一致 " + alias);
                });
    }

    public Replay(Path folder) throws IOException {
        Model ontology = read(folder, "paymentgo.ttl");
        check(ontology.isIsomorphicWith(read(folder, "paymentgo.owl")), "OWL 与 Turtle 不一致");
        base = ontology.add(read(folder, "examples.ttl"));
        observations = read(folder, "runtime.ttl");
        shapes = Shapes.parse(read(folder, "shapes.ttl").getGraph());
        classify = Files.readString(folder.resolve("classify.rq"));
        method = Files.readString(folder.resolve("method.rq"));
        reference = JsonParser.parseString(Files.readString(folder.resolve("results.json"))).getAsJsonObject();
        Resource release = base.getResource(reference.get("iri").getAsString());
        String owl = "http://www.w3.org/2002/07/owl#";
        check(release.hasProperty(base.createProperty(owl + "versionInfo"), reference.get("version").getAsString())
                && release.hasProperty(base.createProperty(owl + "versionIRI"),
                    base.getResource(reference.get("versionIRI").getAsString())), "本体版本与参考结果不一致");
    }

    private static Model read(Path folder, String name) {
        return RDFDataMgr.loadModel(folder.resolve(name).toUri().toString());
    }

    private static void check(boolean ok, String message) {
        if (!ok) throw new IllegalStateException(message);
    }

    static Model project(Model graph) {
        try (QueryExecution query = QueryExecution.model(graph).query(CONSEQUENCES).build()) {
            return graph.add(query.execConstruct());
        }
    }

    /** Copy one run, its synthetic scope, and only the receipts and sources for that run. */
    Model scope(String requestId) {
        Model graph = ModelFactory.createDefaultModel().add(base);
        Resource run = observations.getResource(EX + requestId);
        check(run.hasProperty(RDF.type, observations.getResource(PG + "Run")), "运行编号缺失");
        graph.add(run.listProperties());
        run.listProperties(property("checksClaim")).forEachRemaining(link ->
            graph.add(link.getResource().listProperties()));
        Property derived = observations.createProperty(PROV + "wasDerivedFrom");
        observations.listSubjectsWithProperty(property("evidenceFor"), run).forEachRemaining(receipt -> {
            graph.add(receipt.listProperties());
            receipt.listProperties(derived).forEachRemaining(src -> graph.add(src.getResource().listProperties()));
        });
        return project(graph);
    }

    Property property(String name) {
        return observations.createProperty(PG + name);
    }

    Finding evaluate(Model scoped, String requestId) {
        boolean valid = ShaclValidator.get().validate(shapes, scoped.getGraph()).conforms();
        if (!valid) return new Finding(false, "EVIDENCE_REQUIRED");
        try (QueryExecution query = QueryExecution.model(scoped).query(classify)
                .substitution("run", scoped.getResource(EX + requestId)).build()) {
            var answers = query.execSelect();
            check(answers.hasNext(), "材料校验后未定位到本轮计数");
            String decision = answers.next().getLiteral("decision").getString();
            check(!answers.hasNext(), "本轮存在多组计数");
            return new Finding(true, decision);
        }
    }

    List<String> suggestedTools() {
        Model graph = project(ModelFactory.createDefaultModel().add(base));
        List<String> tools = new ArrayList<>();
        try (QueryExecution query = QueryExecution.model(graph).query(method).build()) {
            var rows = query.execSelect();
            while (rows.hasNext()) {
                var row = rows.next();
                if (!row.getResource("node").getURI().equals(EX + "ledgerNode")) continue;
                check("C42".equals(row.getLiteral("case").getString())
                        && "v2".equals(row.getLiteral("revision").getString())
                        && "H-736".equals(row.getLiteral("history").getString())
                        && row.getLiteral("index").getInt() == tools.size() + 1, "案例或历史编号不符");
                tools.add(row.getLiteral("tool").getString());
            }
        }
        return List.copyOf(tools);
    }

    List<Finding> compare() {
        check(suggestedTools().equals(List.of("logs", "ledger")), "未能按步骤推出预期只读工具");
        var rows = reference.getAsJsonArray("runs");
        Set<String> ids = new HashSet<>();
        List<Finding> findings = new ArrayList<>();
        JsonObject source = reference.getAsJsonObject("source");
        Resource digest = base.getResource("urn:sha256:" + source.get("sha256").getAsString());
        for (var element : rows) {
            var row = element.getAsJsonObject();
            String id = row.get("requestId").getAsString();
            check(ids.add(id), "重复的请求标识");
            Model graph = scope(id);
            Resource run = graph.getResource(EX + id);
            Resource receipt = graph.getResource(EX + row.get("callId").getAsString());
            check(run.hasProperty(property("sessionId"), source.get("sessionId").getAsString())
                    && run.getRequiredProperty(property("turn")).getInt() == row.get("turn").getAsInt()
                    && run.hasProperty(property("hasEvidence"), receipt)
                    && receipt.hasProperty(graph.createProperty(PROV + "wasDerivedFrom"), digest)
                    && receipt.hasProperty(graph.createProperty(PROV + "wasGeneratedBy"), run)
                    && receipt.hasProperty(RDF.type, graph.getResource(PG + "Evidence"))
                    && receipt.getRequiredProperty(property("sequence")).getInt() == row.get("seq").getAsInt(),
                    "运行归属或证据来源不一致");
            verifyReceipt(receipt, row);
            var finding = evaluate(graph, id);
            check(finding.conforms() == row.get("conforms").getAsBoolean()
                    && finding.code().equals(row.get("code").getAsString())
                    && !row.get("accepted").getAsBoolean(), "与 Python 复核结果不一致");
            findings.add(finding);
        }
        check(ids.size() == 3 && observations.listSubjectsWithProperty(RDF.type,
                observations.getResource(PG + "Run")).toSet().size() == ids.size(), "必须逐一核对三轮记录");
        return List.copyOf(findings);
    }

    public static void main(String[] args) throws IOException {
        Replay replay = new Replay(Path.of(args[0]).toAbsolutePath().normalize());
        List<Finding> findings = replay.compare();
        System.out.println("C42 v2 · H-736 · " + replay.suggestedTools());
        for (int i = 0; i < findings.size(); i++) {
            var finding = findings.get(i);
            System.out.printf("第 %d 轮 · SHACL %s · %s · %s%n", i + 1, finding.conforms(), finding.code(),
                    replay.reference.getAsJsonArray("runs").get(i).getAsJsonObject().get("decision").getAsString());
        }
        System.out.println("三轮与 Python 参考结果一致。未自动签收。");
    }
}
