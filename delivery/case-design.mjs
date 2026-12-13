/** 把界面短号对应到持久用例编号。分支是样例业务分类，和自动化类型分开存放。 */
import { columns } from "./columns.mjs";
export const featureNumber = "DEMO217";
export const branchNames = { MGMT: "运营管理台", SCHD: "定时任务", ASYNC: "异步任务", API: "接口" };
// Stable serials must not change when a table is re-sorted or filtered.
const mapping = {
  "TC-29": ["MGMT", 1],
  "TC-30": ["MGMT", 2],
  "TC-11": ["ASYNC", 1],
  "TC-12": ["ASYNC", 2],
  "TC-13": ["API", 1],
  "TC-20": ["API", 2],
  "TC-21": ["SCHD", 1],
  "TC-22": ["SCHD", 2],
  "TC-23": ["SCHD", 3],
  "TC-24": ["ASYNC", 3],
  "TC-25": ["ASYNC", 4],
  "TC-26": ["ASYNC", 5],
  "TC-27": ["API", 3],
  "TC-28": ["API", 4],
  "TC-31": ["ASYNC", 6],
  "TC-32": ["ASYNC", 7],
  "TC-33": ["API", 5],
  "TC-41": ["ASYNC", 8],
  "TC-42": ["ASYNC", 9],
};
export function formatCaseNumber(feature, branch, seq, module = "") {
  const token = (x) => typeof x === "string" && /^[A-Za-z0-9]+$/.test(x);
  if (
    !token(feature) ||
    (module !== "" && !token(module)) ||
    !Object.hasOwn(branchNames, branch) ||
    !Number.isInteger(seq) ||
    seq < 1 ||
    seq > 999
  )
    throw Error("无法组成用例编号，请检查特性、模块、分支和序号。");
  return [feature, module, branch, String(seq).padStart(3, "0")].filter(Boolean).join("_");
}
export function caseNumber(shortId) {
  const parts = mapping[shortId];
  if (!parts) throw Error("工作台短号尚未分配用例编号。");
  return formatCaseNumber(featureNumber, ...parts);
}
export function templateRow(c) {
  const no = caseNumber(c.id);
  const branch = mapping[c.id][0];
  const pairs = [[c.step, c.expected]];
  if (c.id === "TC-29") pairs.push(["切换到非目标演练分组，检查配置。", "非目标分组仍保留原时限。"]);
  if (c.id === "TC-30") pairs.push(["回到配置页，重新读取时限和分组。", "时限和分组均保持上次生效值。"]);
  if (c.id === "TC-22") pairs.push(["查看过期卡片上的刷新入口。", "显示刷新提示，旧时长不再出现。"]);
  if (c.id === "TC-26") pairs.push(["检查刷新后的时间标识。", "显示新响应的更新时间。"]);
  if (c.id === "TC-33") pairs.unshift(["清空演练计数并载入唯一事件标识。", "当前标识累计计数为 0。"]);
  if (c.id === "TC-41")
    pairs.push(
      ["将五个服务合并为一次 S003 上报。", "4 次物理上报，展开后 8 个实例。"],
      ["注入服务 4 漏报和服务 2 重报。", "总数仍为 8，匹配 7，定位两处差异。"],
    );
  if (c.id === "TC-42") pairs.push(["核对 H5 打开事件的云端凭证。", "缺少云端凭证时待核对，不判漏报。"]);
  const lines = (i) => pairs.map((p, n) => `${n + 1}. ${p[i]}`).join("\n");
  return {
    caseNo: no,
    branch,
    pairs,
    fields: {
      Depth: "...",
      Testcase_Name: Array.from(c.title).slice(0, 30).join(""),
      Testcase_Number: no,
      Testcase_AutoType: "false",
      Testcase_PrepareCondition: c.pre,
      Testcase_TestSteps: lines(0),
      Testcase_ExpectedResult: lines(1),
      Testcase_Tags: c.ac,
      Testcase_Remark: `工作台短号 ${c.id}，${c.track}演练`,
      drRelationID: c.requirement,
      Testcase_Description: `${c.acTitle}。输入场景为${c.input}。`,
    },
  };
}
export const designHeaders = () => [0, 1].map((i) => columns.map((pair) => pair[i]));
function featureRow(depth, name) {
  return { Depth: depth, Feature_Name: name, Feature_Number: featureNumber, isFeature: "true" };
}
/** One feature and three test points precede their case rows. A null cell is intentionally blank. */
export function sheetRows(cases) {
  const objects = [featureRow(".", "负一屏通勤路况卡片")];
  const groups = new Map();
  for (const c of cases) {
    if (!groups.has(c.ac)) groups.set(c.ac, []);
    groups.get(c.ac).push(c);
  }
  for (const group of groups.values()) {
    objects.push(featureRow("..", group[0].acTitle));
    for (const c of group) objects.push(templateRow(c).fields);
  }
  const matrix = [...designHeaders(), ...objects.map((row) => columns.map(([, key]) => row[key] ?? null))];
  validateDesign(matrix);
  return matrix;
}
export function validateDesign(matrix) {
  const headers = designHeaders();
  if (matrix.length < 3 || matrix.some((row) => row.length !== 53)) throw Error("每行必须保留 53 列。");
  for (let i = 0; i < 2; i++)
    columns.forEach((pair, j) => {
      if (matrix[i][j] !== headers[i][j]) throw Error(`第 ${i + 1} 行第 ${j + 1} 列应为 ${pair[i]}。`);
    });
  const ids = new Set();
  let root = "",
    group = false;
  const numbered = (v) =>
    typeof v === "string" &&
    v
      .split("\n")
      .every((line, i) => line.startsWith(i + 1 + ". ") && line.slice(String(i + 1).length + 2).trim());
  for (const [index, row] of matrix.slice(2).entries()) {
    const at = `第 ${index + 3} 行`;
    const [depth, name, feature, isFeature, title, no] = row;
    if (isFeature === "true") {
      if (!name || !feature || no || title || !(depth === "." || (depth === ".." && root && root === feature)))
        throw Error(at + "特性层级不完整。");
      if (depth === ".") root = feature;
      group = depth === "..";
      continue;
    }
    if (!group || depth !== "..." || isFeature || name || !title || Array.from(title).length > 30)
      throw Error(at + "用例行层级或名称不合规。");
    if (ids.has(no)) throw Error(at + "用例编号重复。");
    const parts = String(no).split("_");
    if (
      ![3, 4].includes(parts.length) ||
      parts[0] !== root ||
      formatCaseNumber(root, parts.at(-2), Number(parts.at(-1)), parts.length === 4 ? parts[1] : "") !== no
    )
      throw Error(at + "用例编号格式错误。");
    if (!numbered(row[11]) || !numbered(row[12]) || row[11].split("\n").length !== row[12].split("\n").length)
      throw Error(at + "步骤与预期应按相同序号逐条对应。");
    ids.add(no);
  }
  if (!ids.size) throw Error("缺少用例行。");
  return ids.size;
}
