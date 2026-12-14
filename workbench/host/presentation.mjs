/** Convert a completed DSH receipt to a small application-owned A2UI response. */
export function turnPresentation(result, requestId, events, version) {
  const [, num, , runtime] = /^ws-pg-(\d+)-([a-z]+)-(main|server)$/.exec(result.workspaceId);
  const reqId = "PG-" + num;
  const surfaceId = "receipt-" + requestId;
  return [
    {
      version: "1.0",
      createSurface: {
        surfaceId,
        catalogId: "urn:paymentgo:workbench:1",
        components: [
          { id: "root", component: "Column", cls: "turn-card", children: ["summary", "facts", "open"] },
          { id: "summary", component: "Text", text: { "@path": "/summary" }, cls: "strong" },
          { id: "facts", component: "Text", text: { "@path": "/facts" }, cls: "small sub" },
          {
            id: "open",
            component: "Button",
            cls: "btn sm left",
            children: ["openLabel"],
            action: { event: { name: "tab.open", context: { id: reqId, kind: "trace", key: runtime } } },
          },
          { id: "openLabel", component: "Text", text: "查看本轮回执" },
        ],
        dataModel: { summary: "等待结束回执", facts: "" },
      },
    },
    { version: "1.0", updateDataModel: { surfaceId, path: "/summary", value: result.text } },
    {
      version: "1.0",
      updateDataModel: {
        surfaceId,
        path: "/facts",
        value: reqId + " · 隔离运行时 " + version + " · " + events.length + " 项回执",
      },
    },
  ];
}
