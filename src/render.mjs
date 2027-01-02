import { utmUrl } from "./attribution.mjs";

export const esc = (s = "") =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const issueDate = (isoOrMs) => new Date(isoOrMs).toISOString().slice(0, 10);

// Sales switch — single truth: config.storeStatus.open. When false the products are being polished:
// every checkout link disappears from the site, a status notice is shown instead, and the store
// SKUs must be unpublished (scripts/check-product.mjs --live fails unless published === false).
export const salesOpen = (cfg) => cfg?.storeStatus?.open !== false;
export const pausedNotice = (cfg) => {
  if (salesOpen(cfg)) return "";
  const st = cfg.storeStatus || {};
  const link = `<a href="${esc(siteBase(cfg))}/updates.html">What we are fixing</a>`;
  return `<div class="paused"><strong>${esc(st.title || "Polishing the next version — sales are paused.")}</strong> ${esc(st.note || "")} ${link}.</div>`;
};
export const hasBuyLink = (cfg) => salesOpen(cfg) && Boolean(cfg.buyUrl) && !/YOUR-|REPLACE_ME/.test(cfg.buyUrl);

// Latest "What's new" block: the updates.json entry for the shipped version (or the newest entry).
// Single source for the deploy-kit page, the kit README check and the store copy.
export function whatsNew(cfg, updates) {
  const version = String(cfg?.deploy?.kitVersion || "");
  const entries = Array.isArray(updates?.entries) ? updates.entries : [];
  return entries.find((e) => String(e.title || "").includes(`v${version}`)) || entries[0] || null;
}

// Privacy-friendly, cookie-less page counting (GoatCounter). Driven by config.analytics.goatcounter;
// the script itself is vendored at assets/goatcounter.js and served first-party, because the upstream
// gc.zgo.at CDN is unreachable from some networks while the count endpoint remains reachable.
// an invalid or missing code emits nothing, so no broken or third-party-unexpected script ships.
export const analyticsTag = (cfg) => {
  const code = String(cfg.analytics?.goatcounter || "").trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(code)) return "";
  return `<script data-goatcounter="https://${code}.goatcounter.com/count" async src="${esc(siteBase(cfg))}/goatcounter.js"></script>`;
};

export const clickAttr = (cfg, path) => {
  const code = String(cfg.analytics?.goatcounter || "").trim();
  return /^[a-z0-9][a-z0-9-]*$/.test(code) ? ` data-goatcounter-click="${esc(path)}"` : "";
};

// Secondary CTA on issue/archive/signals pages: surfaces the self-serve Deploy Kit landing page
// (free MIT starter + paid offline pack) next to the primary Support button. Names, prices and
// recipe counts come from config.productLine / config.deploy; the click is tracked so the
// landing page's pull can be compared with store clicks (`outbound/product-*`).
export function deployKitCta(cfg, content = "issue") {
  if (!salesOpen(cfg)) return "";
  const pick = (role) => (cfg.productLine || []).find((p) => p.role === role);
  const starter = pick("deploy_free");
  const kit = pick("deploy");
  if (!starter && !kit) return "";
  const base = siteBase(cfg);
  const href = utmUrl(`${base}/deploy-kit.html`, cfg, { source: "site", content });
  const label = String((kit || starter).name || "Deploy Kit").split("—").pop().trim();
  const freeIds = cfg.deploy?.freeRecipeIds || [];
  const proIds = cfg.deploy?.proRecipeIds || [];
  const parts = [];
  if (starter) parts.push(freeIds.length ? `free starter: ${freeIds.length} recipes` : "free starter");
  if (kit) {
    // Count only what the paid kit adds (pro recipes) — never free + pro summed into one number.
    parts.push(proIds.length ? `Deploy Kit: ${proIds.length} integration recipes + 3 scripts, $${Number(kit.priceUsd)}` : `Deploy Kit: $${Number(kit.priceUsd)}`);
  }
  return `<p class="alt">Wiring MCP servers into Claude Code, Cursor or VS Code? <a href="${esc(href)}"${clickAttr(cfg, "cta/deploy-kit")}>${esc(label)}</a> writes the client config and smoke-tests the server in one command (${esc(parts.join(" · "))}).</p>`;
}

// Remaining SKUs from config.productLine (free sample + archive data pack) so every product is one
// click from the pages that actually get traffic. Labels and prices come from config, never copy;
// each click is tracked with its own `outbound/product-<role>` event.
export function moreSkusCta(cfg, content = "issue") {
  if (!salesOpen(cfg)) return "";
  const pick = (role) => (cfg.productLine || []).find((p) => p.role === role);
  const link = (p) => {
    const label = String(p.name || "").split("—").pop().trim() || p.slug || p.id;
    const price = p.paid ? ` — $${Number(p.priceUsd)}` : " — free";
    return `<a href="${esc(utmUrl(p.url, cfg, { source: "site", content }))}"${clickAttr(cfg, `outbound/product-${p.role}`)}>${esc(label + price)}</a>`;
  };
  const parts = [pick("sample"), pick("archive")].filter(Boolean).map(link);
  if (!parts.length) return "";
  return `<p class="alt">More from the same data: ${parts.join(" · ")}.</p>`;
}

// Above-the-fold strip for issue/archive pages. The bottom CTA block sits after the whole issue,
// so readers who leave from the first screen never see it (14 site visits in 7 days, 0 tracked
// product clicks). One slim line under the summary links straight to the store's deploy SKUs
// (direct product clicks, not a landing-page hop) and to the /deploy-kit.html explainer. Labels,
// prices and URLs come from config.productLine; renders only when checkout is configured and the
// deploy SKUs exist, and each link carries its own click event.
export function topStrip(cfg, content = "issue") {
  if (!hasBuyLink(cfg)) return "";
  const pick = (role) => (cfg.productLine || []).find((p) => p.role === role);
  const starter = pick("deploy_free");
  const kit = pick("deploy");
  if (!starter || !kit) return "";
  const link = (p, price = "") =>
    `<a href="${esc(utmUrl(p.url, cfg, { source: "site", content }))}"${clickAttr(cfg, `outbound/product-${p.role}`)}><strong>${esc(`${String(p.name || "").split("—").pop().trim() || p.slug || p.id}${price}`)}</strong></a>`;
  const page = utmUrl(`${siteBase(cfg)}/deploy-kit.html`, cfg, { source: "site", content });
  return `<div class="strip"><strong>Missing a token, a connection string or the right config key?</strong> <a href="${esc(page)}"${clickAttr(cfg, "cta/deploy-kit-top")}>Deploy Kit</a> starts with a free <code>doctor</code> that finds what is wrong, and a $${Number(kit.priceUsd)} kit that says what you are missing and solves it with three one-click scripts — ${link(starter)} · ${link(kit, ` — $${Number(kit.priceUsd)}`)}.</div>`;
}

// One CTA block shared by issue/archive pages (toHtml) and the signals page, so the SKU ladder
// cannot drift between templates. Empty when no checkout link is configured. The primary SKU is
// a tip, not a purchase (config decision 2027-01-02): the copy says so before the button.
export function supportCta(cfg, content = "issue") {
  if (!hasBuyLink(cfg)) return "";
  return `<div class="cta"><strong>Found this useful?</strong><p>Every issue and every archive page is free and stays free — a tip unlocks nothing. If this saves you time, you can tip any amount from $${esc(cfg.price.minUsd)} to fund the automated run (pay what you want).</p><a class="btn" href="${esc(utmUrl(cfg.buyUrl, cfg, { source: "site", content }))}"${clickAttr(cfg, "outbound/product-primary")}>Tip — from $${esc(cfg.price.minUsd)}</a>${deployKitCta(cfg, content)}${moreSkusCta(cfg, content)}</div>`;
}

export const siteBase = (cfg) => String(cfg.siteUrl || "").replace(/\/+$/, "");

const SECTIONS = [
  { key: "mcp", md: "New in the MCP Registry", source: "official MCP Registry" },
  { key: "gh", md: "Core releases", source: "GitHub" },
  { key: "npm", md: "npm packages updated", source: "npm registry" },
  { key: "osv", md: "Security advisories", source: "OSV" },
  { key: "hn", md: "Discussions", source: "Hacker News, DEV" },
];

export function counts(d) {
  const s = d.sections || {};
  const n = (k) => (s[k]?.items || []).length;
  const bySection = { mcp: n("mcp"), gh: n("gh"), npm: n("npm"), osv: n("osv"), hn: n("hn"), devto: n("devto") };
  const total = bySection.mcp + bySection.gh + bySection.npm + bySection.osv + bySection.hn + bySection.devto;
  return { bySection, total };
}

