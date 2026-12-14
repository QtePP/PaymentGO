// Only a single explicit, integral expiry in a revised commuting requirement is interpretable.
export function cacheLimit(basis) {
  if (!(basis?.revision > 1)) return 600;
  const facts = basis.acceptance.join(" ");
  const hits = [
    ...facts.matchAll(/(?:超过|超时|到期|时限|上限|改为|改成|调整为|达到)\s*(\d{1,5})\s*(秒钟?|分钟)/g),
  ];
  const limits = new Set(hits.map((m) => Number(m[1]) * (m[2] === "分钟" ? 60 : 1)));
  return limits.size === 1 && [...limits][0] > 0 ? [...limits][0] : null;
}
export function durationLabel(seconds) {
  if (!seconds) return "时限待确认";
  return seconds % 60 ? seconds + " 秒" : seconds / 60 + " 分钟";
}
