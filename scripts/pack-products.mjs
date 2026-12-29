import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeZip } from "./zip.mjs";

// Builds the extra A-line deliverables:
//   dist/agent-stack-brief-sample.zip   (free sample: latest issue as Markdown + JSON)
//   dist/agent-stack-brief-archive.zip  (paid archive & data pack: JSON, CSV, Markdown, HTML)

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
const out = path.join(root, "out");
const dist = path.join(root, "dist");
const site = cfg.siteUrl;

const read = (rel) => readFileSync(path.join(root, rel));
const entry = (name, data) => ({ name, data: Buffer.isBuffer(data) ? data : Buffer.from(data, "utf8"), mtime: new Date() });

const issueDates = readdirSync(path.join(out, "data"))
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .map((f) => f.replace(/\.json$/, ""))
  .sort();
if (!issueDates.length) throw new Error("no issues in out/data — run `npm run build` first");
const latest = issueDates[issueDates.length - 1];

// ---------- free sample ----------
const sampleGuide = `# ${cfg.brand} — free sample

This is a free sample of ${cfg.brand}: one full issue as readable Markdown and as machine-readable JSON,
plus every place to follow the daily changelog for free.

- Daily issue (free, every day): ${site}
- Archive: ${site}archive/
- Monthly rollups: ${site}monthly/
- RSS: ${site}rss.xml
- Latest JSON: ${site}data/latest.json

Sample issue: ${latest}

Files in this pack
- sample/latest-issue.md
- sample/latest-issue.json

The daily brief stays free. If it saves you time, you can support the run from $1:
https://agent.pocketsflow.com/agent-stack-brief
`;
const sampleEntries = [
  entry("agent-stack-brief-sample/README.md", sampleGuide),
  entry(`agent-stack-brief-sample/sample/latest-issue.md`, read(`out/digest-${latest}.md`)),
  entry(`agent-stack-brief-sample/sample/latest-issue.json`, read(`out/data/${latest}.json`)),
];
mkdirSync(dist, { recursive: true });
const sampleZip = path.join(dist, "agent-stack-brief-sample.zip");
const nSample = writeZip(sampleEntries, sampleZip);
console.log(`[packs] sample: ${nSample} files -> dist/agent-stack-brief-sample.zip (${statSync(sampleZip).size} bytes)`);

// ---------- archive & data pack ----------
const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvRows = ["date,section,name,title,version,points_or_weekly,published_or_updated,url,description"];
for (const date of issueDates) {
  const day = JSON.parse(readFileSync(path.join(out, "data", `${date}.json`), "utf8"));
  for (const [section, sec] of Object.entries(day.sections || {})) {
    for (const it of sec.items || []) {
      if (!it || typeof it !== "object") continue;
      csvRows.push(
        [
          date,
          section,
          it.name || it.repo || it.title || "",
          it.title || it.name || it.repo || "",
          it.version || it.tag || "",
          it.points ?? it.weekly ?? "",
          it.publishedAt || it.updated || it.createdAt || "",
          it.url || it.hnUrl || "",
          it.description || "",
        ]
          .map(csvCell)
          .join(","),
      );
    }
  }
}

const archiveEntries = [];
const archiveGuide = `# ${cfg.brand} — Archive & Data Pack

Snapshot built from every published issue up to ${latest} (${issueDates.length} issue${issueDates.length === 1 ? "" : "s"}).

- data/*.json      — one raw issue per day, plus latest.json
- issues/*.md      — the readable issue text
- issues.csv       — one row per item across all issues (flattened, spreadsheet-ready)
- archive/*.html   — the web archive pages as published
- monthly/*.html   — monthly rollups by month
- signals.html     — running tally across every issue (npm downloads, new MCP servers, discussions)

Everything here is also free to browse online: ${site}
This pack is the offline, structured convenience copy. New issues are free daily at the site;
the pack is regenerated on request — reply to your receipt email if you want a fresh snapshot.

Source method: ${cfg.tagline}
`;
archiveEntries.push(entry("agent-stack-brief-archive/README.md", archiveGuide));
for (const date of issueDates) {
  archiveEntries.push(entry(`agent-stack-brief-archive/data/${date}.json`, read(`out/data/${date}.json`)));
  archiveEntries.push(entry(`agent-stack-brief-archive/issues/${date}.md`, read(`out/digest-${date}.md`)));
}
if (existsSync(path.join(out, "data", "latest.json"))) {
  archiveEntries.push(entry("agent-stack-brief-archive/data/latest.json", read("out/data/latest.json")));
}
archiveEntries.push(entry("agent-stack-brief-archive/issues.csv", csvRows.join("\n") + "\n"));
for (const sub of ["archive", "monthly"]) {
  const dir = path.join(out, sub);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).sort()) {
    if (f.endsWith(".html")) archiveEntries.push(entry(`agent-stack-brief-archive/${sub}/${f}`, read(`out/${sub}/${f}`)));
  }
}

for (const f of ["signals.html"]) {
  if (existsSync(path.join(out, f))) archiveEntries.push(entry(`agent-stack-brief-archive/${f}`, read(`out/${f}`)));
}
const archiveZip = path.join(dist, "agent-stack-brief-archive.zip");
const nArchive = writeZip(archiveEntries, archiveZip);
console.log(`[packs] archive: ${nArchive} files -> dist/agent-stack-brief-archive.zip (${statSync(archiveZip).size} bytes)`);
