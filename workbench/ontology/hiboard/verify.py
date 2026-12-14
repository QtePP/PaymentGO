"""Reproduce nine synthetic distribution checks with the sibling Python environment."""

from __future__ import annotations
import argparse
from collections import Counter
import json
from pathlib import Path

from owlrl import DeductiveClosure, OWLRL_Semantics
from pyshacl import validate
from rdflib import Graph, Namespace, RDF, OWL, RDFS
from rdflib.namespace import SH

ROOT = Path(__file__).resolve().parent
IRI = "https://paymentgo.example/ontology/hiboard"
H = Namespace(IRI + "#")
EX = Namespace("https://paymentgo.example/demo/hiboard/")
GROUPS = [
    ("PG-233", "游戏推荐", "可见、点击与进入目标游戏分别取证。", ["game-click", "game-open", "game-other"]),
    (
        "PG-222",
        "元服务",
        "打开结果和兜底动作分别核对。",
        ["service-retry", "service-open", "service-missing"],
    ),
    (
        "PG-194",
        "内容分发",
        "按卡位与实例键核对曝光，另按内容编号统计种类。",
        ["content-duplicate", "content-distinct", "content-partial"],
    ),
]
TYPES = {"PG-233": H.GameRun, "PG-222": H.ServiceRun, "PG-194": H.ContentRun}
RELATIONS = (H.visible, H.clicked, H.landed, H.attempted, H.fallback, H.planned, H.reported)


def read(file):
    return Graph().parse(ROOT / file, format="turtle")


def scope(examples, run):
    model = Graph()
    model += examples.triples((run, None, None))
    for rel in RELATIONS:
        for event in examples.objects(run, rel):
            model += examples.triples((event, None, None))
    return model


def word(graph, subject, prop):
    values = list(graph.objects(subject, prop))
    return str(values[0]) if len(values) == 1 else "未知"


def field(graph, subject, rel, prop):
    items = list(graph.objects(subject, rel))
    return word(graph, items[0], prop) if len(items) == 1 else "未知"


def content(graph, run, rel):
    return Counter(
        (word(graph, r, H.slot), word(graph, r, H.instanceKey), word(graph, r, H.contentId))
        for r in graph.objects(run, rel)
    )


def describe(keys):
    return (
        "、".join(
            slot + "#" + instance + " · " + item.removeprefix("content-")
            for slot, instance, item in sorted(keys.elements())
        )
        or "无"
    )


def evaluate(tbox, examples, shapes, req_id, key):
    run = EX[key]
    graph = tbox + scope(examples, run)
    if (run, RDF.type, TYPES[req_id]) not in graph or (run, H.checks, EX[req_id]) not in graph:
        raise ValueError("样例的需求范围不一致")
    DeductiveClosure(OWLRL_Semantics).expand(graph)
    conforms, report, _ = validate(
        graph, shacl_graph=shapes, js=False, do_owl_imports=False, inference="none"
    )
    gaps = sorted({str(m) for m in report.objects(None, SH.resultMessage)})
    metadata = {
        "id": key,
        "label": word(graph, run, RDFS.label),
        "conforms": bool(conforms),
        "gaps": gaps,
        "accepted": False,
        "evidence": [],
    }

    def show(label, value):
        metadata["evidence"].append({"label": label, "value": str(value)})

    def result(code, decision, reason):
        return {**metadata, "code": code, "decision": decision, "reason": reason}

    def pending(name, reason):
        if not gaps:
            gaps.append(reason)
        return result("EVIDENCE_REQUIRED", name, reason)

    if req_id == "PG-233":
        game = word(graph, run, H.gameId)
        visible = field(graph, run, H.visible, H.gameId)
        clicked = field(graph, run, H.clicked, H.gameId)
        landed = field(graph, run, H.landed, H.landingGameId)
        show("卡片可见", visible)
        show("点击目标", clicked)
        show("游戏落地", landed)
        if not conforms:
            return pending("是否进入游戏待核实", "卡片可见和点击回执不能代替目标页的落地证据。")
        if len(set(graph.objects(run, H.hasEvidence))) != 3:
            return pending("需独立回执", "可见、点击与落地必须来自三个独立记录。")
        if any(
            word(graph, event, prop) != word(graph, run, prop)
            for event in graph.objects(run, H.hasEvidence)
            for prop in (H.deliveryId, H.slot)
        ):
            return pending("回执归属待核实", "推荐批次或卡位不同，先排除刷新前的旧证据。")
        if visible == clicked == landed == game:
            return result("GAME_OPENED", "已进入目标游戏", "三段证据均指向 " + game + "，还需人工复核体验。")
        return result("GAME_FAILED", "目标游戏不一致", "可见、点击或落地编号与目标 " + game + " 不一致。")
    if req_id == "PG-222":
        requested = word(graph, run, H.serviceId)
        service = field(graph, run, H.attempted, H.serviceId)
        opened = field(graph, run, H.attempted, H.opened)
        fallback = field(graph, run, H.fallback, H.fallbackAction)
        has_fallback = bool(list(graph.objects(run, H.fallback)))
        show("目标元服务", requested)
        show("打开回执", {"true": "成功", "false": "失败"}.get(opened, "未知"))
        show("兜底动作", fallback if has_fallback else "无")
        if not conforms or requested != service:
            return pending("打开结果待核实", "需要同一元服务的独立打开回执，兜底页不能证明已打开。")
        if any(
            word(graph, event, H.attemptId) != word(graph, run, H.attemptId)
            for event in graph.objects(run, H.hasEvidence)
        ):
            return pending("尝试号待核实", "不能把不同打开尝试的结果与重试入口拼成一次成功。")
        if opened == "false" and fallback == "retry":
            return result(
                "SERVICE_FALLBACK",
                "打开失败，已显示重试入口",
                "元服务打开失败。retry 只表示可重试，未收到新的成功回执。",
            )
        if opened == "true" and not has_fallback:
            return result(
                "SERVICE_OPENED", "元服务已打开", "已收到 " + requested + " 的成功回执，当前样例无兜底冲突。"
            )
        return pending("结果需复核", "打开回执与兜底记录不符合本次演练约定。")
    plan = content(graph, run, H.planned)
    observed = content(graph, run, H.reported)
    show("计划展示", describe(plan))
    show("原始实报", describe(observed))
    show("来源完整", "是" if word(graph, run, H.sourceComplete) == "true" else "待核实")
    if not conforms:
        return pending("曝光计数待补证", "采集完整性或卡位实例未核实，不据此判断漏报。")
    if len({(p, i) for p, i, _ in plan}) != sum(plan.values()):
        return pending("计划需复核", "同一卡位和实例键只能映射到一次预期展示。")
    key_counts = Counter((p, i) for p, i, _ in observed.elements())
    if any(n > 1 for n in key_counts.values()):
        show("多出", describe(observed - plan))
        show("缺少", describe(plan - observed))
        return result(
            "DUPLICATE_EXPOSURE", "曝光实例重复", "相同卡位和实例键重复出现，即使总条数相同也要逐条核对。"
        )
    if plan != observed:
        return pending("展示实例不匹配", "需要确认原始回执与计划的逐卡位差异。")
    target = word(graph, run, H.targetContentId)
    detail = word(graph, run, H.detailContentId)
    show("点击与详情", target + " → " + detail)
    if detail != target or target not in {item for _, _, item in observed}:
        return pending("详情目标待核实", "详情回执与本轮已展示并点击的内容不一致。")
    count = sum(observed.values())
    distinct = len({item for _, _, item in observed})
    show("展示实例", count)
    show("内容种类", distinct)
    return result(
        "CONTENT_COUNTS",
        f"{count} 次展示，{distinct} 种内容",
        "不同卡位的同一内容要分别计曝光。按 contentId 去重仅用于统计内容种类。",
    )


