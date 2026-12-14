import { zipSync, strToU8 } from "fflate";
import tbox from "../ontology/paymentgo.ttl";
import interchange from "../ontology/paymentgo.owl";
import shapes from "../ontology/shapes.ttl";
import method from "../ontology/method.rq";
import verifier from "../ontology/check_export.py";
import requirements from "../ontology/requirements.txt";
import { methodGraph } from "../logic/rdf.mjs";
export function graphFile(draft, active) {
  const data = {
    "case.ttl": methodGraph(draft, active),
    "paymentgo.ttl": tbox,
    "paymentgo.owl": interchange,
    "shapes.ttl": shapes,
    "method.rq": method,
    "check_export.py": verifier,
    "requirements.txt": requirements,
    "README.txt":
      "PaymentGo · 单案例语义包\n\ncase.ttl 仅含复核方法、版本、历史成功编号与建议工具。没有本次运行与验收结果。\n在单独的 Python 3.12 虚拟环境安装 requirements.txt 内的固定版本后，运行 python check_export.py 复核。脚本只针对本地演练导出包。\n",
  };
  return new Blob([zipSync(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, strToU8(v)])))], {
    type: "application/zip",
  });
}

import acceptance from "../ontology/acceptance/acceptance.ttl";
import acceptanceShapes from "../ontology/acceptance/shapes.ttl";
import acceptanceQuery from "../ontology/acceptance/classify.rq";
import acceptanceVerify from "../ontology/acceptance/verify.py";
import distribution from "../ontology/hiboard/distribution.ttl";
import distributionShapes from "../ontology/hiboard/shapes.ttl";
import distributionExamples from "../ontology/hiboard/examples.ttl";
import distributionVerify from "../ontology/hiboard/verify.py";
import distributionResults from "../ontology/hiboard/results.json" with { type: "json" };

export function verificationZip(sample) {
  const files = sample
    ? {
        "acceptance.ttl": acceptance,
        "shapes.ttl": acceptanceShapes,
        "classify.rq": acceptanceQuery,
        "verify.py": acceptanceVerify,
        "sample.json": JSON.stringify(sample, null, 2) + "\n",
      }
    : {
        "distribution.ttl": distribution,
        "shapes.ttl": distributionShapes,
        "examples.ttl": distributionExamples,
        "verify.py": distributionVerify,
        "results.json": JSON.stringify(distributionResults, null, 2) + "\n",
      };
  files["requirements.txt"] = requirements;
  files["README.txt"] =
    "PaymentGo · " +
    (sample ? "通勤验收 · PG-248 · R" + sample.revision : "负一屏 · 游戏、元服务、内容分发") +
    "\n\n材料均为合成演练。结果只用于复核，不能作为企业验收依据。\n使用独立的 Python 3.12 虚拟环境，先在获准环境执行 python -m pip install -r requirements.txt，再在当前目录执行 python verify.py " +
    (sample ? "sample.json" : "--check") +
    "。\n";
  return new Blob([zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))], {
    type: "application/zip",
  });
}
