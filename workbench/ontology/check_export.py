"""Validate a local PaymentGo exported method graph from this directory."""
import json
from pathlib import Path

from rdflib import Graph, Namespace, RDF
from owlrl import DeductiveClosure, OWLRL_Semantics
from pyshacl import validate

ROOT = Path(__file__).resolve().parent
PG = Namespace("https://paymentgo.example/ontology/delivery#")


def run(folder):
    base = Path(folder)
    schema = Graph().parse(base / "paymentgo.ttl", format="turtle")
    example = Graph().parse(base / "case.ttl", format="turtle")
    shapes = Graph().parse(base / "shapes.ttl", format="turtle")
    if len(set(example.subjects(RDF.type, PG.CaseVersion))) != 1:
        raise ValueError("请单独核对一份已复核版本")
    if any(example.triples((None, RDF.type, PG.Run))):
        raise ValueError("方法引用包不接收当次运行声明")
    graph = schema + example
    DeductiveClosure(OWLRL_Semantics).expand(graph)
    conform, _, errors = validate(graph, shacl_graph=shapes, do_owl_imports=False, advanced=False, js=False)
    if not conform:
        raise ValueError(errors)
    found = [{k: str(v) for k, v in row.asdict().items()}
             for row in graph.query((base / "method.rq").read_text(encoding="utf-8"))]
    if not found or sorted(int(r["index"]) for r in found) != list(range(1, len(found)+1)):
        raise ValueError("建议工具未能逐步推导，或执行顺序不连续")
    return {"conforms": True, "steps": found, "accepted": False}


if __name__ == "__main__":
    print(json.dumps(run(ROOT), ensure_ascii=False, indent=2))