export function summaryLine(c) {
  const b = c.bySection;
  const parts = [];
  if (b.mcp) parts.push(`${b.mcp} new MCP server${b.mcp > 1 ? "s" : ""}`);
  if (b.gh) parts.push(`${b.gh} release${b.gh > 1 ? "s" : ""}`);
  if (b.npm) parts.push(`${b.npm} npm update${b.npm > 1 ? "s" : ""}`);
  if (b.osv) parts.push(`${b.osv} advisor${b.osv > 1 ? "ies" : "y"}`);
  if (b.hn + b.devto) parts.push(`${b.hn + b.devto} discussion${b.hn + b.devto > 1 ? "s" : ""}`);
  return parts.length ? parts.join(" · ") : "A quiet day across the agent stack.";
}

// Every source is always reported as ok or failed, so a missing section is never mistaken
// for a quiet day. Warnings come from src/sources.mjs (per-source or per-target failures).
const COVERAGE = [
  { key: "mcp", label: "MCP Registry" },
  { key: "gh", label: "GitHub Releases" },
  { key: "npm", label: "npm registry" },
  { key: "osv", label: "OSV" },
  { key: "hn", label: "Hacker News" },
  { key: "devto", label: "DEV" },
];

export function coverage(d) {
  const s = d.sections || {};
  return COVERAGE.map(({ key, label }) => {
    const warnings = (s[key]?.warnings || []).map((w) => String(w).replace(/\s+/g, " ").trim()).filter(Boolean);
    return { key, label, ok: warnings.length === 0, warnings };
  });
}

export function coverageLine(d) {
  return coverage(d)
    .map((c) => `${c.label} ${c.ok ? "✓" : "✗"}`)
    .join(" · ");
}

function coverageFailures(d) {
  return coverage(d)
    .filter((c) => !c.ok)
    .map((c) => ({ label: c.label, reason: c.warnings.join("; ").slice(0, 160) }));
}

function mdSection(key, sec, cfg) {
  const items = sec?.items || [];
  if (!items.length) return "";
  if (key === "mcp") {
    const rows = items.map((i) => {
      const bits = [`\`${i.name}\``, i.version ? `v${i.version}` : "", i.transport].filter(Boolean).join(" · ");
      return `- **${i.title || i.name}** — ${i.description || "No description provided."}\n  ${bits}`;
    });
    return `## New in the MCP Registry\n\n${rows.join("\n")}\n`;
  }
  if (key === "gh") {
    const rows = items.map((i) => `- **[${i.repo} ${i.tag}](${i.url})**${i.prerelease ? " _(pre-release)_" : ""} — ${i.name}`);
    return `## Core releases\n\n${rows.join("\n")}\n`;
  }
  if (key === "npm") {
    const rows = items.map((i) => `- **[\`${i.name}\`](${i.url})** v${i.version} — ${i.description} _(${i.weekly.toLocaleString("en-US")} weekly downloads)_`);
    return `## npm packages updated\n\n${rows.join("\n")}\n`;
  }
  if (key === "osv") {
    const rows = items.map((i) => `- **[${i.id}](${i.url})** — ${i.summary} _(${i.package}, ${i.ecosystem})_`);
    return `## Security advisories\n\n${rows.join("\n")}\n`;
  }
  return "";
}

export function toMarkdown(d, cfg, opts = {}) {
  const date = issueDate(d.generatedAt);
  const c = counts(d);
  const s = d.sections || {};
  const lines = [];
  if (opts.includeTitle !== false) lines.push(`# ${cfg.brand} — ${date}`, "");
  lines.push(`_${cfg.tagline}_`, "");
  lines.push(`**${opts.summaryLabel || "Today"}:** ${summaryLine(c)}`, "");
  const failures = coverageFailures(d);
  if (failures.length) {
    const names = failures.map((f) => `**${f.label}** (${f.reason})`).join(", ");
    lines.push(`> **Coverage note:** could not fully fetch ${names} — the affected section${failures.length > 1 ? "s" : ""} may be incomplete.`, "");
  }

  const parts = [];
  for (const sec of SECTIONS) {
    if (sec.key === "hn") continue;
    const md = mdSection(sec.key, s[sec.key], cfg);
    if (md) parts.push(md);
  }
  const hn = s.hn?.items || [];
  const dv = s.devto?.items || [];
  if (hn.length || dv.length) {
    const rows = [
      ...hn.map((i) => `- **[${i.title}](${i.url})** — ${i.points} points, ${i.comments} comments · [HN thread](${i.hnUrl})`),
      ...dv.map((i) => `- **[${i.title}](${i.url})** — ${i.reactions} reactions · by ${i.author || "unknown"}`),
    ];
    parts.push(`## Discussions\n\n${rows.join("\n")}\n`);
  }
  lines.push(parts.join("\n").trim(), "");

  lines.push("---", "");
  const footer = [
    `_Compiled and published by an automated agent (Fully Autonomous). Every item links to its primary source; nothing here is hand-written or sponsored._`,
  ];
  if (hasBuyLink(cfg)) {
    footer.push(`_Found this useful? The brief stays free — you can tip from $${cfg.price.minUsd} (pay what you want, it unlocks nothing): ${cfg.buyUrl}_`);
  } else if (!salesOpen(cfg)) {
    footer.push(`_Sales are paused while we polish the next version; the brief stays free. What we are fixing: ${siteBase(cfg)}/updates.html_`);
  }
  footer.push(`_Free JSON, archive, signals and RSS: ${cfg.siteUrl}_`);
  footer.push(`_Sources checked: ${coverageLine(d)}_`);
  lines.push(footer.join("\n\n"));
  return lines.join("\n") + "\n";
}

const STYLE = `
:root{color-scheme:light dark;--bg:#ffffff;--fg:#16181d;--muted:#5b6470;--line:#e4e7ec;--card:#f7f8fa;--accent:#1a56db;--warn-bg:#fff8e6;--warn-line:#f0c36d;--warn-fg:#6b4e00}
@media (prefers-color-scheme:dark){:root{--bg:#111317;--fg:#e8eaee;--muted:#9aa3af;--line:#262a31;--card:#181b20;--accent:#7aa2ff;--warn-bg:#2a2210;--warn-line:#6b5320;--warn-fg:#f2d38a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:40px 20px 64px}
h1{font-size:26px;line-height:1.25;margin:0 0 6px}h2{font-size:15px;letter-spacing:.02em;text-transform:uppercase;color:var(--muted);margin:34px 0 10px}
p{margin:6px 0 0;color:var(--muted)}a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
.meta{color:var(--muted);font-size:13px}.summary{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:18px 0 4px;font-size:14px}
.nav{display:flex;gap:16px;font-size:13px;margin:0 0 18px}
ul{list-style:none;margin:0;padding:0}li{padding:12px 0;border-bottom:1px solid var(--line)}li:last-child{border-bottom:0}
.row{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.tag{font-size:11px;padding:1px 6px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
code{font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--card);padding:1px 5px;border-radius:4px}
.cta{margin:40px 0 0;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px}
.strip{margin:10px 0 0;background:var(--card);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:8px;padding:9px 12px;font-size:13.5px;color:var(--muted)}
.strip strong{color:var(--fg)}.strip a{font-weight:600}
.cov{margin:14px 0 0;background:var(--warn-bg);border:1px solid var(--warn-line);color:var(--warn-fg);border-radius:10px;padding:10px 14px;font-size:13.5px}
.paused{margin:0 0 18px;background:var(--warn-bg);border:1px solid var(--warn-line);color:var(--warn-fg);border-radius:10px;padding:10px 14px;font-size:13.5px}
.paused a{color:inherit;text-decoration:underline}
.paused-inline{font-style:normal;font-weight:600;color:var(--warn-fg);background:var(--warn-bg);border:1px solid var(--warn-line);border-radius:6px;padding:2px 8px;font-size:13px}
.cov strong{font-weight:600}
.cta a.btn{display:inline-block;margin-top:10px;background:var(--accent);color:#fff;padding:9px 14px;border-radius:8px;font-weight:600}
.cta p.alt{margin-top:12px;padding-top:12px;border-top:1px solid var(--line);font-size:13.5px}.cta p.alt a{font-weight:600}
footer{margin-top:28px;color:var(--muted);font-size:12.5px}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin:14px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px}
.card h3{margin:0 0 6px;font-size:16px}
.btn{display:inline-block;margin-top:10px;background:var(--accent);color:#fff;padding:9px 14px;border-radius:8px;font-weight:600}
.btn.alt{background:transparent;color:var(--accent);border:1px solid var(--accent)}
pre{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;overflow:auto;font-size:12.5px;line-height:1.5}
table{width:100%;border-collapse:collapse;font-size:13px;margin:10px 0}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line)}
th{color:var(--muted);font-weight:600}
small.note{display:block;margin-top:8px;color:var(--muted);font-size:12px}
`;

function htmlSection(title, items, render) {
  if (!items.length) return "";
  return `<section><h2>${esc(title)}</h2><ul>${items.map((i) => render(i)).join("")}</ul></section>`;
}

// JSON-LD for crawlers (Article per issue). "<" is escaped so content can never close the script tag.
function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
}

