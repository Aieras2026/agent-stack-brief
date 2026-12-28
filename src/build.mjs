import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectAll } from "./sources.mjs";
import { toMarkdown, toHtml, toRss, issueDate, counts, siteBase, summaryLine, toArchiveIndex, toSitemap, toRobots } from "./render.mjs";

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
writeFileSync(path.join(out, "sitemap.xml"), toSitemap(merged, cfg));
writeFileSync(path.join(out, "robots.txt"), toRobots(cfg));
writeFileSync(path.join(out, "rss.xml"), toRss(merged.map((h) => ({ ...h, title: `${cfg.brand} — ${h.date}` })), cfg));
if (cfg.indexNowKey) writeFileSync(path.join(out, `${cfg.indexNowKey}.txt`), cfg.indexNowKey);
for (const cover of ["cover.jpg", "cover-square.jpg"]) {
  const src = path.join(root, "assets", cover);
  if (existsSync(src)) copyFileSync(src, path.join(out, cover));
}

const c = counts(digest);
console.log(`[build] ${date} total=${c.total}`, JSON.stringify(c.bySection));
for (const [k, sec] of Object.entries(digest.sections)) {
  if (sec.warnings?.length) console.warn(`[warn] ${k}: ${sec.warnings.join(" | ")}`);
}
console.log(
  `[build] wrote out/digest-${date}.md, out/index.html, out/archive/${date}.html, out/archive/index.html, out/data/latest.json, out/history.json, out/rss.xml, out/sitemap.xml, out/robots.txt`,
);
