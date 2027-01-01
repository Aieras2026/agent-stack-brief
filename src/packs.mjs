// Copy for the A-line deliverable packs, generated from config.json so names, URLs and prices
// never drift from the shop config. Single sources: config.productLine, config.siteUrl,
// config.attribution (via src/attribution.mjs). Links carry the neutral UTM schema.
import { utmUrl } from "./attribution.mjs";

const pick = (cfg, role) => (cfg?.productLine || []).find((p) => p.role === role);
const label = (p) => String(p?.name || "").replace(/^.*?—\s*/, "") || p?.slug || p?.id || "";

function priceText(cfg, p) {
  if (!p) return "";
  if (p.model === "free") return "$0 (no purchase)";
  if (p.model === "pwyw") return `from $${Number(cfg?.price?.minUsd ?? p.priceUsd)}, pay what you want`;
  return `$${Number(p.priceUsd)}`;
}

// One-line description per SKU role; wording mirrors the store boundary block.
const ROLE_BLURB = {
  primary:
    "keeps the daily pipeline running; comes with an archive snapshot and a ready-to-run copy of the generator",
  archive:
    "every published issue flattened into offline JSON, Markdown, CSV and HTML in one download",
  deploy:
    "the detailed solutions, three one-click scripts (preflight, fix, up) and the integration recipes",
  deploy_free: "one-command MCP setup, 6 starter recipes",
};

// Free sample pack README: what is free, what is paid — the line — plus where to go next.
export function sampleGuide(cfg, latest) {
  const base = String(cfg.siteUrl || "").replace(/\/+$/, "") + "/";
  const site = (rel, content) => utmUrl(base + rel, cfg, { source: "store", content });
  const shop = (p, content) => utmUrl(p.url, cfg, { source: "store", content });

  const paid = ["primary", "archive", "deploy", "deploy_free"]
    .map((role) => pick(cfg, role))
    .filter(Boolean)
    .map((p) => `- ${label(p)} — ${priceText(cfg, p)}: ${shop(p, `sample-readme-${p.role}`)}${ROLE_BLURB[p.role] ? ` — ${ROLE_BLURB[p.role]}` : ""}`);

  return [
    `# ${cfg.brand} — free sample`,
    ``,
    `This is a free sample of ${cfg.brand}: one full issue as readable Markdown and as machine-readable JSON,`,
    `plus every place to follow the daily changelog for free.`,
    ``,
    `Sample issue: ${latest}`,
    ``,
    `## What is free, what is paid — the line`,
    ``,
    `Free, forever, no account:`,
    `- Daily issue (every day): ${site("", "sample-readme-site")}`,
    `- Archive: ${site("archive/", "sample-readme-site")}`,
    `- Monthly rollups: ${site("monthly/", "sample-readme-site")}`,
    `- RSS: ${site("rss.xml", "sample-readme-site")}`,
    `- Latest JSON: ${site("data/latest.json", "sample-readme-site")}`,
    ``,
    `Paid, optional — offline convenience and voluntary support only. Nothing published on the site is held back:`,
    ...paid,
    ``,
    `Files in this pack`,
    `- sample/latest-issue.md`,
    `- sample/latest-issue.json`,
    ``,
  ].join("\n");
}
