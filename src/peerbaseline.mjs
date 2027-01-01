// Absolute peer baseline for dev.to posts.
// Why: comparing A line only against C line (both near zero) produced a vanity "6.0x views"
// headline for four days while the product post got 1 view in 32h. Every growth readout must
// also show the gap to the tag's own top-7-day feed, which is the real bar.

export function median(xs) {
  const v = (Array.isArray(xs) ? xs : [])
    .map((n) => (typeof n === "number" || (typeof n === "string" && n.trim() !== "") ? Number(n) : NaN))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Number(((v[mid - 1] + v[mid]) / 2).toFixed(2));
}

// Most frequent tags of a set of posts (used to pick which tag feeds to sample).
export function topTags(tagLists, limit = 3) {
  const count = new Map();
  for (const tags of tagLists || []) {
    for (const t of new Set((tags || []).map((x) => String(x).toLowerCase()).filter(Boolean))) {
      count.set(t, (count.get(t) || 0) + 1);
    }
  }
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([t]) => t);
}

// Stats for a tag feed sample. Only posts published within `days` (default 7) count,
// because dev.to `top=7` returns the last 7 days and a stale post would skew the median.
export function peerStats(articles, { now = Date.now(), days = 7 } = {}) {
  const cutoff = now - days * 86400000;
  const fresh = (Array.isArray(articles) ? articles : []).filter((a) => {
    const t = Date.parse(a?.published_at || "");
    return Number.isFinite(t) && t >= cutoff;
  });
  const reactions = fresh.map((a) => Number(a?.public_reactions_count) || 0);
  const comments = fresh.map((a) => Number(a?.comments_count) || 0);
  return {
    n: fresh.length,
    medianReactions: median(reactions),
    medianComments: median(comments),
    zeroReactionShare: fresh.length ? Number((reactions.filter((x) => x === 0).length / fresh.length).toFixed(2)) : null,
  };
}
