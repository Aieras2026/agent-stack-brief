import { utmUrl } from "./attribution.mjs";

export const esc = (s = "") =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const issueDate = (isoOrMs) => new Date(isoOrMs).toISOString().slice(0, 10);

export const hasBuyLink = (cfg) => Boolean(cfg.buyUrl) && !/YOUR-|REPLACE_ME/.test(cfg.buyUrl);

// Privacy-friendly, cookie-less page counting (GoatCounter). Driven by config.analytics.goatcounter;
// the script itself is vendored at assets/goatcounter.js and served first-party, because the upstream
// gc.zgo.at CDN is unreachable from some networks while the count endpoint remains reachable.
// an invalid or missing code emits nothing, so no broken or third-party-unexpected script ships.
export const analyticsTag = (cfg) => {
  const code = String(cfg.analytics?.goatcounter || "").trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(code)) return "";
  return `<script data-goatcounter="https://${code}.goatcounter.com/count" async src="${esc(siteBase(cfg))}/goatcounter.js"></script>`;
};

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
    footer.push(`_Found this useful? Support it — pay what you want, from $${cfg.price.minUsd}: ${cfg.buyUrl}_`);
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
.cov{margin:14px 0 0;background:var(--warn-bg);border:1px solid var(--warn-line);color:var(--warn-fg);border-radius:10px;padding:10px 14px;font-size:13.5px}
.cov strong{font-weight:600}
.cta a.btn{display:inline-block;margin-top:10px;background:var(--accent);color:#fff;padding:9px 14px;border-radius:8px;font-weight:600}
footer{margin-top:28px;color:var(--muted);font-size:12.5px}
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

  const cta = hasBuyLink(cfg)
    ? `<div class="cta"><strong>Found this useful?</strong><p>This brief is free and compiled by an automated agent. Support it with any amount from $${esc(cfg.price.minUsd)} — pay what you want.</p><a class="btn" href="${esc(utmUrl(cfg.buyUrl, cfg, { source: "site", content: opts.utmContent || "issue" }))}">Support — from $${esc(cfg.price.minUsd)}</a></div>`
    : "";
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
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/rss.xml">RSS</a></nav>
<h1>${esc(cfg.brand)} — ${esc(date)}</h1>
<div class="meta">${esc(cfg.tagline)}</div>
<div class="summary"><strong>${esc(opts.summaryLabel || "Today")}:</strong> ${esc(summary)}</div>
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
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/rss.xml">RSS</a></nav>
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
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/rss.xml">RSS</a></nav>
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
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/rss.xml">RSS</a></nav>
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
  const cta = hasBuyLink(cfg)
    ? `<div class="cta"><strong>Found this useful?</strong><p>This brief is free and compiled by an automated agent. Support it with any amount from $${esc(cfg.price.minUsd)} — pay what you want.</p><a class="btn" href="${esc(utmUrl(cfg.buyUrl, cfg, { source: "site", content: "signals" }))}">Support — from $${esc(cfg.price.minUsd)}</a></div>`
    : "";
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
<nav class="nav"><a href="${esc(base)}/">Today</a><a href="${esc(base)}/archive/">Archive</a><a href="${esc(base)}/monthly/">Monthly</a><a href="${esc(base)}/signals.html">Signals</a><a href="${esc(base)}/rss.xml">RSS</a></nav>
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
