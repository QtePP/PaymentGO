import { test } from "node:test";
import assert from "node:assert/strict";
import { inferBlocks, samples } from "../logic/auto-blocks.mjs";

const blockKinds = [
  "heading",
  "note",
  "metrics",
  "chart",
  "table",
  "checklist",
  "choice",
  "steps",
  "bullets",
  "pairs",
];
function valid(raw) {
  const blocks = inferBlocks(raw);
  assert.ok(blocks.length >= 1 && blocks.length <= 16);
  for (const b of blocks) {
    assert.ok(blockKinds.includes(b.type));
    if (b.items) assert.ok(b.items.length >= 1 && b.items.length <= 12);
    if (b.points) {
      assert.ok(b.points.length >= 2 && b.points.length <= 48 && b.points.every(Number.isFinite));
      if (b.labels) assert.equal(b.labels.length, b.points.length);
    }
    if (b.columns) {
      assert.ok(b.columns.length >= 1 && b.columns.length <= 8);
      assert.ok(b.rows.length >= 1 && b.rows.length <= 20);
      assert.ok(b.rows.every((row) => row.length === b.columns.length && row.every((v) => typeof v === "string")));
    }
    if (b.checked) assert.ok(b.checked.every((i) => Number.isInteger(i) && i >= 0 && i < b.items.length));
    assert.ok(!Object.hasOwn(b, "action"));
  }
  assert.deepEqual(blocks, JSON.parse(JSON.stringify(blocks)));
  return blocks;
}
const types = (raw) => valid(raw).map((b) => b.type);
const find = (input, kind) => valid(input).find((b) => b.type === kind);

test("five offline inputs produce distinct compositions with choices and explicit check marks", () => {
  assert.equal(samples.length, 5);
  assert.deepEqual(
    samples.map((s) => types(s.raw)),
    [
      ["heading", "metrics", "table", "checklist"],
      ["chart", "table"],
      ["heading", "choice", "checklist"],
      ["heading", "note", "table", "heading", "checklist"],
      ["heading", "steps", "heading", "metrics", "chart"],
    ],
  );
  assert.deepEqual(find(samples[0].raw, "checklist").checked, [0]);
  assert.equal(find(samples[2].raw, "choice").items.length, 3);
});

test("mixed record keys, zero, missing data and null stay distinct in the union table", () => {
  const input = [{ A: 0, B: false }, { B: null, C: { 甲: "新增字段" } }, { D: [0, 1] }];
  const t = find(input, "table");
  assert.deepEqual(t.columns, ["A", "B", "C", "D"]);
  assert.deepEqual(t.rows, [
    ["0", "false", "—", "—"],
    ["—", "null", '{"甲":"新增字段"}', "—"],
    ["—", "—", "—", "[0,1]"],
  ]);
  assert.equal(find([["x", 1], ["y"]], "table").rows[1][1], "—");
});

test("nested unknown objects, scalar values and long identifiers retain their source facts", () => {
  const raw =
    '{"title":"未知量","deviceId":900719925474099301,"未知字段":{"样式":"red","run":[true,"试验",{"abc":0}]},"倍率":2.500,"empty":[]}';
  const out = JSON.stringify(valid(raw));
  for (const value of [
    "未知量",
    "900719925474099301",
    "未知字段",
    "样式",
    "red",
    "run",
    "true",
    "试验",
    "abc",
    "2.500",
    "empty",
    "[]",
  ])
    assert.ok(out.includes(value), value);
  const str = find({ 编号: "007", 零点: 0, 负载: "21 kW", 备注: "状态待定" }, "metrics");
  assert.deepEqual(str.items, [
    { label: "零点", value: "0" },
    { label: "负载", value: "21 kW" },
  ]);
  assert.deepEqual(valid(null), [{ type: "note", text: "null" }]);
});

