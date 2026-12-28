import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectAll } from "../src/sources.mjs";
import { toMarkdown, issueDate } from "../src/render.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
const key = process.env.DEVTO_API_KEY;

if (!key) {
  console.log("[devto] DEVTO_API_KEY not set - skipping publish");
  process.exit(0);
}

const now = Date.now();
const since = now - 7 * 24 * 3600 * 1000;
const date = issueDate(now);
const title = `${cfg.brand} — week ending ${date}`;

try {
  const r = await fetch("https://dev.to/api/articles/me?per_page=30", { headers: { "api-key": key } });
  if (r.ok) {
    const mine = await r.json();
    if (mine.some((a) => String(a.title || "").includes(`week ending ${date}`))) {
      console.log("[devto] already published this week - skipping");
      process.exit(0);
    }
  }
} catch (e) {
  console.warn("[devto] duplicate check skipped:", e.message);
}

const digest = await collectAll(cfg, since, now);
const disclosure =
  "> _Automated disclosure (Fully Autonomous): this post was compiled and published by an automated agent. Every item links to its primary source; nothing here is hand-written or sponsored._";
const body = `${disclosure}\n\n${toMarkdown(digest, cfg, { includeTitle: false, summaryLabel: "This week" })}`;

const res = await fetch("https://dev.to/api/articles", {
  method: "POST",
  headers: { "api-key": key, "content-type": "application/json" },
  body: JSON.stringify({
    article: {
      title,
      body_markdown: body,
      description: cfg.tagline,
      canonical_url: cfg.siteUrl,
      published: true,
      tags: cfg.devtoPublishTags || ["mcp", "ai", "devtools"],
    },
  }),
});

if (!res.ok) {
  console.error("[devto] publish failed:", res.status, (await res.text()).slice(0, 500));
  process.exit(1);
}
const created = await res.json();
console.log(`[devto] published: ${created.url} (id ${created.id})`);