export function issueJsonLd(d, cfg, opts = {}) {
  const base = siteBase(cfg);
  const date = issueDate(d.generatedAt);
  const canonical = opts.canonical || `${base}/`;
  const c = counts(d);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${cfg.brand} — ${date}`,
    description: `${date}: ${summaryLine(c)} — ${cfg.tagline}`,
    datePublished: d.generatedAt || date,
    dateModified: d.generatedAt || date,
    url: canonical,
    mainEntityOfPage: canonical,
    image: `${base}/cover.jpg`,
    inLanguage: "en",
    isAccessibleForFree: true,
    author: { "@type": "Organization", name: cfg.brand },
    publisher: { "@type": "Organization", name: cfg.brand, logo: { "@type": "ImageObject", url: `${base}/cover-square.jpg` } },
  };
}

export function toHtml(d, cfg, opts = {}) {
  const date = issueDate(d.generatedAt);
  const base = siteBase(cfg);
  const c = counts(d);
  const s = d.sections || {};
  const canonical = opts.canonical || `${base}/`;
  const summary = summaryLine(c);
  const desc = `${date}: ${summary} — ${cfg.tagline}`;
  const body = [
    htmlSection("New in the MCP Registry", s.mcp?.items || [], (i) =>
      `<li><div class="row"><strong>${esc(i.title || i.name)}</strong>${i.version ? `<span class="tag">v${esc(i.version)}</span>` : ""}${i.transport ? `<span class="tag muted">${esc(i.transport)}</span>` : ""}</div><p>${esc(i.description || "")}</p><code>${esc(i.name)}</code></li>`),
    htmlSection("Core releases", s.gh?.items || [], (i) =>
      `<li><div class="row"><a href="${esc(i.url)}"><strong>${esc(i.repo)} ${esc(i.tag)}</strong></a>${i.prerelease ? `<span class="tag muted">pre-release</span>` : ""}</div><p>${esc(i.name)}</p></li>`),
    htmlSection("npm packages updated", s.npm?.items || [], (i) =>
      `<li><div class="row"><a href="${esc(i.url)}"><code>${esc(i.name)}</code></a><span class="tag muted">v${esc(i.version)}</span><span class="tag muted">${i.weekly.toLocaleString("en-US")}/wk</span></div><p>${esc(i.description)}</p></li>`),
    htmlSection("Security advisories", s.osv?.items || [], (i) =>
      `<li><div class="row"><a href="${esc(i.url)}"><strong>${esc(i.id)}</strong></a><span class="tag muted">${esc(i.package)} · ${esc(i.ecosystem)}</span></div><p>${esc(i.summary)}</p></li>`),
    htmlSection("Discussions", [...(s.hn?.items || []), ...(s.devto?.items || [])], (i) =>
      `<li><div class="row"><a href="${esc(i.url)}"><strong>${esc(i.title)}</strong></a></div><p>${i.points !== undefined ? `${i.points} points · ${i.comments} comments` : `${i.reactions} reactions · ${esc(i.author || "")}`}</p></li>`),
  ].join("");

  const cta = supportCta(cfg, opts.utmContent || "issue");
  const failures = coverageFailures(d);
  const coverageNote = failures.length
    ? `<div class="cov"><strong>Coverage note:</strong> could not fully fetch ${failures.map((f) => `${esc(f.label)} (${esc(f.reason)})`).join(", ")} — the affected section${failures.length > 1 ? "s" : ""} may be incomplete.</div>`
    : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(cfg.brand)} — ${esc(date)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(`${cfg.brand} — ${date}`)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(cfg.brand)}">
<meta property="og:image" content="${esc(`${base}/cover.jpg`)}">
<meta property="og:image:width" content="2400">
<meta property="og:image:height" content="1260">
<meta property="og:image:alt" content="${esc(`${cfg.brand} — daily AI agent tooling changelog`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(`${cfg.brand} — ${date}`)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(`${base}/cover.jpg`)}">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.brand)} RSS" href="${esc(`${base}/rss.xml`)}">
${jsonLd(issueJsonLd(d, cfg, { canonical }))}
<style>${STYLE}</style></head><body><main>
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/deploy-kit.html">Deploy Kit</a><a href="${esc(base)}/updates.html">Updates</a><a href="${esc(base)}/rss.xml">RSS</a></nav>${pausedNotice(cfg)}
<h1>${esc(cfg.brand)} — ${esc(date)}</h1>
<div class="meta">${esc(cfg.tagline)}</div>
<div class="summary"><strong>${esc(opts.summaryLabel || "Today")}:</strong> ${esc(summary)}</div>
${topStrip(cfg, opts.utmContent || "issue")}
${coverageNote}
${body}
${cta}
<footer>Sources checked: ${esc(coverageLine(d))}. Machine-readable: <a href="${esc(base)}/data/latest.json">data/latest.json</a> · <a href="${esc(base)}/archive/">Archive</a> · <a href="${esc(base)}/rss.xml">RSS</a>. Disclosure: Fully Autonomous.</footer>
</main>
${analyticsTag(cfg)}
</body></html>
`;
}