def generate():
    tbox, examples, shapes = read("distribution.ttl"), read("examples.ttl"), read("shapes.ttl")
    metadata = tbox.value(predicate=RDF.type, object=OWL.Ontology)

    def leaf(term):
        return str(term).split("#")[-1]

    classes = [
        {"id": leaf(c), "label": word(tbox, c, RDFS.label), "description": word(tbox, c, RDFS.comment)}
        for c in sorted(tbox.subjects(RDF.type, OWL.Class))
    ]
    relations = [
        {
            "id": leaf(c),
            "label": word(tbox, c, RDFS.label),
            "from": leaf(tbox.value(c, RDFS.domain)),
            "to": leaf(tbox.value(c, RDFS.range)),
        }
        for c in sorted(tbox.subjects(RDF.type, OWL.ObjectProperty))
    ]
    groups = [
        {
            "reqId": req,
            "caseId": word(examples, EX[req], H.caseId),
            "history": word(examples, EX[req], H.history),
            "label": label,
            "title": word(examples, EX[req], RDFS.label),
            "rule": rule,
            "runs": [evaluate(tbox, examples, shapes, req, k) for k in keys],
        }
        for req, label, rule, keys in GROUPS
    ]
    expectations = [
        ("只收到点击回执时，能否保留落地未知？", ["EVIDENCE_REQUIRED", "GAME_OPENED", "GAME_FAILED"]),
        (
            "打开失败后出现重试，能否和真实打开区分？",
            ["SERVICE_FALLBACK", "SERVICE_OPENED", "EVIDENCE_REQUIRED"],
        ),
        (
            "能否区分实例重复、跨卡位曝光和采集缺口？",
            ["DUPLICATE_EXPOSURE", "CONTENT_COUNTS", "EVIDENCE_REQUIRED"],
        ),
    ]
    checks = [
        {"id": "CQ" + str(i), "question": q, "passed": [r["code"] for r in g["runs"]] == codes}
        for i, (g, (q, codes)) in enumerate(zip(groups, expectations), 1)
    ]
    if not all(c["passed"] for c in checks):
        raise ValueError("分发样例验证未通过")
    return {
        "iri": str(metadata),
        "version": word(tbox, metadata, OWL.versionInfo),
        "versionIRI": word(tbox, metadata, OWL.versionIRI),
        "synthetic": True,
        "confirmedPolicy": False,
        "classes": classes,
        "relations": relations,
        "groups": groups,
        "checks": checks,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    data = generate()
    args = parser.parse_args()
    path = ROOT / "results.json"
    if args.check:
        if data != json.loads(path.read_bytes()):
            raise ValueError("已有回放与新测结果不同")
    else:
        path.write_bytes((json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode())
    for group in data["groups"]:
        print(group["reqId"], *[r["decision"] for r in group["runs"]], sep=" · ")
