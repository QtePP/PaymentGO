"""Generate a small, offline delivery ontology catalog and a verified replay report."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

import owlrl
import pyshacl
import rdflib
from rdflib import Graph, Literal, Namespace, OWL, RDF, RDFS, URIRef
from rdflib.compare import isomorphic

ROOT = Path(__file__).resolve().parent
FIXTURE = ROOT.parent / "fixtures" / "runtime-replay.json"
PG = Namespace("https://paymentgo.example/ontology/delivery#")
EX = Namespace("https://paymentgo.example/demo/")
PROV = Namespace("http://www.w3.org/ns/prov#")
SH = Namespace("http://www.w3.org/ns/shacl#")
RUN_SPACE = "ws-pg-242-lead-main"
COUNTS = {"requests": PG.requestCount, "issuances": PG.issuanceCount, "successEvents": PG.eventCount}
ENGINE = {"rdflib": rdflib.__version__, "owlrl": owlrl.__version__, "pyshacl": pyshacl.__version__}


def require(test, message):
    if not test:
        raise ValueError(message)


def load(name):
    return Graph().parse(ROOT / name, format="turtle")


def text(graph, node, predicate):
    obj = graph.value(node, predicate, any=False)
    require(obj is not None, f"缺少 {node} 的 {predicate}")
    return str(obj)


def local(iri):
    require(str(iri).startswith(str(PG)), "目录引用了未知命名空间")
    return str(iri).split("#")[-1]


def metadata(tbox):
    subject = tbox.value(predicate=RDF.type, object=OWL.Ontology, any=False)
    require(subject is not None, "缺少本体声明")
    return {
        "iri": str(subject),
        "version": text(tbox, subject, OWL.versionInfo),
        "versionIRI": text(tbox, subject, OWL.versionIRI),
    }


def catalog(tbox):
    def entries(kind):
        return sorted(tbox.subjects(RDF.type, kind))

    classes = [
        {"id": local(cls), "label": text(tbox, cls, RDFS.label), "description": text(tbox, cls, RDFS.comment)}
        for cls in entries(OWL.Class)
    ]
    relations = [
        {
            "id": local(prop),
            "label": text(tbox, prop, RDFS.label),
            "from": local(text(tbox, prop, RDFS.domain)),
            "to": local(text(tbox, prop, RDFS.range)),
        }
        for prop in entries(OWL.ObjectProperty)
    ]
    attributes = [
        {
            "id": local(prop),
            "label": text(tbox, prop, RDFS.label),
            "datatype": text(tbox, prop, RDFS.range).split("#")[-1],
        }
        for prop in entries(OWL.DatatypeProperty)
    ]
    return {
        **metadata(tbox),
        "label": text(tbox, URIRef(metadata(tbox)["iri"]), RDFS.label),
        "classes": classes,
        "relations": relations,
        "attributes": attributes,
    }


def render(data):
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


DECISIONS = {
    "DUPLICATE_EVENT": (
        "重复上报",
        "本轮只有一笔发券流水，却有多条原始成功事件。运营汇总是否多计仍需另取证。",
    ),
    "EVIDENCE_REQUIRED": ("待补证", "本轮计数不能支撑判断。历史成功和会话正常结束均不能替代当前工具凭证。"),
    "MULTIPLE_ISSUANCES": (
        "疑似重复发券，阻断验收",
        "一份领取预期只有一张券，实报发券流水大于一笔，需复核业务关联与补偿记录。",
    ),
    "COUNTS_ALIGNED": (
        "计数一致，待人工复核",
        "本轮发券和成功事件均为一条，仍需人工核对页面表现与汇总回执。",
    ),
}


def replay_rows(document):
    """Select the two paired, scoped tool events; never use prompts, answers or model conclusions."""
    require(document["workspaceId"] == RUN_SPACE, "工作区不一致")
    session = document["sessionId"]
    require(re.fullmatch("session-[a-f0-9]{32}", session), "会话编号无效")
    req_ids, calls = set(), set()
    last_seq = -1
    require(len(document["records"]) == 3, "演练需提供完整的三轮回放")
    for number, record in enumerate(document["records"], 1):
        request_id = record["requestId"]
        require(
            re.fullmatch("req-[a-f0-9]{32}", request_id) and request_id not in req_ids, "请求编号无效或重复"
        )
        req_ids.add(request_id)
        events = record["trajectory"]
        require(
            events and events[-1]["type"] == "turn/end" and events[-1].get("ok") is True, "缺少完整结束回执"
        )
        require(sum(e["type"] == "turn/start" for e in events) == 1, "轮次开始回执错误")
        tools = []
        for e in events:
            require(
                e["workspaceId"] == RUN_SPACE and e["sessionId"] == session and e["requestId"] == request_id,
                "回执跨工作区、会话或请求",
            )
            require(type(e["seq"]) is int and e["seq"] > last_seq, "回执序号乱序或重复")
            last_seq = e["seq"]
            if e["type"] != "agent/inbox/spliced":
                require(type(e.get("turn")) is int and e["turn"] == number, "轮次错误")
            if e["type"] in ("tool/call", "tool/result"):
                tools.append(e)
        require(len(tools) == 4, "需两次独立工具调用及对应回执")
        for i, expected in enumerate(("pg_requirement", "pg_coupon_check")):
            call, result = tools[i * 2 : i * 2 + 2]
            tool_id = call["callId"]
            require(re.fullmatch("pg_[a-f0-9]{32}", tool_id) and tool_id not in calls, "工具编号无效或重复")
            calls.add(tool_id)
            require(
                call["type"] == "tool/call"
                and result["type"] == "tool/result"
                and call["tool"] == result["tool"] == expected
                and result["callId"] == tool_id
                and call["input"]["reqId"] == "PG-242"
                and call["step"] == result["step"]
                and type(result["ok"]) is bool,
                "工具调用与本轮结果不一致",
            )
        first, receipt = tools[1], tools[3]
        require(
            first["ok"] and first["output"]["reqId"] == "PG-242" and first["output"]["version"] == "v1.9",
            "目标需求或快照版本不符",
        )
        require(isinstance(receipt.get("output"), dict), "缺少工具输出")
        output = receipt["output"] if receipt["ok"] else {}
        counts = {}
        for k in COUNTS:
            n = output.get(k)
            counts[k] = n if type(n) is int and 0 <= n <= 2**53 - 1 else None
        yield {
            "turn": number,
            "requestId": request_id,
            "callId": receipt["callId"],
            "seq": receipt["seq"],
            "counts": counts,
            "ok": receipt["ok"],
            "errorCode": None
            if receipt["ok"]
            else (
                "SAMPLE_UNAVAILABLE"
                if receipt["output"].get("code") == "SAMPLE_UNAVAILABLE"
                else "TOOL_ERROR"
            ),
        }


def observation(row, source):
    run = EX[row["requestId"]]
    receipt = EX[row["callId"]]
    evidence = Graph()
    evidence.bind("pg", PG)
    evidence.bind("ex", EX)
    digest = URIRef("urn:sha256:" + source["sha256"])
    evidence.add((digest, RDF.type, PROV.Entity))
    evidence.add((run, RDF.type, PG.Run))
    evidence.add((run, PG.inScope, EX["PG-242"]))
    # Each hypothetical check gets its own synthetic scope. No raw transaction identity is asserted.
    scope = EX["context-" + row["requestId"]]
    evidence.add((scope, RDF.type, PG.Claim))
    evidence.add((scope, PROV.wasDerivedFrom, EX.oneClaim))
    evidence.add((run, PG.checksClaim, scope))
    for node in [EX.ledgerNode, EX.eventNode]:
        evidence.add((run, PG.consults, node))
    for predicate, item in [
        (PG.identifier, row["requestId"]),
        (PG.turn, row["turn"]),
        (PG.sessionId, source["sessionId"]),
        (PG.workspace, RUN_SPACE),
    ]:
        evidence.add((run, predicate, Literal(item)))
    evidence.add((receipt, RDF.type, PG.CountEvidence))
    evidence.add((receipt, PG.evidenceFor, run))
    evidence.add((receipt, PG.calledTool, EX.pg_coupon_check))
    evidence.add((receipt, PROV.wasDerivedFrom, digest))
    for predicate, item in [
        (PG.callId, row["callId"]),
        (PG.sequence, row["seq"]),
        (PG.ok, row["ok"]),
        (PG.errorCode, row["errorCode"]),
        *((predicate, row["counts"][k]) for k, predicate in COUNTS.items()),
    ]:
        if item is not None:
            evidence.add((receipt, predicate, Literal(item)))
    return run, receipt, evidence


def expand(graph):
    owlrl.DeductiveClosure(owlrl.OWLRL_Semantics).expand(graph)
    return graph


def validate(graph, shapes):
    conforms, report, _ = pyshacl.validate(
        graph, shacl_graph=shapes, inference="none", do_owl_imports=False, advanced=False, js=False
    )
    messages = sorted({str(msg) for msg in report.objects(None, SH.resultMessage)})
    require(conforms or messages, "校验未返回可用诊断")
    return bool(conforms), messages


def evaluate(graph, shapes, run):
    conforms, gaps = validate(graph, shapes)
    code = "EVIDENCE_REQUIRED"
    if conforms:
        rows = list(
            graph.query((ROOT / "classify.rq").read_text(encoding="utf-8"), initBindings={"run": run})
        )
        if len(rows) == 1:
            code = str(rows[0]["decision"])
            if code == "EVIDENCE_REQUIRED":
                gaps.append("发券与成功事件无法成对解释，请核对缺失或冲突的业务记录。")
        else:
            gaps.append("未定位到唯一的本轮业务计数。")
    decision, reason = DECISIONS[code]
    return {
        "decision": decision,
        "code": code,
        "reason": reason,
        "gaps": gaps,
        "conforms": conforms,
        "accepted": False,
    }


def method_index(closure):
    methods = {}
    for record in closure.query((ROOT / "method.rq").read_text(encoding="utf-8")):
        identifier = str(record["case"]) + " " + str(record["revision"])
        item = methods.setdefault(
            identifier,
            {
                "caseId": identifier,
                "history": str(record["history"]),
                "condition": str(record["condition"]),
                "exception": str(record["exception"]),
                "steps": [],
            },
        )
        item["steps"].append(
            {
                "position": int(record["index"]),
                "label": str(record["step"]),
                "tool": str(record["tool"]),
                "toolName": str(record["toolName"]),
            }
        )
    return list(methods.values())


def generate():
    raw = FIXTURE.read_bytes().replace(b"\r\n", b"\n")
    document = json.loads(raw)
    source = {k: document[k] for k in ["sessionId", "recordedAt", "version"]}
    source["sha256"] = hashlib.sha256(raw).hexdigest()
    tbox, examples, shapes = load("paymentgo.ttl"), load("examples.ttl"), load("shapes.ttl")
    base = tbox + examples
    closure = expand(base)
    methods = method_index(closure)
    require(methods and methods[0]["caseId"] == "C42 v2", "找不到复核方法")
    report = {
        **metadata(tbox),
        "reqId": "PG-242",
        "source": source,
        "engine": ENGINE,
        "methods": methods,
        "mapping": "本体演练显式关联 C42 v2 与 C86 v1。DSH 工具只提供本轮聚合回执。",
        "runs": [],
        "checks": [],
    }
    data = Graph()
    data.bind("pg", PG)
    data.bind("ex", EX)
    inferred = []
    for row in replay_rows(document):
        run, receipt, evidence = observation(row, source)
        data += evidence
        graph = expand(closure + evidence)
        inferred.append(
            (run, PG.hasEvidence, receipt) in graph
            and (receipt, RDF.type, PG.Evidence) in graph
            and (receipt, PROV.wasGeneratedBy, run) in graph
        )
        report["runs"].append(
            {
                **row,
                "caseId": methods[0]["caseId"],
                "history": methods[0]["history"],
                **evaluate(graph, shapes, run),
            }
        )

    def check(key, question, rule):
        report["checks"].append({"id": key, "question": question, "passed": bool(rule)})

    check(
        "CQ1",
        "能按案例版本推出建议工具，同时保留历史成功编号吗？",
        (EX.ledgerNode, PG.suggestsTool, EX.ledger) not in examples
        and (EX.ledgerNode, PG.suggestsTool, EX.ledger) in closure
        and methods[0]["history"] == "H-736"
        and {s["tool"] for s in methods[0]["steps"]} == {"ledger", "logs"},
    )
    check("CQ2", "工具回执能否反向定位本轮运行并保留证据来源？", bool(inferred) and all(inferred))
    check("CQ3", "两次请求只发一张券时是否避免误判重复发券？", report["runs"][0]["code"] == "DUPLICATE_EVENT")
    check(
        "CQ4",
        "工具失败时是否保持未知并给出证据缺口？",
        not report["runs"][1]["conforms"] and report["runs"][1]["code"] == "EVIDENCE_REQUIRED",
    )
    check("CQ5", "两笔实际发券流水能否触发阻断？", report["runs"][2]["code"] == "MULTIPLE_ISSUANCES")
    check(
        "CQ6",
        "能否避免把历史成功当成当前签收？",
        all(not row["accepted"] for row in report["runs"])
        and not list(closure.triples((None, PG.accepted, None))),
    )
    require(len(report["runs"]) == 3 and all(c["passed"] for c in report["checks"]), "三轮语义回归未通过")
    return catalog(tbox), data, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="核对已有发布物，不改文件")
    args = parser.parse_args()
    vocabulary, data, report = generate()
    for name, content in [("catalog.json", vocabulary), ("results.json", report)]:
        path = ROOT / name
        if args.check:
            require(json.loads(path.read_bytes()) == content, f"{name} 与输入不符")
        else:
            path.write_bytes(render(content).encode("utf-8"))
    for name, graph, syntax in [
        ("runtime.ttl", data, "turtle"),
        ("paymentgo.owl", load("paymentgo.ttl"), "xml"),
    ]:
        path = ROOT / name
        if args.check:
            require(isomorphic(graph, Graph().parse(path, format=syntax)), f"{name} 与源图不一致")
        else:
            path.write_bytes(graph.serialize(format=syntax, encoding="utf-8").rstrip() + b"\n")

    for row in report["runs"]:
        print(f"第 {row['turn']} 轮 · {row['decision']} · 缺口 {len(row['gaps'])} 项")
    print(f"能力问题 {len(report['checks'])} 项通过，未生成任何自动签收。")


if __name__ == "__main__":
    main()
