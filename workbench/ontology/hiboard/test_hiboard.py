"""Independent check of the PG-233, PG-222 and PG-194 synthetic branches."""

import json
import unittest

from rdflib import Literal

from verify import EX, H, ROOT, evaluate, generate, read


class Distribution(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tbox = read("distribution.ttl")
        cls.shapes = read("shapes.ttl")

    def setUp(self):
        self.graph = read("examples.ttl")

    def run_check(self, number, key):
        trial = evaluate(self.tbox, self.graph, self.shapes, "PG-" + number, key)
        self.assertFalse(trial["accepted"])
        return trial["code"]

    def test_published_snapshot_has_nine_synthetic_cases(self):
        result = generate()
        self.assertEqual(json.loads((ROOT / "results.json").read_bytes()), result)
        self.assertTrue(result["synthetic"])
        self.assertFalse(result["confirmedPolicy"])
        self.assertEqual([len(g["runs"]) for g in result["groups"]], [3, 3, 3])
        self.assertEqual([g["caseId"] for g in result["groups"]], ["C171 v1", "C172 v1", "C173 v1"])

    def test_clicked_without_landing_cannot_borrow_the_next_game_target(self):
        self.assertEqual(self.run_check("233", "game-click"), "EVIDENCE_REQUIRED")
        self.graph.add((EX["game-click"], H.landed, self.graph.value(EX["game-open"], H.landed)))
        self.assertEqual(self.run_check("233", "game-click"), "EVIDENCE_REQUIRED")

    def test_changing_landing_alone_changes_the_decision(self):
        self.assertEqual(self.run_check("233", "game-open"), "GAME_OPENED")
        target = self.graph.value(EX["game-open"], H.landed)
        self.graph.set((target, H.landingGameId, Literal("game-B")))
        self.assertEqual(self.run_check("233", "game-open"), "GAME_FAILED")

    def test_two_stages_sharing_one_evidence_record_do_not_count_twice(self):
        event = self.graph.value(EX["game-open"], H.clicked)
        self.graph.set((EX["game-open"], H.visible, event))
        self.assertEqual(self.run_check("233", "game-open"), "EVIDENCE_REQUIRED")

    def test_service_failure_with_retry_is_not_a_success(self):
        self.assertEqual(self.run_check("222", "service-retry"), "SERVICE_FALLBACK")
        event = self.graph.value(EX["service-retry"], H.attempted)
        self.graph.set((event, H.opened, Literal(True)))
        self.assertEqual(self.run_check("222", "service-retry"), "EVIDENCE_REQUIRED")
        self.graph.remove((EX["service-retry"], H.fallback, None))
        self.assertEqual(self.run_check("222", "service-retry"), "SERVICE_OPENED")

    def test_service_attempts_stay_separate(self):
        target = self.graph.value(EX["service-retry"], H.fallback)
        self.graph.set((target, H.attemptId, Literal("S-99")))
        self.assertEqual(self.run_check("222", "service-retry"), "EVIDENCE_REQUIRED")

    def test_equal_total_counts_do_not_hide_wrong_slot(self):
        self.assertEqual(self.run_check("194", "content-distinct"), "CONTENT_COUNTS")
        second = next(
            n
            for n in self.graph.objects(EX["content-distinct"], H.reported)
            if str(self.graph.value(n, H.slot)) == "位2"
        )
        self.graph.set((second, H.slot, Literal("位1")))
        self.assertEqual(self.run_check("194", "content-distinct"), "DUPLICATE_EXPOSURE")

    def test_no_instance_key_or_incomplete_source_blocks_counts(self):
        for prop in [H.instanceKey, H.slot, H.contentId]:
            with self.subTest(property=prop):
                self.graph = read("examples.ttl")
                event = next(self.graph.objects(EX["content-distinct"], H.reported))
                self.graph.remove((event, prop, None))
                self.assertEqual(self.run_check("194", "content-distinct"), "EVIDENCE_REQUIRED")
        self.graph = read("examples.ttl")
        self.graph.set((EX["content-duplicate"], H.sourceComplete, Literal(False)))
        self.assertEqual(self.run_check("194", "content-duplicate"), "EVIDENCE_REQUIRED")

    def test_a_different_detail_target_invalidates_the_positive_case(self):
        self.graph.set((EX["content-distinct"], H.detailContentId, Literal("content-A")))
        self.assertEqual(self.run_check("194", "content-distinct"), "EVIDENCE_REQUIRED")

    def test_other_requirement_cannot_reuse_the_same_evidence(self):
        with self.assertRaises(ValueError):
            self.run_check("194", "game-open")


if __name__ == "__main__":
    unittest.main()