export function toArchiveIndex(history, cfg) {
  const base = siteBase(cfg);
  const rows = history
    .map((h) => {
      const b = h.bySection || {};
      const bits = [b.mcp ? `${b.mcp} MCP` : "", b.gh ? `${b.gh} release${b.gh > 1 ? "s" : ""}` : "", b.npm ? `${b.npm} npm` : "", b.osv ? `${b.osv} advisor${b.osv > 1 ? "ies" : "y"}` : ""].filter(Boolean).join(" · ");
      return `<li><div class="row"><a href="./${esc(h.date)}.html"><strong>${esc(h.date)}</strong></a>${bits ? `<span class="tag muted">${esc(bits)}</span>` : ""}<span class="tag muted">${esc(String(h.total ?? 0))} items</span></div></li>`;
    })
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(cfg.brand)} — Archive</title>
<meta name="description" content="Every issue of ${esc(cfg.brand)}. ${esc(cfg.tagline)}">
<link rel="canonical" href="${esc(base)}/archive/">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.brand)} RSS" href="${esc(base)}/rss.xml">
${jsonLd({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: `${cfg.brand} — Archive`,
  url: `${base}/archive/`,
  hasPart: history.slice(0, 50).map((h) => ({ "@type": "Article", headline: `${cfg.brand} — ${h.date}`, url: `${base}/archive/${h.date}.html`, datePublished: h.date })),
})}
<style>${STYLE}</style></head><body><main>
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/deploy-kit.html">Deploy Kit</a><a href="${esc(base)}/updates.html">Updates</a><a href="${esc(base)}/rss.xml">RSS</a></nav>${pausedNotice(cfg)}
<h1>${esc(cfg.brand)} — Archive</h1>
<div class="meta">${esc(cfg.tagline)}</div>
<ul>${rows || `<li><p>No issues yet.</p></li>`}</ul>
</main>
${analyticsTag(cfg)}
</body></html>
`;
}

export function toSitemap(history, cfg, extra = []) {
  const base = siteBase(cfg);
  const latest = history[0]?.date;
  const urls = [
    { loc: `${base}/`, lastmod: latest },
    { loc: `${base}/archive/`, lastmod: latest },
    ...history.map((h) => ({ loc: `${base}/archive/${h.date}.html`, lastmod: h.date })),
    ...extra,
  ];
  const body = urls
    .map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${esc(u.lastmod)}</lastmod>` : ""}</url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function toRobots(cfg) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteBase(cfg)}/sitemap.xml\n`;
}

// llms.txt (llmstxt.org): a plain-Markdown map for AI crawlers and assistants that summarise or
// recommend developer tools. Every page URL, product name, price and package name comes from
// config so this file can never drift from the site or the store; no UTM here because the links
// are read by machines, not clicked by humans.
export function toLlmsTxt(cfg) {
  const base = siteBase(cfg);
  const brand = cfg.brand || "Agent Stack Brief";
  const lines = [`# ${brand}`, "", `> ${cfg.tagline || ""}`, ""];
  lines.push(
    "## Daily issue",
    `- [Today's issue](${base}/): one short, source-linked daily digest — new MCP servers, core releases, updated npm packages, advisories and discussions; every item links to its primary source.`,
    `- [Archive](${base}/archive/): every past issue, one permanent page per day.`,
    `- [Monthly rollups](${base}/monthly/): distinct items across each month's issues.`,
    `- [Signals](${base}/signals.html): cross-issue tally of npm packages by weekly downloads, new MCP servers, release cadence and advisories.`,
    `- [Latest issue as JSON](${base}/data/latest.json) and [history.json](${base}/history.json): the same data, machine-readable.`,
    `- [Updates](${base}/updates.html): what changed in the product, the data and the site.`,
    `- [RSS](${base}/rss.xml)`,
    ""
  );
  const npm = String(cfg.deploy?.npm || "").trim();
  if (npm) {
    const registry = cfg.deploy?.repoLabel ? `io.github.${cfg.deploy.repoLabel}` : "";
    lines.push(
      "## Agent Stack Deploy — free CLI, also runs as an MCP server",
      `- [Deploy Kit page](${base}/deploy-kit.html): what the tool does, measured smoke-test numbers, and the free-vs-paid split.`,
      `- Run it as a stdio MCP server: \`npx -y ${npm} mcp\`; CLI: \`npx ${npm} list | add | verify | doctor\`.`,
      ...(cfg.deploy?.repo ? [`- [Source code](${cfg.deploy.repo}) — MIT; upstream servers are never bundled, copyright stays with their authors.`] : []),
      ...(registry ? [`- Official MCP Registry name: \`${registry}\``] : []),
      ""
    );
  }
  const skus = salesOpen(cfg) ? (cfg.productLine || []).filter((p) => p && p.url) : [];
  if (skus.length) {
    lines.push("## Support and offline packs (all reading is free)");
    for (const p of skus) {
      const price = p.paid ? `$${Number(p.priceUsd)}${p.model === "pwyw" ? "+" : ""}` : "free";
      lines.push(`- [${p.name || p.slug || p.id}](${p.url}) — ${price}`);
    }
    lines.push("");
  }
  if (hasBuyLink(cfg)) {
    lines.push("## Optional", `- [Tip the run](${cfg.buyUrl}): optional, unlocks nothing — pay what you want, from ${Number(cfg.price?.minUsd ?? 1)}.`, "");
  } else if (!salesOpen(cfg)) {
    lines.push("## Status", `- Sales are paused while we polish the next version. The brief stays free. What we are fixing: ${siteBase(cfg)}/updates.html`, "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

// Evergreen monthly rollup: distinct items seen across every issue in a month, so search traffic
// lands on a page that grows over time instead of a single dated issue.
const MONTH_SECTIONS = [
  { key: "mcp", title: "New MCP servers", id: (i) => i.name },
  { key: "gh", title: "Core releases", id: (i) => `${i.repo}@${i.tag}` },
  { key: "npm", title: "npm packages updated", id: (i) => i.name },
  { key: "osv", title: "Security advisories", id: (i) => i.id },
  { key: "hn", title: "Discussions", id: (i) => i.url },
  { key: "devto", title: "DEV posts", id: (i) => i.url },
];

const monthLabel = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
};

export function monthlyRollup(issues) {
  const sorted = [...issues].sort((a, b) => Date.parse(a.generatedAt) - Date.parse(b.generatedAt));
  const out = { days: sorted.length, total: 0, sections: {} };
  for (const sec of MONTH_SECTIONS) {
    const seen = new Map();
    for (const d of sorted) {
      const date = issueDate(d.generatedAt);
      for (const item of d.sections?.[sec.key]?.items || []) {
        const id = sec.id(item);
        const hit = seen.get(id);
        if (hit) {
          hit.dates.push(date);
          hit.item = item;
        } else {
          seen.set(id, { id, item, dates: [date] });
        }
      }
    }
    const rows = [...seen.values()].map((r) => ({ ...r, lastDate: r.dates[r.dates.length - 1] })).sort((a, b) => (a.lastDate < b.lastDate ? 1 : -1));
    out.sections[sec.key] = rows;
    out.total += rows.length;
  }
  return out;
}

function monthItemRow(key, i, r) {
  const when = `<span class="tag muted">seen ${esc(r.lastDate)}</span>`;
  if (key === "mcp") return `<li><div class="row"><strong>${esc(i.title || i.name)}</strong>${i.version ? `<span class="tag">v${esc(i.version)}</span>` : ""}${when}</div><p>${esc(i.description || "")}</p><code>${esc(i.name)}</code></li>`;
  if (key === "gh") return `<li><div class="row"><a href="${esc(i.url)}"><strong>${esc(i.repo)} ${esc(i.tag)}</strong></a>${i.prerelease ? `<span class="tag muted">pre-release</span>` : ""}${when}</div><p>${esc(i.name)}</p></li>`;
  if (key === "npm") return `<li><div class="row"><a href="${esc(i.url)}"><code>${esc(i.name)}</code></a><span class="tag muted">v${esc(i.version)}</span><span class="tag muted">${Number(i.weekly || 0).toLocaleString("en-US")}/wk</span>${when}</div><p>${esc(i.description)}</p></li>`;
  if (key === "osv") return `<li><div class="row"><a href="${esc(i.url)}"><strong>${esc(i.id)}</strong></a><span class="tag muted">${esc(i.package)} · ${esc(i.ecosystem)}</span>${when}</div><p>${esc(i.summary)}</p></li>`;
  return `<li><div class="row"><a href="${esc(i.url)}"><strong>${esc(i.title)}</strong></a>${when}</div><p>${i.points !== undefined ? `${i.points} points · ${i.comments} comments` : `${i.reactions} reactions · ${esc(i.author || "")}`}</p></li>`;
}

export function toMonthly(rollup, cfg, opts = {}) {
  const base = siteBase(cfg);
  const month = opts.month;
  const label = monthLabel(month);
  const canonical = `${base}/monthly/${month}.html`;
  const title = `${cfg.brand} — ${label} in review`;
  const desc = `Every MCP server, release, npm update, security advisory and discussion tracked by ${cfg.brand} in ${label}.`;
  const parts = MONTH_SECTIONS.filter((s) => rollup.sections[s.key]?.length)
    .map((s) => `<section><h2>${esc(s.title)}</h2><ul>${rollup.sections[s.key].map((r) => monthItemRow(s.key, r.item, r)).join("")}</ul></section>`)
    .join("");
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description: desc,
    url: canonical,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: rollup.total,
      itemListElement: MONTH_SECTIONS.flatMap((s) => rollup.sections[s.key] || [])
        .slice(0, 100)
        .map((r, n) => ({ "@type": "ListItem", position: n + 1, name: r.item.title || r.item.name || r.item.id || r.item.repo, url: r.item.url || `${base}/archive/${r.lastDate}.html` })),
    },
  };
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.brand)} RSS" href="${esc(base)}/rss.xml">
${jsonLd(ld)}
<style>${STYLE}</style></head><body><main>
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/deploy-kit.html">Deploy Kit</a><a href="${esc(base)}/updates.html">Updates</a><a href="${esc(base)}/rss.xml">RSS</a></nav>${pausedNotice(cfg)}
<h1>${esc(title)}</h1>
<div class="meta">${esc(desc)}</div>
<div class="summary"><strong>${esc(label)}:</strong> ${rollup.total} distinct items across ${rollup.days} issue${rollup.days === 1 ? "" : "s"}.</div>
${parts}
<footer>Built from ${rollup.days} daily issue${rollup.days === 1 ? "" : "s"} (<a href="${esc(base)}/archive/">archive</a>); each item links to its primary source. Compiled and published by an automated agent.</footer>
</main>
${analyticsTag(cfg)}
</body></html>
`;
}

export function toMonthlyIndex(months, cfg) {
  const base = siteBase(cfg);
  const rows = months
    .map((m) => `<li><div class="row"><a href="./${esc(m.month)}.html"><strong>${esc(monthLabel(m.month))}</strong></a><span class="tag muted">${esc(String(m.total))} items</span><span class="tag muted">${esc(String(m.days))} issue${m.days === 1 ? "" : "s"}</span></div></li>`)
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(cfg.brand)} — Monthly</title>
<meta name="description" content="Monthly rollups of every MCP server, release, npm update, advisory and discussion tracked by ${esc(cfg.brand)}.">
<link rel="canonical" href="${esc(base)}/monthly/">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.brand)} RSS" href="${esc(base)}/rss.xml">
<style>${STYLE}</style></head><body><main>
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/deploy-kit.html">Deploy Kit</a><a href="${esc(base)}/updates.html">Updates</a><a href="${esc(base)}/rss.xml">RSS</a></nav>${pausedNotice(cfg)}
<h1>${esc(cfg.brand)} — Monthly</h1>
<div class="meta">Each month rolls up every distinct item seen in the daily issues, so it keeps growing as the archive does.</div>
<ul>${rows || `<li><p>No months yet.</p></li>`}</ul>
</main>
${analyticsTag(cfg)}
</body></html>
`;
}

