/** Synthetic facts exclusively for exercising the host reader. */
export function contractFixture(now = Date.now()) {
  const source = { source: "wisedevops", fetchedAt: new Date(now).toISOString() };
  return {
    ...source,
    mode: "company",
    state: "ok",
    scope: "department",
    todoCount: null,
    expiresAt: new Date(now + 60_000).toISOString(),
    services: [
      { ...source, id: "edge", name: "联调端", type: "ark", area: "联调业务" },
      { ...source, id: "cloud", name: "联调云", type: "java", area: "联调业务" },
    ],
    items: [
      {
        ...source,
        id: "SR123",
        title: "联调验证",
        stage: "test",
        serviceIds: ["edge", "cloud"],
        artifacts: [
          { ...source, kind: "design", ref: "D1", status: "ready", updatedAt: source.fetchedAt },
          { ...source, kind: "baseline", ref: "B1", status: "pending", updatedAt: source.fetchedAt },
        ],
      },
    ],
  };
}
