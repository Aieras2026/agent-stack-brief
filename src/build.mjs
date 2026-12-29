import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectAll } from "./sources.mjs";
import { toMarkdown, toHtml, toRss, issueDate, counts, siteBase, summaryLine, toArchiveIndex, toSitemap, toRobots, monthlyRollup, toMonthly, toMonthlyIndex, signalsRollup, toSignals } from "./render.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));

function arg(name) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
}

const offlineDigest = arg("fixture");
const now = offlineDigest ? Date.parse(JSON.parse(readFileSync(offlineDigest, "utf8")).generatedAt) : Date.now();
const since = now - cfg.windowHours * 3600 * 1000;

const digest = offlineDigest
  ? JSON.parse(readFileSync(offlineDigest, "utf8"))
  : await collectAll(cfg, since, now);

const date = issueDate(digest.generatedAt);
const base = siteBase(cfg);
const out = path.join(root, "out");
const dataDir = path.join(out, "data");
const archiveDir = path.join(out, "archive");
mkdirSync(dataDir, { recursive: true });
mkdirSync(archiveDir, { recursive: true });

writeFileSync(path.join(out, `digest-${date}.md`), toMarkdown(digest, cfg));
writeFileSync(path.join(dataDir, `${date}.json`), JSON.stringify(digest, null, 2));
writeFileSync(path.join(dataDir, "latest.json"), JSON.stringify(digest, null, 2));
writeFileSync(path.join(archiveDir, `${date}.html`), toHtml(digest, cfg, { canonical: `${base}/archive/${date}.html`, summaryLabel: date }));
writeFileSync(path.join(out, "index.html"), toHtml(digest, cfg, { canonical: `${base}/` }));

const historyFile = path.join(out, "history.json");
const history = existsSync(historyFile) ? JSON.parse(readFileSync(historyFile, "utf8")) : [];
const entry = { date, file: `digest-${date}.md`, total: counts(digest).total, bySection: counts(digest).bySection, summary: summaryLine(counts(digest)) };
const merged = [entry, ...history.filter((h) => h.date !== date)].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 400);
writeFileSync(historyFile, JSON.stringify(merged, null, 2));
writeFileSync(path.join(archiveDir, "index.html"), toArchiveIndex(merged, cfg));

// Evergreen monthly rollups built from every archived daily JSON.
const monthlyDir = path.join(out, "monthly");
mkdirSync(monthlyDir, { recursive: true });
const byMonth = new Map();
const allDays = [];
for (const f of readdirSync(dataDir).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort()) {
  const day = JSON.parse(readFileSync(path.join(dataDir, f), "utf8"));
  allDays.push(day);
  const m = issueDate(day.generatedAt).slice(0, 7);
  if (!byMonth.has(m)) byMonth.set(m, []);
  byMonth.get(m).push(day);
}
const monthSummaries = [...byMonth.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([month, days]) => {
  const rollup = monthlyRollup(days);
  writeFileSync(path.join(monthlyDir, `${month}.html`), toMonthly(rollup, cfg, { month }));
  return { month, days: rollup.days, total: rollup.total, lastmod: days.map((d) => issueDate(d.generatedAt)).sort().pop() };
});
writeFileSync(path.join(monthlyDir, "index.html"), toMonthlyIndex(monthSummaries, cfg));
// Evergreen signals page: cross-issue tally from every archived daily JSON, rebuilt daily.
const signals = signalsRollup(allDays);
writeFileSync(path.join(out, "signals.html"), toSignals(signals, cfg));
const signalsUrl = { loc: `${base}/signals.html`, lastmod: issueDate(allDays[allDays.length - 1].generatedAt) };
const monthUrls = [
  ...(monthSummaries.length ? [{ loc: `${base}/monthly/`, lastmod: monthSummaries[0].lastmod }] : []),
  ...monthSummaries.map((m) => ({ loc: `${base}/monthly/${m.month}.html`, lastmod: m.lastmod })),
  signalsUrl,
];

writeFileSync(path.join(out, "sitemap.xml"), toSitemap(merged, cfg, monthUrls));
writeFileSync(path.join(out, "robots.txt"), toRobots(cfg));
writeFileSync(path.join(out, "rss.xml"), toRss(merged.map((h) => ({ ...h, title: `${cfg.brand} — ${h.date}` })), cfg));
if (cfg.indexNowKey) writeFileSync(path.join(out, `${cfg.indexNowKey}.txt`), cfg.indexNowKey);
const assetsDir = path.join(root, "assets");
for (const cover of readdirSync(assetsDir).filter((f) => /^cover.*\.(jpe?g|png)$/i.test(f))) {
  copyFileSync(path.join(assetsDir, cover), path.join(out, cover));
}

const c = counts(digest);
console.log(`[build] ${date} total=${c.total}`, JSON.stringify(c.bySection));
for (const [k, sec] of Object.entries(digest.sections)) {
  if (sec.warnings?.length) console.warn(`[warn] ${k}: ${sec.warnings.join(" | ")}`);
}
console.log(
  `[build] wrote out/digest-${date}.md, out/index.html, out/archive/${date}.html, out/archive/index.html, out/signals.html, out/data/latest.json, out/history.json, out/rss.xml, out/sitemap.xml, out/robots.txt`,
);
