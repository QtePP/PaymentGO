/** Same-machine rehearsals only. Disjoint edits can merge, conflicting edits must not overwrite disk. */
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
export class Conflict extends Error {
  constructor(path) {
    super("另一个窗口也修改了这项内容。本页暂停保存，请保留草稿后重新打开。");
    this.path = path;
  }
}
const byId = (list) => new Map(list.map((item) => [item.id, item]));
function merge(left, live, saved, path) {
  if (same(saved, left) || same(live, saved)) return live;
  if (same(live, left)) return saved;
  if (object(left) && object(live) && object(saved)) {
    const keys = new Set([...Object.keys(live), ...Object.keys(saved)]);
    const out = {};
    for (const key of keys) {
      if (["__proto__", "constructor", "prototype"].includes(key)) throw new Conflict(path);
      const value = merge(left[key], live[key], saved[key], path + "." + key);
      if (value !== undefined) out[key] = value;
    }
    return out;
  }
  if (
    [left, live, saved].every(Array.isArray) &&
    ["db.issues", "db.reqs", "db.published", "db.proposals"].includes(path)
  ) {
    const [a, b, c] = [left, live, saved].map(byId);
    if (b.size !== live.length || c.size !== saved.length) throw new Conflict(path);
    return [...new Set([...b.keys(), ...c.keys()])]
      .map((key) => merge(a.get(key), b.get(key), c.get(key), path + "." + key))
      .filter(Boolean);
  }
  throw new Conflict(path);
}
export function reconcile(base, live, saved) {
  if (!saved) return live;
  if (saved.version !== live.version) throw new Conflict("db.version");
  if (base.epoch !== saved.epoch || live.epoch !== saved.epoch) throw new Conflict("db.epoch");
  const updated = merge(base, live, saved, "db");
  for (const req of updated.reqs) {
    const review = updated.reviews[req.id];
    if (review?.confirmed && ((review.revision ?? 1) !== (req.revision ?? 1) || review.version !== req.version))
      throw new Conflict("db.reviews." + req.id);
  }
  return updated;
}
