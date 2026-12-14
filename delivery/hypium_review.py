"""Offline post-case adapter for an already closed Harmony Device Recording."""
from copy import deepcopy
from pathlib import Path
import json
import subprocess


def review_recording(recording, normalize_reports, *, trace_id, case_no, revision,
                     ark_build, run_ref, rule_ref, rules, context=None, report_dir=None):
    """Call after the original case assertions. This hook never sends device commands."""
    facts = deepcopy(recording.facts)
    approved_rules = deepcopy(rules)
    conditions = deepcopy(context)
    reports, sources = normalize_reports(recording)
    request = {
        "traceId": trace_id, "caseNo": case_no, "revision": revision,
        "arkBuild": ark_build, "runRef": run_ref, "ruleRef": rule_ref,
        "input": {
            "rules": approved_rules, "facts": facts, "reports": reports, "sources": sources
        },
    }
    if conditions is not None:
        request["input"]["context"] = conditions
    args = ["node", str(Path(__file__).with_name("harmony.mjs")), "check", trace_id, "-"]
    if report_dir is not None:
        args.extend(["--out", str(Path(report_dir).resolve())])
    run = subprocess.run(
        args,
        input=json.dumps(request, ensure_ascii=False, allow_nan=False),
        encoding="utf-8", capture_output=True, timeout=25, check=False,
    )
    if run.returncode not in (0, 3):
        raise RuntimeError("端侧核验未完成。请检查用例归属、数据格式及插件安装。")
    result = json.loads(run.stdout)
    if (result.get("traceId"), result.get("caseNo"), result.get("runRef"),
            result.get("arkBuild"), result.get("revision"), result.get("ruleRef")) != (
            trace_id, case_no, run_ref, ark_build, revision, rule_ref):
        raise ValueError("核验摘要和本次用例不匹配。")
    if result.get("automationAccepted") is not False:
        raise ValueError("核验摘要不能宣告端侧自动化通过。")
    return result
