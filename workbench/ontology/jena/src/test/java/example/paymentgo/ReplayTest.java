package example.paymentgo;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import org.apache.jena.rdf.model.Resource;
import org.apache.jena.vocabulary.RDF;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class ReplayTest {
    private static Replay replay;

    @BeforeAll
    static void load() throws IOException {
        replay = new Replay(Path.of(System.getProperty("ontologyDir")).toAbsolutePath().normalize());
    }

    private static String request(int turn) {
        return replay.reference.getAsJsonArray("runs").get(turn - 1).getAsJsonObject()
                .get("requestId").getAsString();
    }

    @Test
    void matchesPythonAndKeepsEvidenceValidityDistinctFromAcceptance() {
        assertEquals(List.of(new Replay.Finding(true, "DUPLICATE_EVENT"),
                             new Replay.Finding(false, "EVIDENCE_REQUIRED"),
                             new Replay.Finding(true, "MULTIPLE_ISSUANCES")), replay.compare());
    }

    @Test
    void suggestionsNeedTheDeclaredPropertyChainAndCaseId() {
        assertEquals(List.of("logs", "ledger"), replay.suggestedTools());
    }

    @Test
    void aFailedToolCannotBorrowCountsFromAnyOtherTurn() {
        var graph = replay.scope(request(2));
        assertEquals(1, graph.listSubjectsWithProperty(RDF.type, graph.getResource(Replay.PG + "Run")).toSet().size());
        assertFalse(graph.contains(null, replay.property("issuanceCount")));
        assertFalse(graph.containsResource(graph.getResource(Replay.EX + request(1))));
        assertFalse(graph.containsResource(graph.getResource(Replay.EX + request(3))));
        assertFalse(replay.evaluate(graph, request(2)).conforms());
    }

    @Test
    void removingTheLedgerCountRequiresNewEvidence() {
        var graph = replay.scope(request(1));
        graph.removeAll(null, replay.property("issuanceCount"), null);
        assertEquals(new Replay.Finding(false, "EVIDENCE_REQUIRED"), replay.evaluate(graph, request(1)));
    }

    @Test
    void aHistoricalSuccessCannotProvideAcceptance() {
        var graph = replay.scope(request(1));
        Resource run = graph.getResource(Replay.EX + request(1));
        assertTrue(graph.containsResource(graph.getResource(Replay.EX + "H-736")));
        run.addLiteral(replay.property("accepted"), true);
        assertEquals(new Replay.Finding(false, "EVIDENCE_REQUIRED"), replay.evaluate(graph, request(1)));
    }

    @Test
    void aReceiptBoundToMultipleActivitiesFailsValidation() {
        var graph = replay.scope(request(1));
        Resource run = graph.getResource(Replay.EX + request(1));
        run.getPropertyResourceValue(replay.property("hasEvidence"))
                .addProperty(replay.property("evidenceFor"), graph.getResource(Replay.EX + "other"));
        assertFalse(replay.evaluate(graph, request(1)).conforms());
    }
}