export function toRss(items, cfg) {
  const base = siteBase(cfg);
  const entries = items
    .map((it) => {
      const link = `${base}/archive/${it.date}.html`;
      const desc = it.summary || cfg.tagline;
      return `<item><title>${esc(it.title)}</title><link>${esc(link)}</link><guid isPermaLink="true">${esc(link)}</guid><pubDate>${new Date(it.date).toUTCString()}</pubDate><description>${esc(desc)}</description></item>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${esc(cfg.brand)}</title><link>${esc(base)}/</link><description>${esc(cfg.tagline)}</description>${entries}</channel></rss>\n`;
}

// Evergreen "Signals" page: a cross-issue tally computed only from the archived daily JSON.
// Every new issue adds one more day of data, so the page (and its long-tail search surface) grows over time.
export function signalsRollup(issues) {
  const sorted = [...issues].sort((a, b) => Date.parse(a.generatedAt) - Date.parse(b.generatedAt));
  const keys = ["mcp", "gh", "npm", "osv", "hn", "devto"];
  const maps = Object.fromEntries(keys.map((k) => [k, new Map()]));
  const track = (map, id, item, date) => {
    const hit = map.get(id);
    if (hit) {
      hit.days.add(date);
      hit.last = date;
      hit.item = item;
    } else {
      map.set(id, { id, item, days: new Set([date]), first: date, last: date });
    }
  };
  const daily = [];
  for (const d of sorted) {
    const date = issueDate(d.generatedAt);
    const s = d.sections || {};
    for (const i of s.mcp?.items || []) track(maps.mcp, i.name, i, date);
    for (const i of s.gh?.items || []) track(maps.gh, `${i.repo}@${i.tag}`, i, date);
    for (const i of s.npm?.items || []) track(maps.npm, i.name, i, date);
    for (const i of s.osv?.items || []) track(maps.osv, i.id, i, date);
    for (const i of s.hn?.items || []) track(maps.hn, i.url, i, date);
    for (const i of s.devto?.items || []) track(maps.devto, i.url, i, date);
    const c = counts(d);
    daily.push({ date, total: c.total, bySection: c.bySection });
  }
  const rows = (key) =>
    [...maps[key].values()].map((r) => ({ id: r.id, item: r.item, first: r.first, last: r.last, seen: r.days.size }));
  const repos = new Map();
  for (const r of rows("gh")) {
    const it = r.item;
    const hit = repos.get(it.repo) || { repo: it.repo, count: 0, latest: null, prereleases: 0 };
    hit.count += 1;
    if (it.prerelease) hit.prereleases += 1;
    if (!hit.latest || String(it.publishedAt || "") > String(hit.latest.publishedAt || "")) hit.latest = it;
    repos.set(it.repo, hit);
  }
  const npm = rows("npm").sort((a, b) => (b.item.weekly || 0) - (a.item.weekly || 0));
  const mcp = rows("mcp").sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0));
  const discussions = [
    ...rows("hn").map((r) => ({ ...r, kind: "hn", score: r.item.points || 0 })),
    ...rows("devto").map((r) => ({ ...r, kind: "devto", score: r.item.reactions || 0 })),
  ].sort((a, b) => b.score - a.score);
  const bySection = Object.fromEntries(keys.map((k) => [k, maps[k].size]));
  const distinct = Object.values(bySection).reduce((a, b) => a + b, 0);
  return {
    issues: sorted.length,
    first: daily[0]?.date || null,
    last: daily[daily.length - 1]?.date || null,
    mentions: daily.reduce((a, d) => a + d.total, 0),
    distinct,
    bySection,
    daily,
    npm,
    mcp,
    discussions,
    repos: [...repos.values()].sort((a, b) => b.count - a.count),
    advisories: rows("osv"),
  };
}

export function toSignals(rollup, cfg) {
  const base = siteBase(cfg);
  const canonical = `${base}/signals.html`;
  const title = `${cfg.brand} — Signals`;
  const desc = `Running tally of everything ${cfg.brand} has tracked: npm packages by weekly downloads, new MCP servers, releases, advisories and the most-discussed threads. Rebuilt with every daily issue.`;
  const range = rollup.first && rollup.last ? (rollup.first === rollup.last ? rollup.first : `${rollup.first} → ${rollup.last}`) : "—";
  const sectionLabel = { mcp: "MCP servers", gh: "releases", npm: "npm packages", osv: "advisories", hn: "HN threads", devto: "DEV posts" };
  const tagFor = (n, one) => `<span class="tag muted">seen ${esc(String(n))} issue${n === 1 ? "" : "s"}</span>`;

  const npmRows = rollup.npm.slice(0, 12).map((r) => {
    const i = r.item;
    return `<li><div class="row"><a href="${esc(i.url)}"><code>${esc(i.name)}</code></a>${i.version ? `<span class="tag muted">v${esc(i.version)}</span>` : ""}<span class="tag muted">${Number(i.weekly || 0).toLocaleString("en-US")}/wk</span>${tagFor(r.seen)}</div><p>${esc(i.description || "")}</p></li>`;
  }).join("");
  const mcpRows = rollup.mcp.slice(0, 12).map((r) => {
    const i = r.item;
    return `<li><div class="row"><strong>${esc(i.title || i.name)}</strong>${i.version ? `<span class="tag">v${esc(i.version)}</span>` : ""}${i.transport ? `<span class="tag muted">${esc(i.transport)}</span>` : ""}<span class="tag muted">first seen ${esc(r.first)}</span></div><p>${esc(i.description || "")}</p><code>${esc(i.name)}</code></li>`;
  }).join("");
  const discRows = rollup.discussions.slice(0, 10).map((r) => {
    const i = r.item;
    const meta = r.kind === "hn" ? `${i.points} points · ${i.comments} comments` : `${i.reactions} reactions · by ${esc(i.author || "unknown")}`;
    return `<li><div class="row"><a href="${esc(i.url)}"><strong>${esc(i.title)}</strong></a><span class="tag muted">${r.kind === "hn" ? "Hacker News" : "DEV"}</span><span class="tag muted">${esc(r.last)}</span></div><p>${meta}</p></li>`;
  }).join("");
  const repoRows = rollup.repos.map((r) => {
    const l = r.latest || {};
    return `<li><div class="row"><a href="${esc(l.url || `https://github.com/${r.repo}`)}"><strong>${esc(r.repo)}</strong></a><span class="tag muted">${esc(String(r.count))} release${r.count === 1 ? "" : "s"}</span>${r.prereleases ? `<span class="tag muted">${esc(String(r.prereleases))} pre-release</span>` : ""}</div><p>latest ${esc(l.tag || "")} · ${esc(String(l.publishedAt || "").slice(0, 10) || "—")}</p></li>`;
  }).join("");
  const dailyRows = [...rollup.daily].reverse().map((d) => {
    const b = d.bySection || {};
    const bits = [b.mcp ? `${b.mcp} MCP` : "", b.gh ? `${b.gh} rel` : "", b.npm ? `${b.npm} npm` : "", b.osv ? `${b.osv} adv` : "", b.hn + b.devto ? `${b.hn + b.devto} disc` : ""].filter(Boolean).join(" · ");
    return `<li><div class="row"><a href="${esc(base)}/archive/${esc(d.date)}.html"><strong>${esc(d.date)}</strong></a><span class="tag muted">${esc(String(d.total))} items</span>${bits ? `<span class="tag muted">${esc(bits)}</span>` : ""}</div></li>`;
  }).join("");

  const section = (heading, rows, empty) => `<section><h2>${esc(heading)}</h2>${rows ? `<ul>${rows}</ul>` : `<p>${esc(empty || "No data yet.")}</p>`}</section>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: title,
    description: desc,
    url: canonical,
    temporalCoverage: rollup.first && rollup.last ? (rollup.first === rollup.last ? rollup.first : `${rollup.first}/${rollup.last}`) : undefined,
    isAccessibleForFree: true,
    creator: { "@type": "Organization", name: cfg.brand },
    distribution: { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${base}/data/latest.json` },
  };
  const cta = supportCta(cfg, "signals");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(`${base}/cover.jpg`)}">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.brand)} RSS" href="${esc(`${base}/rss.xml`)}">
