"""Exercises the post-case hook with synthetic facts and the installed offline plugin."""
import json
from pathlib import Path
from types import SimpleNamespace
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from hypium_review import review_recording


class TestRecording(unittest.TestCase):
    def check_sample(self, variant, **options):
        path = ROOT / "dist" / "端侧用例" / ("TC-41-" + variant + ".json")
        sample = json.loads(path.read_text(encoding="utf-8"))
        original = sample["input"]
        recording = SimpleNamespace(facts=original["facts"])

        def reports(rec):
            rec.facts.clear()  # A report transform cannot rewrite the independent observations.
            return original["reports"], original["sources"]

        return review_recording(
            recording, reports, trace_id=sample["traceId"], case_no=sample["caseNo"],
            revision=sample["revision"], ark_build=sample["arkBuild"],
            run_ref=sample["runRef"], rule_ref=sample["ruleRef"], rules=original["rules"],
            **options,
        )

    def test_count_collision(self):
        result = self.check_sample("equal")
        self.assertEqual(result["data"]["verdict"], "FAIL")
        self.assertEqual(result["data"]["matched"], 7)

    def test_simulation_never_signs_off(self):
        result = self.check_sample("batch")
        self.assertEqual(result["data"]["verdict"], "PASS")
        self.assertFalse(result["automationAccepted"])

    def test_incomplete_evidence(self):
        self.assertEqual(self.check_sample("hilog")["data"]["verdict"], "UNVERIFIED")

    def test_local_report(self):
        with tempfile.TemporaryDirectory(prefix="PaymentGo 核验 ") as folder:
            summary = self.check_sample("batch", context={"filled": 6}, report_dir=folder)
            self.assertEqual(summary["data"]["context"]["filled"], 6)
            self.assertFalse(summary["automationAccepted"])
            for extension in ("html", "json", "csv"):
                self.assertTrue(Path(summary["data"]["artifacts"][extension]).is_file())


if __name__ == "__main__":
    unittest.main()
