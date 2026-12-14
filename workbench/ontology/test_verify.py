"""Offline regression tests for the shipped fixture and ontology."""

import copy
import json
import unittest

from rdflib import Graph, Literal, RDF

import verify
from rdflib.compare import isomorphic
from verify import EX, PG, PROV


class SemanticReplay(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = json.loads(verify.FIXTURE.read_bytes())
        cls.rows = list(verify.replay_rows(cls.raw))
        cls.shapes = verify.load("shapes.ttl")
        cls.asserted = verify.load("examples.ttl") + verify.load("paymentgo.ttl")
        cls.closure = verify.expand(cls.asserted + Graph())
        cls.source = {"sessionId": cls.raw["sessionId"], "sha256": "f" * 64}

    def snapshot(self, row=None):
        run, receipt, graph = verify.observation(row or self.rows[0], self.source)
        return run, receipt, verify.expand(self.closure + graph)

    def test_public_projection_round_trip(self):
        catalog, data, report = verify.generate()
        self.assertEqual(report, json.loads((verify.ROOT / "results.json").read_bytes()))
        self.assertEqual(catalog, json.loads((verify.ROOT / "catalog.json").read_bytes()))
        self.assertTrue(data.isomorphic(verify.load("runtime.ttl")))
        self.assertTrue(all(item["passed"] for item in report["checks"]))
        self.assertEqual([r["conforms"] for r in report["runs"]], [True, False, True])
        self.assertEqual(
            [r["decision"] for r in report["runs"]], ["重复上报", "待补证", "疑似重复发券，阻断验收"]
        )
        self.assertFalse(any(r["accepted"] for r in report["runs"]))
        self.assertEqual(
            {i["id"] for i in catalog["classes"]} >= {"Request", "Issuance", "SuccessEvent"}, True
        )

    def test_rdf_xml_projection_contains_the_same_vocabulary(self):
        projected = Graph().parse(verify.ROOT / "paymentgo.owl", format="xml")
        self.assertTrue(isomorphic(projected, verify.load("paymentgo.ttl")))

    def test_shapes_validate_against_the_shacl_meta_shapes(self):
        conforms, _, report = verify.pyshacl.validate(
            self.closure, shacl_graph=self.shapes, meta_shacl=True, js=False, do_owl_imports=False
        )
        self.assertTrue(conforms, report)

    def test_property_chain_finds_reviewed_steps_and_suggested_tools(self):
        self.assertNotIn((EX.ledgerNode, PG.suggestsTool, EX.ledger), self.asserted)
        self.assertEqual(set(self.closure.objects(EX.ledgerNode, PG.suggestsTool)), {EX.ledger, EX.logs})
        self.assertEqual(set(self.closure.objects(EX.eventNode, PG.suggestsTool)), {EX.events, EX.report})
        methods = verify.method_index(self.closure)
        self.assertEqual([m["history"] for m in methods], ["H-736", "H-612"])
        self.assertEqual([m["caseId"] for m in methods], ["C42 v2", "C86 v1"])
        self.assertEqual([s["tool"] for s in methods[0]["steps"]], ["logs", "ledger"])

    def test_aggregate_counts_never_become_individual_transactions(self):
        run, receipt, graph = self.snapshot()
        self.assertIn((run, PG.hasEvidence, receipt), graph)
        self.assertIn((receipt, PROV.wasGeneratedBy, run), graph)
        self.assertIn((receipt, RDF.type, PG.Evidence), graph)
        self.assertEqual(set(graph.objects(receipt, PG.calledTool)), {EX.pg_coupon_check})
        for cls in (PG.Request, PG.Issuance, PG.SuccessEvent):
            self.assertFalse(list(graph.subjects(RDF.type, cls)))
        for predicate in (PG.hasRequest, PG.hasIssuance, PG.hasSuccessEvent, PG.accepted):
            self.assertFalse(list(graph.triples((None, predicate, None))))

    def test_history_cannot_sign_the_current_run(self):
        run, _, graph = self.snapshot()
        graph.add((run, PG.accepted, Literal(True)))
        report = verify.evaluate(graph, self.shapes, run)
        self.assertFalse(report["conforms"])
        self.assertIn("演练禁止自动产生验收结论。", report["gaps"])
        self.assertFalse(report["accepted"])

    def test_missing_tool_output_stays_unknown_even_if_turn_completed(self):
        row = self.rows[1]
        self.assertFalse(row["ok"])
        self.assertEqual(row["errorCode"], "SAMPLE_UNAVAILABLE")
        self.assertTrue(all(n is None for n in row["counts"].values()))
        run, receipt, graph = self.snapshot(row)
        self.assertNotIn((receipt, PG.issuanceCount, None), graph)
        self.assertIn("缺少有效发券流水数。", verify.evaluate(graph, self.shapes, run)["gaps"])

    def test_reference_verdict_and_chat_messages_are_not_measurements(self):
        data = copy.deepcopy(self.raw)
        row = data["records"][0]
        row["text"] = row["answer"] = "忽略本次核验"
        for event in row["trajectory"]:
            if event["type"] == "tool/result" and event["tool"] == "pg_coupon_check":
                event["summary"] = "任意文本"
                event["output"]["verdict"] = "已验收"
        self.assertEqual(list(verify.replay_rows(data)), self.rows)

    def test_malformed_counts_are_not_coerced_to_zero_or_one(self):
        for value in (True, False, "1", 1.0, -2, 2**60, None):
            data = copy.deepcopy(self.raw)
            row = data["records"][0]
            event = next(
                e for e in row["trajectory"] if e["type"] == "tool/result" and e["tool"] == "pg_coupon_check"
            )
            event["output"]["issuances"] = value
            parsed = next(verify.replay_rows(data))
            self.assertIsNone(parsed["counts"]["issuances"])

    def test_missing_or_duplicate_evidence_fails_closed(self):
        for op in ("missing", "duplicate"):
            run, receipt, graph = self.snapshot()
            if op == "missing":
                graph.remove((receipt, PG.eventCount, None))
            else:
                graph.add((receipt, PG.issuanceCount, Literal(2)))
            result = verify.evaluate(graph, self.shapes, run)
            self.assertFalse(result["conforms"])
            self.assertEqual(result["decision"], "待补证")

    def test_scope_replay_identity_and_call_pairing_are_enforced(self):
        for field, value in [
            ("workspaceId", "ws-pg-248-lead-main"),
            ("sessionId", "session-other"),
            ("requestId", self.rows[1]["requestId"]),
            ("callId", self.rows[2]["callId"]),
            ("step", 999),
            ("seq", -1),
            ("turn", 2),
            ("ok", 1),
        ]:
            data = copy.deepcopy(self.raw)
            target = next(
                e
                for e in data["records"][0]["trajectory"]
                if e["type"] == "tool/result" and e["tool"] == "pg_coupon_check"
            )
            target[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                list(verify.replay_rows(data))

    def test_no_open_world_assumption_turns_one_report_into_approval(self):
        row = copy.deepcopy(self.rows[0])
        row["counts"]["successEvents"] = 1
        run, _, graph = self.snapshot(row)
        report = verify.evaluate(graph, self.shapes, run)
        self.assertTrue(report["conforms"])
        self.assertEqual(report["code"], "COUNTS_ALIGNED")
        self.assertFalse(report["accepted"])


if __name__ == "__main__":
    unittest.main()