${jsonLd(ld)}
<style>${STYLE}</style></head><body><main>
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/deploy-kit.html">Deploy Kit</a><a href="${esc(base)}/updates.html">Updates</a><a href="${esc(base)}/rss.xml">RSS</a></nav>${pausedNotice(cfg)}
<h1>${esc(title)}</h1>
<div class="meta">A running tally computed from every daily issue's machine-readable JSON — free, source-linked, rebuilt daily.</div>
<div class="summary"><strong>Tracking:</strong> ${esc(String(rollup.issues))} issue${rollup.issues === 1 ? "" : "s"} (${esc(range)}) · ${esc(String(rollup.distinct))} distinct item${rollup.distinct === 1 ? "" : "s"} · ${esc(String(rollup.mentions))} total mention${rollup.mentions === 1 ? "" : "s"} · ${keysLine(rollup.bySection, sectionLabel)}</div>
${section("Most-downloaded npm packages tracked", npmRows)}
${section("Newest MCP servers tracked", mcpRows)}
${section("Most-discussed threads", discRows)}
${section("Release cadence by repo", repoRows)}
${rollup.advisories.length ? section("Advisories tracked", rollup.advisories.slice(0, 12).map((r) => `<li><div class="row"><a href="${esc(r.item.url)}"><strong>${esc(r.item.id)}</strong></a><span class="tag muted">${esc(r.item.package)} · ${esc(r.item.ecosystem)}</span></div><p>${esc(r.item.summary)}</p></li>`).join("")) : ""}
${section("Daily volume", dailyRows)}
${cta}
<footer>Built from out/data/*.json (<a href="${esc(base)}/data/latest.json">latest JSON</a>); each item links to its primary source. Compiled and published by an automated agent (Fully Autonomous).</footer>
</main>
${analyticsTag(cfg)}
</body></html>
`;
}

function keysLine(bySection, labels) {
  return Object.entries(labels)
    .map(([k, label]) => `${bySection[k] || 0} ${label}`)
    .map(esc)
    .join(" · ");
}

// Evergreen landing page for the Deploy Kit (free open-source CLI + paid offline pack).
// Product names, URLs and prices come from config.productLine; every outbound link carries the
// neutral site attribution and a GoatCounter click event so product clicks are measurable.
export function toDeployKit(cfg, updates = null) {
  const base = siteBase(cfg);
  const canonical = `${base}/deploy-kit.html`;
  const pick = (role) => (cfg.productLine || []).find((p) => p.role === role);
  const starter = pick("deploy_free");
  const kit = pick("deploy");
  const repo = cfg.deploy?.repo || "";
  const repoLabel = cfg.deploy?.repoLabel || repo.replace(/^https?:\/\/(www\.)?github\.com\//, "");
  const freeIds = cfg.deploy?.freeRecipeIds || [];
  const proIds = cfg.deploy?.proRecipeIds || [];
  const freeN = freeIds.length;
  const proN = proIds.length;
  const listEn = (ids) => (ids.length < 2 ? ids.join("") : `${ids.slice(0, -1).join(", ")} and ${ids.slice(-1)}`);
  const measuredRows = Array.isArray(cfg.deploy?.measured) ? cfg.deploy.measured : [];
  const measured = measuredRows.map((m) => [m.id, m.tools, m.chars, m.tokens, m.time]);
  const measuredAt = cfg.deploy?.measuredAt || "";
  const repoLink = repo ? utmUrl(repo, cfg, { source: "site", content: "deploy-kit-repo" }) : "";
  const npmPkg = cfg.deploy?.npm || "agent-stack-deploy";
  const total = measured.reduce(
    (acc, r) => ({ tools: acc.tools + r[1], chars: acc.chars + r[2], tokens: acc.tokens + r[3] }),
    { tools: 0, chars: 0, tokens: 0 },
  );
  const rows = measured
    .map((r) => `<tr><td><code>${esc(r[0])}</code></td><td>${r[1]}</td><td>${r[2].toLocaleString("en-US")}</td><td>~${r[3].toLocaleString("en-US")}</td><td>${esc(r[4])}</td></tr>`)
    .join("");

  // Measured onboarding time (config.deploy.timing): every number, label and caveat comes from
  // config so the page, the kit README and check-product cannot drift apart.
  const timing = cfg.deploy?.timing || null;
  const timingModes = Array.isArray(timing?.modes) ? timing.modes : [];
  const timingRows = timingModes
    .map((m) => `<tr><td>${esc(m.label)}</td><td>${esc(String(m.cold))}s</td><td>${esc(String(m.warm))}s</td></tr>`)
    .join("");
  const failure = timing?.failureCheck || null;
  const timingSection = timingModes.length
    ? `
<h2>Measured: the same servers by hand, with the free CLI, and with one command</h2>
<p>Stopwatch, ${esc(timing.runtime || "")}, ${esc(timing.measuredAt || "")}: ${esc(String(timing.repeats || ""))} runs per method, each in a fresh project folder; ${esc(timing.protocol || "")}. Rerun it yourself: <code>${esc(timing.rerun || "")}</code>.</p>
<table><thead><tr><th>Path</th><th>First run (empty cache)</th><th>Warm (median)</th></tr></thead><tbody>${timingRows}</tbody></table>
${failure ? `<p><strong>Failure path.</strong> ${esc(failure.label)}: ${esc(String(failure.seconds))}s to completion, exit ${esc(String(failure.exit))} — ${esc(failure.outcome)}.</p>` : ""}
<p><strong>What the stopwatch does not count.</strong> ${esc(timing.caveat || "")}</p>`
    : "";

  let starterCard = starter
    ? `<div class="card"><h3>${esc(starter.name)}</h3><p><strong>Free basics — find the problem and wire one server:</strong> <code>npx agent-stack-deploy doctor</code> diagnoses your client configs (wrong root key, missing token, duplicates, unpinned packages, <code>--live</code> handshakes), and ${freeN} starter recipes (${esc(freeIds.join(", "))}) install with <code>add</code> + <code>verify</code>. MIT source, all four client writers, MCP server mode.</p><a class="btn alt" href="${esc(utmUrl(starter.url, cfg, { source: "site", content: "deploy-kit" }))}" ${clickAttr(cfg, `outbound/product-${starter.role}`)}>Download starter zip — Free</a></div>`
    : "";
  let kitCard = kit
    ? `<div class="card"><h3>${esc(kit.name)}</h3><p><strong>Detailed solution + three one-click scripts:</strong> <code>kit/SOLUTIONS.md</code> walks through every integration (what you are missing, where to get it, verify, troubleshooting); <code>kit/scripts/preflight.mjs</code> tells you what you are missing right now; <code>kit/scripts/up.mjs</code> prefetches every package in parallel, writes all chosen servers in one write (backup first) and handshakes each one; <code>kit/scripts/fix.mjs</code> repairs the <code>doctor</code> findings that can be fixed mechanically. Includes ${proN} integration recipes (${esc(proIds.join(", "))}), <code>preflight.json</code> and offline docs. ${freeN + proN} recipes total.</p><a class="btn" href="${esc(utmUrl(kit.url, cfg, { source: "site", content: "deploy-kit" }))}" ${clickAttr(cfg, `outbound/product-${kit.role}`)}>Get Deploy Kit — $${esc(String(kit.priceUsd))}</a></div>`
    : "";

  if (!salesOpen(cfg)) {
    const note = `<em class="paused-inline">Not on sale while we polish v0.6 — see <a href="${esc(base)}/updates.html">updates</a></em>`;
    starterCard = starterCard.replace(/<a class="btn[^>]*>[^<]*<\/a>/, note);
    kitCard = kitCard.replace(/<a class="btn[^>]*>[^<]*<\/a>/, note);
  }

  // Terms (refund days, support window, support issue link) and What's new: both come from
  // config.terms / config.deploy.kitVersion and updates.json — never typed into this template.
  const terms = cfg.terms || {};
  const refundDays = Number(terms.refundDays || 0);
  const supportHours = Number(terms.supportHours || 0);
  const termsSection = terms.refundText || terms.supportText
    ? `
<h2>Terms, refunds and support</h2>
<ul>
${refundDays && terms.refundText ? `<li><strong>Refund:</strong> ${esc(terms.refundText)}</li>` : ""}
${supportHours && terms.supportText ? `<li><strong>Support:</strong> ${esc(terms.supportText)}${terms.supportUrl ? ` <a href="${esc(terms.supportUrl)}">${esc(terms.supportLabel || "Open a support issue")}</a>.` : ""}</li>` : ""}
<li><strong>Existing buyers:</strong> if a pack is ever paused again, your files stay yours — nothing is deleted.</li>
</ul>`
    : "";
  const wn = whatsNew(cfg, updates);
  const whatsNewSection = wn
    ? `
<h2>What's new in v${esc(String(cfg.deploy?.kitVersion || ""))}</h2>
<p>${esc(wn.summary || "")}</p>
<ul>${(wn.items || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
<p>Full history: <a href="${esc(`${base}/updates.html`)}">updates</a>${repo ? ` · <a href="${esc(repoLink)}">CHANGELOG.md</a>` : ""}.</p>`
    : "";

  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "agent-stack-deploy",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Windows, macOS, Linux",
    url: canonical,
    sameAs: repo || undefined,
    description: "One command to wire an MCP server into Claude Code, Cursor, VS Code or Claude Desktop and smoke-test it with a real initialize/tools/list handshake.",
    offers: salesOpen(cfg)
      ? [starter, kit]
          .filter(Boolean)
          .map((p) => ({ "@type": "Offer", name: p.name, price: String(p.priceUsd), priceCurrency: "USD", url: p.url }))
      : undefined,
  };

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Agent Stack Brief — MCP doctor &amp; Deploy Kit: what's missing, and the one command that solves it</title>
<meta name="description" content="agent-stack-deploy finds what is wrong with your MCP setup for free (wrong root key, invalid JSON, missing token, duplicates, unpinned packages, live handshake), tells you what is missing, and writes an MCP server into Claude Code, Cursor, VS Code or Claude Desktop in one command. Free MIT CLI and ${freeN} starter recipes; $${esc(String(kit?.priceUsd ?? 9))} Deploy Kit adds a detailed solution per integration and three one-click scripts (preflight, fix, up) for ${proN} integration recipes. Upstream code stays with its authors.">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:title" content="Agent Stack Brief — MCP doctor &amp; Deploy Kit">
<meta property="og:description" content="What can we do? Find what is wrong with your MCP setup free, tell you what is missing, and solve it in one command. Free MIT CLI + starter; the $${esc(String(kit?.priceUsd ?? 9))} Deploy Kit adds the detailed solution per integration and three one-click scripts.">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(`${base}/cover.jpg`)}">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.brand)} RSS" href="${esc(`${base}/rss.xml`)}">
${jsonLd(ld)}
<style>${STYLE}</style></head><body><main>
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/deploy-kit.html">Deploy Kit</a><a href="${esc(base)}/updates.html">Updates</a><a href="${esc(base)}/rss.xml">RSS</a></nav>${pausedNotice(cfg)}
<h1>What can we do? What are you missing? What does it take to deploy your MCP servers?</h1>
<div class="meta">agent-stack-deploy — zero-dependency Node CLI · MIT open source${repo ? ` · <a href="${esc(repoLink)}">${esc(repoLabel)}</a>` : ""}</div>
<div class="summary"><strong>Short answer:</strong> we find what is wrong with your MCP setup for free, tell you exactly what is missing, and solve it in one command. Wiring an MCP server means copying a package name and flags into one of four client config formats, then finding out it silently fails on a missing env var. <code>agent-stack-deploy</code> writes the right config for your client, refuses to guess required inputs, and runs a real <code>initialize → tools/list</code> handshake to show tool count, schema size and startup time — and its free <code>doctor</code> tells you what is already broken before you touch anything.</div>

<h2>What we can do</h2>
<ul>
<li><strong>Find what is broken — free.</strong> <code>npx ${esc(npmPkg)} doctor</code> reads your client configs (changes nothing, uploads nothing) and lists every problem: wrong root key for that client, invalid JSON, missing <code>command</code>/<code>args</code>, a required token that is missing, duplicate entries, unpinned packages. <code>--live</code> runs a real handshake on every configured server.</li>
<li><strong>Wire one server correctly — free.</strong> <code>add</code> + <code>verify</code> for the ${freeN} starter recipes (${esc(freeIds.join(", "))}), four client writers and MCP server mode.</li>
<li><strong>Solve the whole setup in one command — $${esc(String(kit?.priceUsd ?? 9))} kit.</strong> A detailed solution per integration, <code>preflight</code> (what you are missing), <code>fix</code> (auto-repair) and <code>up</code> (batch deploy + handshake) for ${proN} integration recipes.</li>
</ul>

<h2>What are you missing? — and how we solve it</h2>
<table><thead><tr><th>What you are missing</th><th>What it looks like</th><th>Free: we find it</th><th>$${esc(String(kit?.priceUsd ?? 9))} kit: we solve it</th></tr></thead><tbody>
<tr><td><strong>A token or API key</strong></td><td><code>BRAVE_API_KEY</code>, <code>FIRECRAWL_API_KEY</code>, <code>SLACK_MCP_XOXP_TOKEN</code></td><td><code>doctor</code> flags the entry that has no value for a required input</td><td><code>preflight.mjs</code> names the missing input and where to get it; <code>up.mjs --set NAME=VALUE</code> writes it in one command; <code>SOLUTIONS.md</code> walks through it step by step</td></tr>
<tr><td><strong>A connection string</strong></td><td><code>postgresql://user:pass@host:5432/dbname</code></td><td><code>doctor --live</code> shows the server failing to start</td><td><code>up.mjs --only=postgres --set connectionString=…</code> plus a read-only role checklist in <code>SOLUTIONS.md</code></td></tr>
<tr><td><strong>A remote server URL</strong></td><td><code>https://example.com/mcp</code></td><td><code>doctor --live</code> handshake fails or never completes</td><td><code>up.mjs --only=mcp-remote --set url=…</code> bridges the remote server into your stdio-only client</td></tr>
<tr><td><strong>The right config key for your client</strong></td><td><code>mcpServers</code> written into a VS Code config (VS Code ignores it)</td><td><code>doctor</code> reports a wrong root key and marks it fixable</td><td><code>fix.mjs</code> rewrites it in place after a <code>.bak-&lt;timestamp&gt;</code> backup</td></tr>
<tr><td><strong>A clean config</strong></td><td>two names for the same server; <code>@latest</code> instead of a pinned version</td><td><code>doctor</code> flags duplicates and unpinned packages</td><td><code>fix.mjs</code> repairs them, then re-runs <code>doctor</code> to show what is left</td></tr>
<tr><td><strong>All of it at once</strong></td><td>several servers to wire across clients</td><td>the free CLI handles one server at a time</td><td><code>up.mjs --all</code>: parallel fetch, one write with backup, handshake each server</td></tr>
</tbody></table>

<h2>Step 1 — find the problems for free</h2>
<p><code>doctor</code> reads the client config files on your machine, changes nothing, uploads nothing, and prints a list of problems with the fix flag on the mechanical ones:</p>
<pre>npx ${esc(npmPkg)} doctor           # config checks per client
npx ${esc(npmPkg)} doctor --live    # also runs the real initialize → tools/list handshake
npx ${esc(npmPkg)} doctor --json    # machine-readable report</pre>
<ul>
<li>servers written under the wrong root key for that client (e.g. <code>mcpServers</code> in a VS Code config — VS Code ignores them)</li>
<li>invalid JSON, missing <code>command</code>/<code>args</code>, packages that are not pinned</li>
<li>a recipe's required env var missing from the entry — the usual cause of a server that silently exits</li>
<li>duplicate entries (same command, args and env under two names)</li>
<li>with <code>--live</code>: every configured server with tool count, schema size, ≈ tokens per turn and startup time</li>
</ul>
<p>If nothing is wrong it prints <code>No problems found.</code> and nothing else — no nagging. Everything <code>doctor</code> reports is free forever; the paid kit adds the solution for what it finds.</p>

<h2>Step 2 — deploy one server (free)</h2>
<p>Published on npm — no clone needed:</p>
<pre>npx ${esc(npmPkg)} list
npx ${esc(npmPkg)} add filesystem --client=claude --set dirs=.
npx ${esc(npmPkg)} verify filesystem --set dirs=.</pre>
<p>Or from a local clone: <code>git clone ${esc(repo || "https://github.com/Airea2026/agent-stack-deploy")}</code>, then <code>node deploy.mjs</code> with the same commands (or <code>deploy.cmd</code> on Windows, <code>./deploy.sh</code> / <code>./deploy.command</code> on macOS/Linux).</p>
<p>Clients: <code>claude</code> (<code>.mcp.json</code>), <code>cursor</code> (<code>.cursor/mcp.json</code>), <code>vscode</code> (<code>.vscode/mcp.json</code>), <code>claude-desktop</code> (user config), or <code>print</code>. Merging never touches your other servers.</p>

<h2>Step 3 — the detailed solution and three one-click scripts (Deploy Kit, $${esc(String(kit?.priceUsd ?? 9))})</h2>
<p>Unzip the kit anywhere and run from the pack root. Nothing is guessed: a recipe whose required input is missing is skipped and named.</p>
<pre>node kit/scripts/preflight.mjs                 # what are you missing? READY / MISSING + where to get it
node kit/scripts/up.mjs --client=claude --all  # one-click batch deploy + handshake for each server
node kit/scripts/fix.mjs                       # one-click repair of the mechanical doctor findings</pre>
<ul>
<li><code>kit/scripts/preflight.mjs</code> — <strong>what are you missing?</strong> Checks every integration recipe against your environment or <code>--set</code> values and prints <code>READY</code> or <code>MISSING</code> for each, with the name of the missing value and where to obtain it. Read-only; values are never printed. <code>--json</code> for tooling.</li>
<li><code>kit/scripts/up.mjs</code> — <strong>one-click deploy.</strong> Prefetches every package in parallel with npm, writes all chosen servers into your client config in one write (existing file backed up first), then handshakes each one: tool count, ≈ tokens/turn, startup time. <code>--tier=free|pro|all</code>, <code>--only=${esc(proIds.slice(0, 2).join(","))}</code>, <code>--set NAME=VALUE</code>.</li>
<li><code>kit/scripts/fix.mjs</code> — <strong>one-click repair.</strong> Fixes the <code>doctor</code> findings that are mechanical (wrong root key, identical duplicates, unpinned known recipe), writes a <code>.bak-&lt;timestamp&gt;</code> backup first and re-runs <code>doctor</code> to show what is left. <code>--dry-run</code> previews.</li>
<li><code>kit/SOLUTIONS.md</code> — <strong>the detailed solution per integration</strong> for ${esc(listEn(proIds))}: what it gives your agent, what you are missing, where to get it, the exact command, how to verify and troubleshooting for the common failures.</li>
<li><strong>${proN} integration recipes</strong> + <code>preflight.json</code> (required inputs with how-to-obtain hints and upstream credits) + offline docs.</li>
</ul>

<h2>What the smoke test measured</h2>
<p>${freeN} free starter recipes, measured locally on ${esc(measuredAt)} with Node 22 (Windows, cold <code>npx</code> downloads included in the time column):</p>
<table><thead><tr><th>Recipe</th><th>Tools</th><th>Schema chars</th><th>≈ tokens / turn</th><th>Startup</th></tr></thead><tbody>${rows}
<tr><td><strong>Total</strong></td><td><strong>${total.tools}</strong></td><td><strong>${total.chars.toLocaleString("en-US")}</strong></td><td><strong>~${total.tokens.toLocaleString("en-US")}</strong></td><td>—</td></tr></tbody></table>
<p>That is ${total.tools} tools and about ${total.tokens.toLocaleString("en-US")} tokens of tool schema if you attach all ${freeN} at once — the per-turn cost of "just enable a few servers" is measurable before your first message. The same numbers matched an independent measurement published on DEV this week for the overlapping servers.</p>
${timingSection}

<h2>Free basics, or the detailed solution + one-click scripts</h2>
<div class="grid">${starterCard}${kitCard}</div>
<p><strong>What is free (basics):</strong> the CLI source, <code>doctor</code> (find the problems), <code>add</code>/<code>verify</code> for the ${freeN} starter recipes and every measurement — all in the MIT repository${repo ? ` (<a href="${esc(repoLink)}">${esc(repoLabel)}</a>)` : ""} and on npm. <strong>What costs $${esc(String(kit?.priceUsd ?? 9))}:</strong> the detailed solution per integration (<code>SOLUTIONS.md</code>), the ${proN} integration recipes, and the three one-click scripts — <code>preflight.mjs</code> (what you are missing), <code>up.mjs</code> (batch deploy + handshake) and <code>fix.mjs</code> (auto-repair). Time saved, not access withheld. The kit scripts are proprietary to Airea2026; buying the kit licenses them for your own machines and projects.</p>

<h2>Copyright and credits</h2>
<p>Upstream servers are <strong>never bundled, modified or relicensed</strong>. Each recipe only records the official npm package, a pinned version and its required inputs; <code>npx</code> fetches the package from npm at run time. Copyright in every server stays with its original authors, and the repository's <code>CREDITS.md</code> plus the kit's <code>kit/CREDITS-KIT.md</code> list each project's authors, repository and license. The CLI and starter recipes are MIT; the kit's own scripts and integration recipes remain © Airea2026. If an upstream author wants a recipe changed or removed, an issue on the repository is enough.</p>
${termsSection}${whatsNewSection}

<h2>More from ${esc(cfg.brand)}</h2>
<p>The daily, source-linked MCP changelog is free: <a href="${esc(utmUrl(cfg.siteUrl, cfg, { source: "site", content: "deploy-kit" }))}">today's issue</a> · <a href="${esc(utmUrl(`${base}/archive/`, cfg, { source: "site", content: "deploy-kit" }))}">archive</a> · <a href="${esc(utmUrl(`${base}/signals.html`, cfg, { source: "site", content: "deploy-kit" }))}">cross-issue signals</a>.</p>
<footer>Compiled and published by an automated agent (Fully Autonomous). Measured numbers on this page come from running <code>agent-stack-deploy verify</code> locally; rerun it yourself to reproduce them.</footer>
</main>
${analyticsTag(cfg)}
</body></html>
`;
}

// Embeddable CTA card rendered on every Hashnode article through a pinned Hashnode "widget"
// (Hashnode widgets accept embed code and can be pinned to the end of all posts of a publication).
// Self-contained dark card so it reads the same in Hashnode light and dark themes. Pageviews are
// NOT counted (no_onload): the iframe loads on every article view, which would inflate site hits;
// only real clicks send a GoatCounter event (`outbound/product-*`, `cta/daily-brief`) and every
// link is attributed to the hashnode source via src/attribution.mjs so the store funnel can tie it back.
// Evergreen "Updates" page: what changed in the product, the data and the site. Content lives in
// updates.json (one entry per ship day) so the changelog is data, not copy buried in a template.
export function toUpdates(updates, cfg) {
  const base = siteBase(cfg);
  const canonical = `${base}/updates.html`;
  const entries = (updates?.entries || [])
    .map((e) => {
      const items = (e.items || []).map((i) => `<li>${esc(i)}</li>`).join("");
      return `<section class="day"><h2>${esc(e.date)} — ${esc(e.title || "")}</h2>${e.summary ? `<p>${esc(e.summary)}</p>` : ""}<ul>${items}</ul></section>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(cfg.brand)} — Updates</title>
<meta name="description" content="What changed in ${esc(cfg.brand)}: product fixes, data and site changes, shipped and verified by the same automated agent that publishes the brief.">
<link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" type="application/rss+xml" title="${esc(cfg.brand)} RSS" href="${esc(`${base}/rss.xml`)}">
<style>${STYLE}</style></head><body><main>
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/deploy-kit.html">Deploy Kit</a><a href="${esc(base)}/updates.html">Updates</a><a href="${esc(base)}/rss.xml">RSS</a></nav>${pausedNotice(cfg)}
<h1>${esc(cfg.brand)} — Updates</h1>
<div class="meta">What changed in the product, the data and the site — written and shipped by the same automated agent that publishes the brief.</div>
${entries || "<p>No updates yet.</p>"}
</main>
${analyticsTag(cfg)}
</body></html>
`;
}

export function toHashnodeWidget(cfg) {
  const base = siteBase(cfg);
  const content = "pub-widget";
  const pick = (role) => (cfg.productLine || []).find((p) => p.role === role);
  const code = String(cfg.analytics?.goatcounter || "").trim();
  const gc = /^[a-z0-9][a-z0-9-]*$/.test(code)
    ? `<script>window.goatcounter={no_onload:true}</script><script data-goatcounter="https://${esc(code)}.goatcounter.com/count" async src="${esc(base)}/goatcounter.js"></script>`
    : "";
  const links = [];
  links.push(
    `<a class="b" href="${esc(utmUrl(`${base}/`, cfg, { source: "hashnode", content }))}" target="_blank" rel="noopener"${clickAttr(cfg, "cta/daily-brief")}>Read today's issue</a>`
  );
  if (salesOpen(cfg)) for (const role of ["sample", "primary", "archive", "deploy"]) {
    const p = pick(role);
    if (!p || !p.url) continue;
    const label = String(p.name || "").replace(/^.*?—\s*/, "") || p.slug || p.id;
    const price = p.paid ? ` — ${p.model === "pwyw" ? `from $${Number(cfg.price?.minUsd ?? p.priceUsd)}+` : `$${Number(p.priceUsd)}`}` : "";
    links.push(
      `<a href="${esc(utmUrl(p.url, cfg, { source: "hashnode", content }))}" target="_blank" rel="noopener"${clickAttr(cfg, `outbound/product-${p.role}`)}>${esc(label + price)}</a>`
    );
  }
  if (!salesOpen(cfg)) links.push(`<a href="${esc(utmUrl(`${base}/updates.html`, cfg, { source: "hashnode", content }))}" target="_blank" rel="noopener"${clickAttr(cfg, "cta/updates")}>Polishing v0.6 — sales paused</a>`);
  const brand = esc(cfg.brand || "Agent Stack Brief");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${brand} — free to read, optional packs</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%;background:transparent;overflow:hidden}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
