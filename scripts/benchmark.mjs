// A/C line dev.to comparison for the patrol (read-only public data).
// Config: config.json -> devtoCompare { aLine: [articleId], cLine: [articleId] }.
// Scope guard: dev.to public metrics only. Never queries C-line orders or revenue,
// never writes anything to dev.to or the C line.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { median, peerStats, topTags } from "../src/peerbaseline.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
const groups = cfg.devtoCompare || {};
const idsOf = (k) => (Array.isArray(groups[k]) ? groups[k].map(Number) : []);
const A = idsOf("aLine");
const C = idsOf("cLine");
if (!A.length || !C.length) {
  console.error("[benchmark] config.devtoCompare.aLine / cLine missing - nothing to compare");
  process.exit(1);
}
// Own links = site + every product-line URL from config; UTM completeness is judged on these only
// (third-party source citations never carry our UTM params).
const ownHostSet = new Set();
for (const raw of [cfg.siteUrl, ...(cfg.productLine || []).map((p) => p.url)]) {
  try {
    ownHostSet.add(new URL(raw).host.toLowerCase());
  } catch {
    /* skip empty/malformed */
  }
}
const isOwnHost = (host) => ownHostSet.has(host) || host === "pocketsflow.com" || host.endsWith(".pocketsflow.com");
const ownLinksOf = (body) =>
  [...new Set(String(body || "").match(/https?:\/\/[^\s"'<>)]+/g) || [])]
    .map((u) => u.replace(/&amp;/g, "&"))
    .filter((u) => {
      try {
        return isOwnHost(new URL(u).host.toLowerCase());
      } catch {
        return false;
      }
    });

function readKey() {
  if (process.env.DEVTO_API_KEY) return process.env.DEVTO_API_KEY.trim();
  const f = path.join(root, ".workbuddy", "devto_key.txt");
  if (!existsSync(f)) return "";
  return readFileSync(f, "utf8").trim();
}
const key = readKey();
const headers = { Accept: "application/json", "User-Agent": "agent-stack-brief-patrol" };
if (key) headers["api-key"] = key;

async function getJson(url, withKey = false) {
  const r = await fetch(url, { headers: withKey ? headers : { Accept: headers.Accept, "User-Agent": headers["User-Agent"] } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.json();
}

const allIds = [...A, ...C];
const [pub, mine] = await Promise.all([
  Promise.all(allIds.map((id) => getJson(`https://dev.to/api/articles/${id}`))),
  key ? getJson("https://dev.to/api/articles/me/published?per_page=100", true).catch(() => []) : Promise.resolve([]),
]);
const viewsById = new Map((Array.isArray(mine) ? mine : []).map((x) => [x.id, x.page_views_count ?? null]));
// Drift guard: the comparison only counts ids listed in config.devtoCompare. Any account article
// missing from both lists is silently excluded from the totals - surface it instead of undercounting
// a line (this is how the C line "overtook" on comments before its 3 newer posts were added here).
const mappedIds = new Set(allIds);
const unmapped = (Array.isArray(mine) ? mine : [])
  .filter((x) => x && x.id && !mappedIds.has(x.id))
  .map((x) => ({ id: x.id, title: String(x.title || ""), publishedAt: x.published_at, views: x.page_views_count ?? null, comments: x.comments_count ?? 0 }))
  .sort((p, q) => new Date(p.publishedAt) - new Date(q.publishedAt));

const rows = pub.map((x) => {
  const body = x.body_html || "";
  const canonical = x.canonical_url || "";
  const isSelf = !canonical || canonical.includes("dev.to/");
  const line = A.includes(x.id) ? "A" : "C";
  const own = ownLinksOf(body);
  return {
    line,
    id: x.id,
    title: x.title,
    publishedAt: x.published_at,
    url: x.url,
    tags: String(x.tags || (Array.isArray(x.tag_list) ? x.tag_list.join(",") : "")).split(",").filter(Boolean),
    views: viewsById.has(x.id) ? viewsById.get(x.id) : null,
    reactions: x.public_reactions_count ?? 0,
    comments: x.comments_count ?? 0,
    readingMin: x.reading_time_minutes ?? null,
    canonicalSelf: isSelf,
    utm: /utm_source=/.test(body),
    ownLinks: own.length,
    utmOwnLinks: own.filter((u) => /utm_source=/.test(u) && /utm_medium=/.test(u) && /utm_campaign=/.test(u)).length,
    extLinks: [...new Set(body.match(/https?:\/\/[^\s"'<>)]+/g) || [])].filter((u) => !/w3\.org|dev\.to|githubusercontent/.test(u)).length,
    hasCover: Boolean(x.cover_image),
  };
});

function agg(line) {
  const xs = rows.filter((r) => r.line === line);
  const n = xs.length;
  const sum = (k) => xs.reduce((s, r) => s + (r[k] || 0), 0);
  const views = sum("views");
  const reactions = sum("reactions");
  const comments = sum("comments");
  const reading = xs.map((r) => r.readingMin).filter(Boolean).sort((a, b) => a - b);
  const stamps = xs.map((r) => new Date(r.publishedAt).getTime()).sort((a, b) => a - b);
  const spanDays = n ? Math.max(1, Math.round((stamps[n - 1] - stamps[0]) / 86400000) + 1) : 0;
  return {
    posts: n,
    views,
    viewsPerPost: n ? Number((views / n).toFixed(1)) : 0,
    reactions,
    comments,
    reactionsPerPost: n ? Number((reactions / n).toFixed(2)) : 0,
    commentsPerPost: n ? Number((comments / n).toFixed(2)) : 0,
    medianReadingMin: reading.length ? reading[Math.floor(reading.length / 2)] : null,
    postsPerDay: spanDays ? Number((n / spanDays).toFixed(2)) : 0,
    utmPosts: xs.filter((r) => r.utm).length,
    ownLinks: sum("ownLinks"),
    utmOwnLinks: sum("utmOwnLinks"),
    selfCanonicalPosts: xs.filter((r) => r.canonicalSelf).length,
    avgExtLinks: n ? Number((sum("extLinks") / n).toFixed(1)) : 0,
    withCover: xs.filter((r) => r.hasCover).length,
    tags: [...new Set(xs.flatMap((r) => r.tags))],
  };
}

// Absolute peer baseline: what a tag's top-7-day feed actually looks like, so "A vs C" can never
// again be read as progress (both sit near zero). Read-only public API; network failure -> null.
async function fetchPeer(tags) {
  const seen = new Set();
  const pooled = [];
  const byTag = {};
  for (const tag of tags) {
    try {
      const list = await getJson(`https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&top=7&per_page=30`);
      const fresh = (Array.isArray(list) ? list : []).filter((x) => x && x.id && !seen.has(x.id));
      fresh.forEach((x) => seen.add(x.id));
      byTag[tag] = peerStats(fresh);
      pooled.push(...fresh);
    } catch (e) {
      byTag[tag] = { error: String(e.message || e) };
    }
  }
  return { tags, byTag, pooled: peerStats(pooled) };
}

const peerTags = topTags(rows.filter((r) => r.line === "A").map((r) => r.tags), 3);
const peer = peerTags.length ? await fetchPeer(peerTags) : { tags: [], byTag: {}, pooled: peerStats([]) };
const aMedianReactions = median(rows.filter((r) => r.line === "A").map((r) => r.reactions));

const out = { checkedAt: new Date().toISOString(), lineA: agg("A"), lineC: agg("C"), peer, unmapped, rows };

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(out, null, 2));
} else {
  const a = out.lineA;
  const c = out.lineC;
  console.log(`[benchmark] A vs C dev.to @ ${out.checkedAt}`);
  console.log(`  A: ${a.posts} posts | views ${a.views} (avg ${a.viewsPerPost}) | reactions ${a.reactions} | comments ${a.comments} | reading median ${a.medianReadingMin}m | ${a.postsPerDay}/day | UTM own-links ${a.utmOwnLinks}/${a.ownLinks} (${a.utmPosts}/${a.posts} posts) | self-canonical ${a.selfCanonicalPosts}/${a.posts} | extLinks/post ${a.avgExtLinks}`);
  console.log(`  C: ${c.posts} posts | views ${c.views} (avg ${c.viewsPerPost}) | reactions ${c.reactions} | comments ${c.comments} | reading median ${c.medianReadingMin}m | ${c.postsPerDay}/day | UTM own-links ${c.utmOwnLinks}/${c.ownLinks} (${c.utmPosts}/${c.posts} posts) | self-canonical ${c.selfCanonicalPosts}/${c.posts} | extLinks/post ${c.avgExtLinks}`);
  console.log(`  views ratio A/C: ${c.viewsPerPost ? (a.viewsPerPost / c.viewsPerPost).toFixed(1) : "n/a"}x per post`);
  if (unmapped.length) {
    console.log(`  WARN: ${unmapped.length} account post(s) not in config.devtoCompare - excluded from both lines' totals:`);
    for (const u of unmapped) console.log(`    ${u.id} ${String(u.views ?? "?").padStart(3)}v ${u.comments}c ${String(u.publishedAt).slice(0, 10)} | ${u.title.slice(0, 70)}`);
  }
  const pp = peer.pooled;
  if (pp.n) {
    const gap = pp.medianReactions ? (aMedianReactions / pp.medianReactions).toFixed(2) : "n/a";
    console.log(`  peer baseline: tags ${peer.tags.join("/")} top-7d n=${pp.n} | median reactions ${pp.medianReactions} | median comments ${pp.medianComments} | ${Math.round((pp.zeroReactionShare || 0) * 100)}% of peer posts have 0 reactions`);
    console.log(`  peer gap: A median reactions ${aMedianReactions} = ${gap}x of peer median (the A/C ratio above is diagnostic only - both lines sit far below peer)`);
  } else {
    console.log(`  peer baseline: unavailable (network or empty feed) - A vs C ratio is NOT a growth signal`);
  }
  for (const r of rows.sort((x, y) => x.line.localeCompare(y.line) || new Date(x.publishedAt) - new Date(y.publishedAt))) {
    console.log(`  [${r.line}] ${r.id} ${String(r.views ?? "?").padStart(3)}v ${r.reactions}r ${r.comments}c ${r.readingMin}m utm=${r.utmOwnLinks}/${r.ownLinks} selfCanon=${r.canonicalSelf ? "y" : "n"} links=${r.extLinks} | ${r.title.slice(0, 78)}`);
  }
}
