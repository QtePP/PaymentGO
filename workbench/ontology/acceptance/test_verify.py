"""Offline acceptance checks. Only the JSON evidence and sibling ontology files are used."""

from __future__ import annotations

import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from verify import A, EX, ROOT, evaluate, project, DeductiveClosure, OWLRL_Semantics


def sample():
    return json.loads((ROOT / "sample.json").read_bytes())


def r2():
    packet = sample()
    packet.update(revision=2, expiresAfterSec=360)
    cloud = packet["cloud"]
    for case in (cloud["target"], cloud["readback"], cloud["execution"]["caseResults"][0]["executed"]):
        case["aw_instance"][0]["revision"] = 2
        case["check_point_list"][0]["value"] = 360
        case["check_point_list"].append({"property": "criteriaRevision", "comparison": "eq", "value": "R2"})
    cloud["readback"]["id"] += "-R2"
    cloud["execution"]["readbackRef"] += "-R2"
    cloud["execution"]["taskId"] += "-R2"
    cloud["execution"]["caseResults"][0]["logs"] = ["TASK-PG-248-01-R2 · PG-248_API_001 · 断言命中"]
    for key in ("taskReport", "screenshotEvidence", "deviceLogEvidence"):
        packet["device"][key] = packet["device"][key].replace("PG-248-", "PG-248-R2-")
    return packet