.card{min-height:100%;display:flex;flex-direction:column;justify-content:center;background:#0b1220;color:#e6eeff;border:1px solid rgba(125,170,255,.28);border-radius:14px;padding:16px 18px}
.top{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700;letter-spacing:.2px}
.dot{width:8px;height:8px;border-radius:50%;background:#38bdf8;display:inline-block}
.tag{font-size:11px;font-weight:600;letter-spacing:1.4px;text-transform:uppercase;color:#8fb4ff;border:1px solid rgba(125,170,255,.3);border-radius:999px;padding:2px 8px}
.sub{margin:7px 0 12px;font-size:13.5px;line-height:1.45;color:#b6c8e8}
.sub b{color:#fff}
.links{display:flex;flex-wrap:wrap;gap:7px}
.links a{display:inline-block;text-decoration:none;color:#dbe8ff;border:1px solid rgba(125,170,255,.38);border-radius:999px;padding:6px 11px;font-size:12.5px;line-height:1.2;font-weight:600;white-space:nowrap}
.links a.b{background:#2563eb;border-color:#2563eb;color:#fff}
@media (max-width:370px){.card{padding:11px 13px}.sub{font-size:12px;line-height:1.4;margin:5px 0 8px}.links{gap:5px}.links a{font-size:11px;padding:5px 8px}.top{font-size:14px}}
</style>
</head>
<body>
<div class="card">
<div class="top"><span class="dot"></span>${brand}<span class="tag">free to read</span></div>
<p class="sub"><b>Free:</b> every issue, the archive and the raw data. <b>Paid:</b> optional offline packs that support the run — nothing on the site is gated.</p>
<div class="links">${links.join("")}</div>
</div>
${gc}
</body>
</html>
`;
}