test("chart labels pair only with equally long arrays and values in a common unit", () => {
  const input = {
    标签: ["Q1", "Q2", "Q3"],
    命中率: ["93.0%", "95.2%", "91.0%"],
    耗时: ["1s", "2ms", "3ms"],
    金额: [2, 3],
  };
  const before = structuredClone(input);
  const charts = valid(input).filter((b) => b.type === "chart");
  assert.deepEqual(charts[0].labels, input.标签);
  assert.match(charts[0].title, /%/);
  assert.deepEqual(charts[0].points, [93, 95.2, 91]);
  assert.deepEqual(charts[1].points, [2, 3]);
  assert.ok(!charts[1].labels);
  assert.deepEqual(find(input, "bullets").items, input.耗时);
  assert.deepEqual(input, before);
  assert.deepEqual(types({ 编号: [12, 13] }), ["bullets"]);
});

test("CSV and TSV preserve quoted delimiters, quotes, line breaks and leading zeros", () => {
  const value = '\uFEFFid,component,note\r\n"003","x,y","z""b"\r\n004,, "a\nb"';
  const t = find(value, "table");
  assert.deepEqual(t.rows, [
    ["003", "x,y", 'z"b'],
    ["004", "", "a\nb"],
  ]);
  const ts = find("日期\t流量\n周三\t21\n周五\t43", "chart");
  assert.deepEqual(ts.labels, ["周三", "周五"]);
  assert.deepEqual(find("1,2\n3,4", "table").rows, [
    ["1", "2"],
    ["3", "4"],
  ]);
});

test("Markdown blocks use checked facts instead of deriving progress from position", () => {
  const value = [
    "# 周期清单",
    "- [ ] 获取依据",
    "- [X] 异常处理",
    "- [ ] 等待复核",
    "",
    "| 来源 | 数量 |",
    "| :--- | ---: |",
    "| a\\|b | 3 |",
    "",
    "1. 上传文档",
    "3. 待确认",
  ].join("\n");
  assert.deepEqual(find(value, "checklist").checked, [1]);
  assert.deepEqual(find(value, "table").rows, [["a|b", "3"]]);
  assert.deepEqual(find(value, "steps").items, [
    { label: "1", value: "上传文档" },
    { label: "3", value: "待确认" },
  ]);
  assert.deepEqual(
    find(
      {
        tasks: [
          { name: "进行中", done: false },
          { name: "未确认", done: "true" },
        ],
      },
      "checklist",
    ).checked,
    [],
  );
  assert.deepEqual(
    find({ options: [1, 2] }, "choice").items.map((o) => o.label),
    ["1", "2"],
  );
});

test("free text and unexpected structures are displayed without invoking raw actions", () => {
  assert.deepEqual(valid("明天再看"), [{ type: "note", text: "明天再看" }]);
  assert.deepEqual(types("温度：17℃\n记录人：None"), ["metrics", "pairs"]);
  assert.ok(find('{"x":', "note").text.includes("JSON"));
  assert.deepEqual(find('```json\n{"items":[1,2]}\n```', "chart").points, [1, 2]);
  const output = JSON.stringify(
    valid('{"type":"Button","action":{"name":"write"},"__proto__":{"key":"keep"},"constructor":"literal"}'),
  );
  for (const v of ["write", "__proto__", "key", "constructor", "literal"]) assert.ok(output.includes(v));
  for (const input of [undefined, {}, NaN, Infinity, false, [[], []], ["a", null, 2], [{}, [{ a: 0 }], []]])
    valid(input);
});

test("excessive inputs are labeled as partial, never as full success", () => {
  const clipped = (value) => {
    const tail = valid(value).at(-1);
    assert.equal(tail.type, "note");
    assert.equal(tail.tone, "amber");
  };
  clipped("x".repeat(48001));
  clipped(Array.from({ length: 300 }, (_, n) => n));
  clipped({ description: "长".repeat(501) });
  clipped(Object.fromEntries(Array.from({ length: 66 }, (_, i) => ["字段" + i, [i, i + 1]])));
  clipped(Array.from({ length: 21 }, (_, n) => ({ key: "k" + n })));
  const tree = {};
  tree.self = tree;
  clipped(tree);
  const twenty = valid(Array.from({ length: 20 }, (_, n) => ({ key: "k" + n })));
  assert.equal(twenty.length, 1);
  assert.equal(twenty[0].rows.length, 20);
});