class EvidenceTests(unittest.TestCase):
    def check(self, data, code):
        before = copy.deepcopy(data)
        result = evaluate(data)
        self.assertEqual(data, before)
        self.assertEqual(result["code"], code, result)
        self.assertIs(result["conforms"], code != "EVIDENCE_REQUIRED")
        self.assertIs(result["accepted"], False)
        self.assertTrue(result["reasons"])

    def test_owl_chain_links_three_distinct_snapshots(self):
        graph = project(sample())
        graph.parse(ROOT / "acceptance.ttl", format="turtle")
        self.assertFalse(list(graph.objects(EX.review, A.actualCase)))
        DeductiveClosure(OWLRL_Semantics).expand(graph)
        self.assertEqual(list(graph.objects(EX.review, A.actualCase)), [EX["executed-1"]])
        self.assertEqual(
            set(graph.objects(EX.review, A.observed)), {EX.target, EX.readback, EX["executed-1"]}
        )

    def test_complete_material_allows_only_review(self):
        self.check(sample(), "REVIEW")
        self.check(r2(), "REVIEW")

    def test_missing_or_superseded_report(self):
        for changes in [
            {"reqId": "PG-242"},
            {"version": "v2.1"},
            {"workspaceId": "ws-pg-242"},
            {"stale": True},
            {"cloud": None},
            {"device": None},
            {"stale": True, "cloud": None, "device": None, "expiresAfterSec": None},
            {"expiresAfterSec": 601},
            {"expiresAfterSec": None},
            {"revision": 0},
        ]:
            with self.subTest(changes=changes):
                self.check({**sample(), **changes}, "EVIDENCE_REQUIRED")

    def test_each_present_reference_must_match_the_revision(self):
        packet = r2()
        for key in ("taskReport", "screenshotEvidence", "deviceLogEvidence"):
            wrong = copy.deepcopy(packet)
            wrong["device"][key] = sample()["device"][key]
            self.check(wrong, "EVIDENCE_REQUIRED")
            del packet["device"][key]
        self.check(packet, "REVIEW")

    def test_older_criteria_and_receipts_cannot_be_rebound(self):
        for key in ("readback", "target", "execution"):
            wrong = r2()
            wrong["cloud"][key] = sample()["cloud"][key]
            self.check(wrong, "EVIDENCE_REQUIRED")
        packet = r2()
        packet["cloud"]["execution"]["readbackRef"] = "READ-PG-248-01"
        self.check(packet, "EVIDENCE_REQUIRED")
        for key in ("aw_instance", "check_point_list"):
            packet = r2()
            packet["cloud"]["readback"][key] = sample()["cloud"]["readback"][key]
            self.check(packet, "EVIDENCE_REQUIRED")

    def test_push_and_execution_are_independent(self):
        for section, key in (("readback", "tcId"), ("readback", "number"), ("execution", "taskId")):
            packet = sample()
            del packet["cloud"][section][key]
            self.check(packet, "EVIDENCE_REQUIRED")
        packet = sample()
        packet["cloud"]["execution"] = None
        self.check(packet, "EVIDENCE_REQUIRED")
        packet = sample()
        rows = packet["cloud"]["execution"]["caseResults"]
        rows.append(copy.deepcopy(rows[0]))
        self.check(packet, "EVIDENCE_REQUIRED")

    def test_zero_for_another_case_is_a_business_mismatch(self):
        packet = sample()
        outcome = packet["cloud"]["execution"]["caseResults"][0]
        outcome.update(tcId="YL-REF-01-01", number="REF-01_API_001")
        self.check(packet, "CLOUD_MISMATCH")
        packet["device"]["actual"].reverse()
        self.check(packet, "CLOUD_MISMATCH")
        del packet["cloud"]["readback"]["tcId"]
        self.check(packet, "EVIDENCE_REQUIRED")

    def test_each_step_and_checkpoint_is_evaluated_against_the_scope(self):
        packet = sample()
        cloud = packet["cloud"]
        for case in (cloud["target"], cloud["readback"], cloud["execution"]["caseResults"][0]["executed"]):
            for field, value in (("property", "result"), ("comparison", "ne"), ("value", "600")):
                case["check_point_list"][0][field] = value
                self.check(packet, "CLOUD_MISMATCH")
                case["check_point_list"] = sample()["cloud"]["target"]["check_point_list"]
            case["aw_instance"][0]["action"] = "参考步骤"
            self.check(packet, "CLOUD_MISMATCH")
            case["aw_instance"][0]["action"] = "获取通勤卡片"
        for case in (cloud["target"], cloud["readback"], cloud["execution"]["caseResults"][0]["executed"]):
            case["check_point_list"][0]["value"] = 999
        self.check(packet, "CLOUD_MISMATCH")
        bad = r2()
        bad["cloud"]["readback"]["check_point_list"].reverse()
        self.check(bad, "CLOUD_MISMATCH")

    def test_repeated_items_do_not_collapse_in_rdf(self):
        for key in ("aw_instance", "check_point_list"):
            packet = sample()
            rows = packet["cloud"]["readback"][key]
            rows.append(copy.deepcopy(rows[0]))
            self.check(packet, "CLOUD_MISMATCH")

    def test_empty_failure_and_nonempty_logs_are_required(self):
        for key, passing, failures in [
            ("result", [0, "0"], ["00", False, -1, "0 "]),
            ("logs", ["ok", ["", "ok"]], [[], [" "], ""]),
            ("failureCause", [None, "", []], [" ", "failure", ["error"]]),
        ]:
            packet = sample()
            row = packet["cloud"]["execution"]["caseResults"][0]
            del row[key]
            self.check(packet, "EVIDENCE_REQUIRED")
            for value in passing:
                row[key] = value
                self.check(packet, "REVIEW")
            for value in failures:
                row[key] = value
                self.check(packet, "CLOUD_MISMATCH")

    def test_equal_counts_and_even_edited_predictions_do_not_pass(self):
        seq = sample()["device"]["actual"]
        for changed in [seq[1:], seq[::-1], [seq[0], seq[1], seq[1], seq[3]], [*seq, "多报"]]:
            packet = sample()
            packet["device"]["actual"] = changed
            self.check(packet, "DEVICE_MISMATCH")
            packet["device"]["expected"] = changed[:]
            self.check(packet, "DEVICE_MISMATCH")

    def test_unknown_fields_and_wrong_types_are_rejected(self):
        packet = sample()
        for obj in (packet, packet["cloud"], packet["device"], packet["cloud"]["readback"]["aw_instance"][0]):
            obj["accepted"] = True
            with self.assertRaises(ValueError):
                evaluate(packet)
            del obj["accepted"]
        extra = sample()
        extra["cloud"]["readback"]["aw_instance"][0]["revision"] = 1
        with self.assertRaises(ValueError):
            evaluate(extra)
        for changes in [{"stale": 0}, {"revision": True}, {"schema": "unknown"}, {"expiresAfterSec": "600"}]:
            with self.assertRaises(ValueError):
                evaluate({**packet, **changes})

    def test_standalone_cli_returns_one_json_and_never_changes_input(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "sample.json"
            for text, rc in [
                (json.dumps(sample()), 0),
                ('{"stale":true,' + json.dumps(sample())[1:], 2),
                ("{", 2),
            ]:
                path.write_text(text, encoding="utf-8")
                result = subprocess.run(
                    [sys.executable, str(ROOT / "verify.py"), "sample.json"],
                    cwd=td,
                    capture_output=True,
                    check=False,
                )
                self.assertEqual(result.returncode, rc, result.stderr)
                self.assertEqual(path.read_text(encoding="utf-8"), text)
                self.assertFalse(json.loads(result.stdout)["accepted"])


if __name__ == "__main__":
    unittest.main()
