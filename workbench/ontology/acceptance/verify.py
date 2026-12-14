"""Check one PG-248 synthetic evidence packet. All ontology inputs are local files."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from owlrl import DeductiveClosure, OWLRL_Semantics
from pyshacl import validate
from rdflib import RDF, Graph, Literal, Namespace
from rdflib.namespace import SH

ROOT = Path(__file__).resolve().parent
A = Namespace("https://paymentgo.example/ontology/acceptance#")
EX = Namespace("urn:paymentgo:demo:PG-248:")
SCHEMA = "urn:paymentgo:acceptance:1"
EVENTS = ["通勤卡片曝光", "弱网命中缓存", "缓存过期", "联网刷新"]
FILES = {"taskReport": "task.json", "screenshotEvidence": "screen.png", "deviceLogEvidence": "device.log"}


def require(condition):
    if not condition:
        raise ValueError("输入不符合 PG-248 演练格式，检查字段、类型和版本。")


def record(value, keys):
    if value is None:
        return {}
    require(type(value) is dict and set(value) <= set(keys.split()))
    return value


def rows(value):
    if value is None:
        return []
    require(type(value) is list and all(type(row) is dict for row in value))
    return value


def put(graph, owner, key, value):
    if value is not None:
        require(type(value) in (str, int, bool))
        graph.add((owner, A[key], Literal(value)))


def strings(graph, owner, obj, keys):
    for key in keys.split():
        item = obj.get(key)
        if item is not None:
            require(type(item) is str)
            if item.strip():
                put(graph, owner, key, item)


def project_case(graph, node, identity, snapshot):
    """Retain distinct RDF nodes so duplicate steps and assertions cannot collapse."""
    graph.add((node, RDF.type, A.Case))
    strings(graph, node, identity, "tcId number")
    steps = rows(snapshot.get("aw_instance"))
    points = rows(snapshot.get("check_point_list"))
    put(graph, node, "stepCount", len(steps))
    put(graph, node, "pointCount", len(points))
    for index, step in enumerate(steps, 1):
        record(step, "action reqId revision")
        item = EX[f"{node.split(':')[-1]}-step-{index}"]
        graph.add((node, A.step, item))
        strings(graph, item, step, "action reqId")
        # Only the original R1 template omits its revision fields.
        rev = step.get("revision", 1)
        require(type(rev) is int and ("revision" not in step or rev > 1))
        put(graph, item, "revision", rev)
    tags = []
    for index, point in enumerate(points, 1):
        record(point, "property comparison value")
        item = EX[f"{node.split(':')[-1]}-point-{index}"]
        graph.add((node, A.checkpoint, item))
        put(graph, item, "position", index)
        strings(graph, item, point, "property comparison")
        value = point.get("value")
        put(graph, item, "value", value)
        if point.get("property") == "criteriaRevision":
            tags.append(value)
    for tag in tags or ["R1"]:
        put(graph, node, "revisionTag", tag)


def project_cloud(graph, obj):
    obj = record(obj, "reqId target readback execution")
    require(obj.get("reqId") is None or type(obj["reqId"]) is str)
    put(graph, EX.review, "cloudReqId", obj.get("reqId"))
    for key in ("target", "readback"):
        if obj.get(key) is None:
            continue
        fields = "tcId number aw_instance check_point_list" + (" id" if key == "readback" else "")
        case = record(obj[key], fields)
        graph.add((EX.review, A[key], EX[key]))
        strings(graph, EX[key], case, "id")
        project_case(graph, EX[key], case, case)
    if obj.get("execution") is None:
        return
    task = record(obj["execution"], "taskId readbackRef caseResults")
    graph.add((EX.review, A.execution, EX.task))
    strings(graph, EX.task, task, "taskId readbackRef")
    for index, outcome in enumerate(rows(task.get("caseResults")), 1):
        record(outcome, "tcId number executed result failureCause logs")
        case = record(outcome.get("executed"), "aw_instance check_point_list")
        node = EX[f"executed-{index}"]
        graph.add((EX.task, A.executed, node))
        project_case(graph, node, outcome, case)
        put(graph, EX.task, "result", outcome.get("result"))
        if "failureCause" in outcome:
            cause = outcome["failureCause"]
            if isinstance(cause, list):
                require(all(type(item) is str for item in cause))
                cause = json.dumps(cause) if cause else ""
            require(cause is None or type(cause) is str)
            put(graph, EX.task, "failureCause", cause or "")
        logs = outcome.get("logs")
        if logs is not None:
            if isinstance(logs, str):
                logs = [logs]
            require(type(logs) is list and all(type(item) is str for item in logs))
            put(graph, EX.task, "logCount", sum(bool(line.strip()) for line in logs))


def project_device(graph, obj):
    obj = record(obj, "reqId expected actual " + " ".join(FILES))
    graph.add((EX.review, A.device, EX.phone))
    strings(graph, EX.phone, obj, "reqId")
    for key, events in (
        ("baseline", EVENTS),
        ("expected", obj.get("expected")),
        ("actual", obj.get("actual")),
    ):
        if events is not None:
            require(type(events) is list and all(type(name) is str and name.strip() for name in events))
            # A sequence literal preserves order and repeated events; a set of predicates would lose both.
            put(graph, EX.phone, key, json.dumps(events, ensure_ascii=False, separators=(",", ":")))
    for key, ending in FILES.items():
        name = obj.get(key)
        if name is None:
            continue
        require(type(name) is str)
        match = re.fullmatch(r"PG-248(?:-R([1-9][0-9]*))?-" + re.escape(ending), name)
        rev = int(match[1] or 1) if match and match[1] != "1" else 0
        put(graph, EX.phone, "deviceRevision", rev)


def project(document):
    obj = record(document, "schema reqId workspaceId version revision expiresAfterSec stale cloud device")
    require(obj.get("schema") == SCHEMA)
    graph = Graph()
    graph.add((EX.review, RDF.type, A.Review))
    strings(graph, EX.review, obj, "reqId workspaceId version")
    for key, kind in (("revision", int), ("expiresAfterSec", int), ("stale", bool)):
        require(obj.get(key) is None or type(obj[key]) is kind)
        put(graph, EX.review, key, obj.get(key))
    rev = obj.get("revision")
    if rev:
        suffix = f"-R{rev}" if rev > 1 else ""
        put(graph, EX.review, "revisionTag", f"R{rev}")
        put(graph, EX.review, "expectedReadback", f"READ-PG-248-01{suffix}")
        put(graph, EX.review, "expectedTask", f"TASK-PG-248-01{suffix}")
    if obj.get("cloud") is not None:
        project_cloud(graph, obj["cloud"])
    if obj.get("device") is not None:
        project_device(graph, obj["device"])
    return graph


def report(code, conforms, reasons):
    return {"code": code, "conforms": conforms, "accepted": False, "reasons": sorted(set(reasons))}


def evaluate(document):
    """A valid packet may still have gaps or failures. Never infer human approval."""
    graph = project(document)
    graph.parse(ROOT / "acceptance.ttl", format="turtle")
    DeductiveClosure(OWLRL_Semantics).expand(graph)
    shapes = Graph().parse(ROOT / "shapes.ttl", format="turtle")
    ok, details, _ = validate(graph, shacl_graph=shapes, do_owl_imports=False, advanced=False, js=False)
    if not ok:
        return report(
            "EVIDENCE_REQUIRED", False, [str(msg) for msg in details.objects(None, SH.resultMessage)]
        )
    query = (ROOT / "classify.rq").read_text(encoding="utf-8")
    results = list(graph.query(query))
    require(results)
    for code in ("CLOUD_MISMATCH", "DEVICE_MISMATCH", "REVIEW"):
        reasons = [str(row.reason) for row in results if str(row.code) == code]
        if reasons:
            return report(code, True, reasons)
    raise ValueError("未识别的业务判定。")


def unique(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs))
    return obj


def main():
    try:
        require(len(sys.argv) == 2)
        sample = json.loads(Path(sys.argv[1]).read_bytes(), object_pairs_hook=unique)
        result = evaluate(sample)
        status = 0
    except (ValueError, OSError, RecursionError):
        result = report("EVIDENCE_REQUIRED", False, ["格式、字段或本地文件不符，请检查 PG-248 演练包。"])
        status = 2
    sys.stdout.buffer.write((json.dumps(result, ensure_ascii=False) + "\n").encode("utf-8"))
    return status


if __name__ == "__main__":
    sys.exit(main())
