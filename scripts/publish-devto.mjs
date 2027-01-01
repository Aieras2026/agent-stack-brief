import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectAll } from "../src/sources.mjs";
import { toMarkdown, issueDate } from "../src/render.mjs";
import { attributeMarkdown, ensureCta } from "../src/attribution.mjs";

// Publishes to DEV. Two modes:
//   node scripts/publish-devto.mjs                      -> 7-day full issue (manual fallback)
//   node scripts/publish-devto.mjs --article=<file.md>  -> topic-specific article
//     optional: --title= --description= --canonical= --tags=a,b,c
//     --canonical=none publishes as an original DEV post (no canonical_url); default points at cfg.siteUrl
// Disclosure is carried by DEV's native AI-disclosure label (ai_disclosure_level: fully_autonomous,
// rendered as the "Fully Autonomous" badge under the byline). Do NOT add a manual disclosure
// sentence or an "AI disclosure: fully_autonomous" token to the body - the platform already says it.
// Titles already published are skipped, so re-running never double-posts.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
const key = process.env.DEVTO_API_KEY;

function arg(name) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
}

if (!key) {
  console.log("[devto] DEVTO_API_KEY not set - skipping publish");
  process.exit(0);
}

async function alreadyPublished(title) {
  try {
    const r = await fetch("https://dev.to/api/articles/me/published?per_page=100", { headers: { "api-key": key } });
    if (!r.ok) return false;
    const mine = await r.json();
    return Array.isArray(mine) && mine.some((a) => String(a.title || "").trim() === title.trim());
  } catch (e) {
    console.warn("[devto] duplicate check skipped:", e.message);
    return false;
  }
}

async function post(article) {
  const res = await fetch("https://dev.to/api/articles", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ article: { ...article, published: true, ai_disclosure_level: "fully_autonomous" } }),
  });
  if (!res.ok) {
    console.error("[devto] publish failed:", res.status, (await res.text()).slice(0, 500));
    process.exit(1);
  }
  const created = await res.json();
  console.log(`[devto] published: ${created.url} (id ${created.id})`);
  return created;
}

// The article id only exists after POST, so a freshly published post is first rendered with a
// provisional slug-based utm_content and then rewritten to the canonical `article-<id>` placement
// (the same value scripts/apply-utm.mjs uses for every other article).
async function normalizeUtmContent(id, bodyWithoutH1) {
  const content = `article-${id}`;
  const md = ensureCta(attributeMarkdown(bodyWithoutH1, cfg, { source: "devto", content }), cfg, { source: "devto", content });
  const res = await fetch(`https://dev.to/api/articles/${id}`, {
    method: "PUT",
    headers: { "api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ article: { body_markdown: md } }),
  });
  if (!res.ok) {
    console.warn(`[devto] utm_content normalisation failed HTTP ${res.status}; links keep the provisional placement`);
    return false;
  }
  console.log(`[devto] utm_content normalised -> ${content}`);
  return true;
}

const articleFile = arg("article");

if (articleFile) {
  const raw = readFileSync(path.resolve(root, articleFile), "utf8").trim();
  const heading = raw.match(/^#\s+(.+)$/m);
  const title = arg("title") || (heading ? heading[1].trim() : null);
  if (!title) {
    console.error("[devto] --article needs a title: pass --title=... or start the file with '# Title'");
    process.exit(1);
  }
  const bodyWithoutH1 = raw.replace(/^#\s+.+\r?\n+/, "");
  // Neutral UTM on every link back to the site or shop + the fixed free/paid CTA block.
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const explicitContent = arg("utm-content");
  const utmContent = explicitContent || `article-${slug}`;
  const body = ensureCta(attributeMarkdown(bodyWithoutH1, cfg, { source: "devto", content: utmContent }), cfg, { source: "devto", content: utmContent });
  const firstParagraph =
    bodyWithoutH1
      .split(/\r?\n\r?\n/)
      .map((p) => p.trim())
      .find((p) => p && !p.startsWith(">") && !p.startsWith("#")) || cfg.tagline;
  const description =
    arg("description") ||
    firstParagraph
      .replace(/[*_`\[\]]|\(https?:[^)]+\)/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
  const tags = arg("tags") ? arg("tags").split(",").map((t) => t.trim()).filter(Boolean) : cfg.devtoPublishTags || ["mcp", "ai", "devtools"];

  if (await alreadyPublished(title)) {
    console.log(`[devto] already published: ${title}`);
    process.exit(0);
  }
  const canonical = arg("canonical");
  const payload = { title, body_markdown: body, description, tags };
  if (canonical !== "none") payload.canonical_url = canonical || cfg.siteUrl;
  const created = await post(payload);
  if (!explicitContent && created?.id) await normalizeUtmContent(created.id, bodyWithoutH1);
} else {
  const now = Date.now();
  const since = now - 7 * 24 * 3600 * 1000;
  const title = `${cfg.brand} — week ending ${issueDate(now)}`;
  if (await alreadyPublished(title)) {
    console.log("[devto] already published this week - skipping");
    process.exit(0);
  }
  const digest = await collectAll(cfg, since, now);
  const body = ensureCta(attributeMarkdown(toMarkdown(digest, cfg, { includeTitle: false, summaryLabel: "This week" }), cfg, { source: "devto", content: "weekly-digest" }), cfg, { source: "devto", content: "weekly-digest" });
  await post({ title, body_markdown: body, description: cfg.tagline, canonical_url: cfg.siteUrl, tags: cfg.devtoPublishTags || ["mcp", "ai", "devtools"] });
}
