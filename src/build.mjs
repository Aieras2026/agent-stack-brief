import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectAll } from "./sources.mjs";
import { toMarkdown, toHtml, toRss, issueDate, counts, siteBase, summaryLine, toArchiveIndex, toSitemap, toRobots, toLlmsTxt, monthlyRollup, toMonthly, toMonthlyIndex, signalsRollup, toSignals, toDeployKit, toHashnodeWidget, toUpdates } from "./render.mjs";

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

writeFileSync(path.join(dataDir, `${date}.json`), JSON.stringify(digest, null, 2));
writeFileSync(path.join(dataDir, "latest.json"), JSON.stringify(digest, null, 2));
writeFileSync(path.join(out, "index.html"), toHtml(digest, cfg, { canonical: `${base}/` }));

// Every archived day is re-rendered from its JSON on each build, so canonical links, nav and
// footer never stay frozen with the config of the day the issue was first written.
const allDays = readdirSync(dataDir)
  .filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n))
  .map((n) => JSON.parse(readFileSync(path.join(dataDir, n), "utf8")))
  .sort((a, b) => Date.parse(a.generatedAt) - Date.parse(b.generatedAt));
const merged = [];
for (const day of [...allDays].reverse()) {
  const d = issueDate(day.generatedAt);
  writeFileSync(path.join(out, `digest-${d}.md`), toMarkdown(day, cfg));
  writeFileSync(path.join(archiveDir, `${d}.html`), toHtml(day, cfg, { canonical: `${base}/archive/${d}.html`, summaryLabel: d, utmContent: `archive-${d}` }));
  const c = counts(day);
  merged.push({ date: d, file: `digest-${d}.md`, total: c.total, bySection: c.bySection, summary: summaryLine(c) });
}
const historyFile = path.join(out, "history.json");
writeFileSync(historyFile, JSON.stringify(merged.slice(0, 400), null, 2));
writeFileSync(path.join(archiveDir, "index.html"), toArchiveIndex(merged, cfg));

// Evergreen monthly rollups built from every archived daily JSON.
const monthlyDir = path.join(out, "monthly");
mkdirSync(monthlyDir, { recursive: true });
const byMonth = new Map();
for (const day of allDays) {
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
// Evergreen landing page for the Deploy Kit (free CLI + paid offline pack). Reads updates.json
// first so its "What's new" block is the entry for the version this build ships.
const updatesFile = path.join(root, "updates.json");
const updates = existsSync(updatesFile) ? JSON.parse(readFileSync(updatesFile, "utf8")) : { entries: [] };
writeFileSync(path.join(out, "deploy-kit.html"), toDeployKit(cfg, updates));
writeFileSync(path.join(out, "updates.html"), toUpdates(updates, cfg));
const updatesLast = (updates.entries || []).map((e) => e.date).sort().pop();
// Embeddable CTA card for the Hashnode publication (pinned widget on every cross-posted article).
writeFileSync(path.join(out, "hashnode-widget.html"), toHashnodeWidget(cfg));
const signalsUrl = { loc: `${base}/signals.html`, lastmod: issueDate(allDays[allDays.length - 1].generatedAt) };
const deployKitUrl = { loc: `${base}/deploy-kit.html`, lastmod: issueDate(allDays[allDays.length - 1].generatedAt) };
const monthUrls = [
  ...(monthSummaries.length ? [{ loc: `${base}/monthly/`, lastmod: monthSummaries[0].lastmod }] : []),
  ...monthSummaries.map((m) => ({ loc: `${base}/monthly/${m.month}.html`, lastmod: m.lastmod })),
  signalsUrl,
  deployKitUrl,
  { loc: `${base}/updates.html`, lastmod: updatesLast },
];

writeFileSync(path.join(out, "sitemap.xml"), toSitemap(merged, cfg, monthUrls));
writeFileSync(path.join(out, "robots.txt"), toRobots(cfg));
writeFileSync(path.join(out, "llms.txt"), toLlmsTxt(cfg));
writeFileSync(path.join(out, "rss.xml"), toRss(merged.map((h) => ({ ...h, title: `${cfg.brand} — ${h.date}` })), cfg));
if (cfg.indexNowKey) writeFileSync(path.join(out, `${cfg.indexNowKey}.txt`), cfg.indexNowKey);
const assetsDir = path.join(root, "assets");
for (const cover of readdirSync(assetsDir).filter((f) => /^cover.*\.(jpe?g|png)$/i.test(f))) {
  copyFileSync(path.join(assetsDir, cover), path.join(out, cover));
}
// First-party copy of the GoatCounter script (upstream CDN unreachable from some networks).
if (existsSync(path.join(assetsDir, "goatcounter.js"))) {
  copyFileSync(path.join(assetsDir, "goatcounter.js"), path.join(out, "goatcounter.js"));
}

const c = counts(digest);
console.log(`[build] ${date} total=${c.total}`, JSON.stringify(c.bySection));
for (const [k, sec] of Object.entries(digest.sections)) {
  if (sec.warnings?.length) console.warn(`[warn] ${k}: ${sec.warnings.join(" | ")}`);
}
console.log(
  `[build] wrote out/digest-${date}.md, out/index.html, out/archive/${date}.html, out/archive/index.html, out/signals.html, out/data/latest.json, out/history.json, out/rss.xml, out/sitemap.xml, out/robots.txt, out/llms.txt`,
);
