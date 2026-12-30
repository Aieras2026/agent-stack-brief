#!/usr/bin/env node
// Apply neutral UTM attribution + the fixed free/paid CTA block to already-published articles.
// Default target: config.devtoCompare.aLine (the A-line articles we own). Dry-run unless --apply.
//
//   node scripts/apply-utm.mjs                 # preview diffs into .workbuddy/tmp/utm-<id>.md
//   node scripts/apply-utm.mjs --apply         # PUT body_markdown to dev.to
//   node scripts/apply-utm.mjs --ids=1,2 --apply
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attributeMarkdown, ensureCta, utmUrl } from "../src/attribution.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));

function arg(name) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
}
const apply = process.argv.includes("--apply");

function readKey() {
  if (process.env.DEVTO_API_KEY) return process.env.DEVTO_API_KEY.trim();
  const f = path.join(root, ".workbuddy", "devto_key.txt");
  return existsSync(f) ? readFileSync(f, "utf8").trim() : "";
}
const key = readKey();
if (!key) {
  console.error("[utm] DEVTO_API_KEY not set and .workbuddy/devto_key.txt missing - nothing to do");
  process.exit(1);
}

const ids = arg("ids")
  ? arg("ids").split(",").map((s) => Number(s.trim())).filter(Boolean)
  : (cfg.devtoCompare?.aLine || []).map(Number);
if (!ids.length) {
  console.error("[utm] no article ids: pass --ids= or set config.devtoCompare.aLine");
  process.exit(1);
}

const headers = { "api-key": key, Accept: "application/json" };

function rewriteArticle(id, article, config) {
  let md = String(article.body_markdown || "");
  const content = `article-${id}`;
  md = attributeMarkdown(md, config, { source: "devto", content });
  // Repair a link label left empty by an earlier publish ("Free daily issue: " with no URL).
  const siteLink = `[${config.brand}](${utmUrl(config.siteUrl, config, { source: "devto", content })})`;
  md = md.replace(/^(Free daily issue:)[ \t]*$/m, `$1 ${siteLink}`);
  md = ensureCta(md, config, { source: "devto", content });
  return md.trimEnd() + "\n";
}

const previewDir = path.join(root, ".workbuddy", "tmp");
mkdirSync(previewDir, { recursive: true });

for (const id of ids) {
  const res = await fetch(`https://dev.to/api/articles/${id}`, { headers });
  if (!res.ok) {
    console.error(`[utm] ${id}: GET failed HTTP ${res.status}`);
    continue;
  }
  const article = await res.json();
  const before = String(article.body_markdown || "");
  const after = rewriteArticle(id, article, cfg);
  const preview = path.join(previewDir, `utm-${id}.md`);
  writeFileSync(preview, after, "utf8");
  const changed = before.trimEnd() + "\n" !== after;
  const utmCount = (after.match(/utm_source=/g) || []).length;
  console.log(`[utm] ${id} changed=${changed} utmLinks=${utmCount} marker=${after.includes("<!-- asb-cta:v1 -->")} preview=${path.relative(root, preview)}`);
  if (!changed) continue;
  if (!apply) continue;

  const put = await fetch(`https://dev.to/api/articles/${id}`, {
    method: "PUT",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ article: { body_markdown: after } }),
  });
  if (!put.ok) {
    console.error(`[utm] ${id}: PUT failed HTTP ${put.status} ${(await put.text()).slice(0, 300)}`);
    process.exitCode = 1;
    continue;
  }
  const saved = await put.json();
  console.log(`[utm] ${id}: updated -> ${saved.url} (edited_at ${saved.edited_at})`);
}
