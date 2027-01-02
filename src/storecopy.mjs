import { esc, whatsNew } from "./render.mjs";
import { utmUrl } from "./attribution.mjs";

// Store copy generator — the single source for the Pocketsflow product text of all five SKUs.
// Every number in these pages (prices, recipe counts and ids, refund days, support hours, the
// measured stopwatch, the version and What's new) comes from config.json and updates.json.
// `node scripts/check-product.mjs --live` fails if the live store text drifts from what this
// module produces for the current version, so copy cannot be edited in the dashboard by hand.

const pick = (cfg, role) => (cfg.productLine || []).find((p) => p.role === role) || null;

function siteLink(cfg, path, content) {
  const base = String(cfg.siteUrl || "").replace(/\/+$/, "");
  return utmUrl(`${base}/${path}`, cfg, { source: "store", content });
}

function termsHtml(cfg, { refund, licence = false }) {
  const t = cfg.terms || {};
  const items = [];
  if (refund) items.push(`<li><strong>Refund:</strong> ${esc(t.refundText || "")}</li>`);
  items.push(`<li><strong>Support:</strong> ${esc(t.supportText || "")} <a href="${esc(t.supportUrl || "")}">${esc(t.supportLabel || "Open a support issue")}</a>.</li>`);
  if (licence) items.push(`<li><strong>Licence:</strong> the CLI and starter recipes are MIT; the kit scripts and integration recipes are © Airea2026, licensed to you for your own machines and projects. Upstream servers stay with their authors — nothing upstream is bundled, modified or relicensed.</li>`);
  return `<h3>Terms</h3><ul>${items.join("")}</ul>`;
}

function whatsNewHtml(cfg, updates) {
  const e = whatsNew(cfg, updates);
  if (!e) return "";
  const items = (e.items || []).map((i) => `<li>${esc(i)}</li>`).join("");
  return `<h3>What's new in v${esc(String(cfg.deploy?.kitVersion || ""))}</h3><p>${esc(e.summary || "")}</p><ul>${items}</ul><p><a href="${esc(siteLink(cfg, "updates.html", "store-whats-new"))}">Every change, with commands to rerun it</a>.</p>`;
}

export function storeCopy(cfg, updates) {
  const primary = pick(cfg, "primary");
  const sample = pick(cfg, "sample");
  const archive = pick(cfg, "archive");
  const starter = pick(cfg, "deploy_free");
  const kit = pick(cfg, "deploy");
  if (!primary || !sample || !archive || !starter || !kit) throw new Error("storeCopy: productLine is missing a role");
  const freeIds = cfg.deploy?.freeRecipeIds || [];
  const proIds = cfg.deploy?.proRecipeIds || [];
  const freeN = freeIds.length;
  const proN = proIds.length;
  const minUsd = Number(cfg.price?.minUsd ?? primary.priceUsd);
  const suggested = Number(cfg.price?.suggestedUsd ?? minUsd);
  const v = esc(String(cfg.deploy?.kitVersion || ""));
  const timing = cfg.deploy?.timing || {};
  const mode = (key) => (timing.modes || []).find((m) => m.key === key);
  const ms = mode("manual-starter");
  const cs = mode("cli-starter");
  const ks = mode("kit-starter");
  const mp = mode("manual-pro");
  const kp = mode("kit-pro");
  const fail = timing.failureCheck || {};
  const repo = cfg.deploy?.repo || "";
  const repoLabel = cfg.deploy?.repoLabel || repo.replace(/^https?:\/\/(www\.)?github\.com\//, "");
  const freeUrl = siteLink(cfg, "", "store-free");
  const dkUrl = siteLink(cfg, "deploy-kit.html", "store-deploy-kit");
  const siteHome = String(cfg.siteUrl || "").replace(/\/+$/, "");
  const terms = cfg.terms || {};
  if (!terms.refundDays || !terms.supportHours || !terms.supportUrl) throw new Error('storeCopy: config.terms is incomplete (refundDays, supportHours, supportUrl)');
  const refund = Boolean(terms.refundDays);
  const kitName = esc(kit.name);
  const freeHook = `The free tier is complete on its own: <code>npx ${esc(cfg.deploy?.npm || "agent-stack-deploy")} doctor</code> — MIT, on npm — finds what is wrong with your MCP setup, and <code>add</code> + <code>verify</code> wire the ${freeN} starter recipes.`;

  // ------------------------------------------------------------------ Support & Kit (tip)
  const primaryCopy = {
    subtitle: `A tip, not a purchase: every issue, archive page and the free CLI stay free without it. Support the automated run from $${minUsd}; a tip adds the archive snapshot and the generator pack.`,
    description: [
      `<p><strong>This is a tip, not a purchase.</strong> Every issue, every archived page, the RSS feed, the JSON and the free <code>agent-stack-deploy</code> CLI stay free whether you pay or not — nothing on the site is locked. If the brief is not useful to you, do not pay for it.</p>`,
      `<p><strong>Agent Stack Brief</strong> is a daily, source-linked changelog of the tools developers use to build and run AI agents. Every day it collects public primary sources — the official MCP Registry, GitHub releases, the npm registry, OSV, Hacker News and DEV — and publishes one short issue, compiled and published by an automated agent.</p>`,
      `<p><strong>If it saves you time</strong>, you can support the run with any amount from $${minUsd} (suggested $${suggested}) — pay what you want. Pocketsflow attaches a convenience bundle to every tip:</p>`,
      `<ol><li>A snapshot of the full issue archive and its data (<code>history.json</code>) in one download.</li><li>A ready-to-run zip of the generator: the same MIT-licensed code as the public repository (scripts, tests, config and GitHub Actions workflows), pre-assembled so you can run your own private or public brief.</li><li>The automated pipeline keeps running.</li></ol>`,
      `<p>Items link to their primary sources; nothing is hand-written, sponsored or fabricated. The code is public under MIT — a tip buys no exclusive access and unlocks nothing. Free to read: <a href="${esc(freeUrl)}">${esc(siteHome.replace(/^https?:\/\//, ""))}</a>.</p>`,
      termsHtml(cfg, { refund }),
      whatsNewHtml(cfg, updates),
    ].join(""),
    checkoutText: `<p>Pay what you want — minimum $${minUsd}, suggested $${suggested}. This is a tip for the free daily brief; nothing on the site is gated by it. A tip adds the archive snapshot and the generator pack, and comes with the ${esc(String(terms.refundDays))}-day refund.</p>`,
    thankYouText: `<p>Thank you for supporting the run. Your download is on this page and in your receipt email. The daily brief and every archived issue stay free at <a href="${esc(freeUrl)}">${esc(siteHome.replace(/^https?:\/\//, ""))}</a>.</p>`,
  };

  // ------------------------------------------------------------------ Free Sample
  const sampleCopy = {
    subtitle: `Read one full issue and see the sources behind every line — free, no card required.`,
    description: [
      `<p><strong>Agent Stack Brief</strong> is a daily, source-linked changelog of the tools developers use to build and run AI agents.</p>`,
      `<p>This free sample gives you one full issue as readable Markdown plus the same issue as JSON, so you can judge the signal before paying anything.</p>`,
      `<p><strong>What you get</strong></p><ul><li><code>sample/latest-issue.md</code> — the latest full issue, source-linked</li><li><code>sample/latest-issue.json</code> — the same issue as machine-readable JSON</li><li><code>README.md</code> — where to follow the daily issue, archive, RSS and JSON for free</li></ul>`,
      `<h3>What is free, what is optional</h3><ul><li><strong>Free, forever, no account:</strong> the daily issue, every archived issue, the RSS feed, the JSON, and the free MIT <code>agent-stack-deploy</code> CLI with its ${freeN} starter recipes — at <a href="${esc(freeUrl)}">${esc(siteHome.replace(/^https?:\/\//, ""))}</a>.</li><li><strong>Optional, never required:</strong> the Archive &amp; Data Pack ($${Number(archive.priceUsd)}, offline structured snapshot) and the Deploy Kit ($${Number(kit.priceUsd)}, ${proN} integration recipes + 3 one-click scripts — <a href="${esc(dkUrl)}">what is inside</a>). The brief itself is never gated and no free feature has a paid switch.</li></ul>`,
      termsHtml(cfg, { refund: false }),
    ].join(""),
    checkoutText: `<p>This is the free sample issue — nothing to pay. Enter your email and the download appears on the next page and in your receipt email.</p>`,
    thankYouText: `<p>Thanks — your free sample is ready above. The daily issue, archive, RSS and JSON stay free at <a href="${esc(freeUrl)}">${esc(siteHome.replace(/^https?:\/\//, ""))}</a>.</p>`,
  };

  // ------------------------------------------------------------------ Archive & Data Pack
  const archiveCopy = {
    subtitle: `Every published issue as structured JSON, CSV, Markdown and HTML — one download for your own analysis or offline archive.`,
    description: [
      `<p><strong>Every published issue of Agent Stack Brief</strong>, flattened and packaged for your own analysis, dashboard or offline archive.</p>`,
      `<p><strong>What's inside</strong></p><ul><li><code>data/*.json</code> — one raw issue per day, plus <code>latest.json</code></li><li><code>issues/*.md</code> — readable issue text per day</li><li><code>issues.csv</code> — one row per item across all issues (section, name, version, points/downloads, date, URL, description)</li><li><code>archive/*.html</code> — the web archive pages as published</li><li><code>monthly/*.html</code> — monthly rollups</li><li><code>README.md</code> — release date, structure and update notes</li></ul>`,
      `<p>The daily issue and web archive stay free at <a href="${esc(freeUrl)}">${esc(siteHome.replace(/^https?:\/\//, ""))}</a>; this pack is the offline structured convenience copy. The snapshot covers every issue published up to the build date; new issues appear daily on the site.</p>`,
      termsHtml(cfg, { refund }),
      whatsNewHtml(cfg, updates),
    ].join(""),
    checkoutText: `<p>One-time payment of $${Number(archive.priceUsd)} for the Archive &amp; Data Pack snapshot (every issue published so far). The daily brief itself stays free, and the ${esc(String(terms.refundDays))}-day refund applies.</p>`,
    thankYouText: `<p>Thank you. Your Archive &amp; Data Pack download is on this page and in your receipt email. New issues stay free daily at <a href="${esc(freeUrl)}">${esc(siteHome.replace(/^https?:\/\//, ""))}</a>.</p>`,
  };

  // ------------------------------------------------------------------ Deploy Starter (free)
  const starterCopy = {
    subtitle: `One command to add an MCP server to Claude Code, Cursor, VS Code or Claude Desktop — and smoke-test it. Free starter, ${freeN} recipes, MIT.`,
    description: [
      `<p><strong>Agent Stack Deploy — Free Starter Kit</strong> (v${v}) is a zero-dependency Node.js CLI that wires an MCP server into your AI client with one command and then smoke-tests it with a real <code>initialize → tools/list</code> handshake.</p>`,
      `<ul><li>${freeN} starter recipes: ${freeIds.map((id) => `<code>${esc(id)}</code>`).join(", ")}.</li><li>Writes Claude Code (<code>.mcp.json</code>), Cursor (<code>.cursor/mcp.json</code>), VS Code (<code>.vscode/mcp.json</code>) and Claude Desktop configs without touching your other servers.</li><li><code>verify</code> prints tool count, schema size and startup time — so you know a server starts before your agent hits it.</li><li><code>doctor</code> finds what is wrong first: wrong root key, invalid JSON, missing token, duplicates, unpinned packages; <code>doctor --report=diag.json</code> exports the diagnosis.</li><li>Double-click launchers for Windows (<code>deploy.cmd</code>), macOS (<code>deploy.command</code>) and Linux (<code>deploy.sh</code>).</li></ul>`,
      `<p>The same starter is open source (MIT) at <a href="${esc(repo)}">${esc(repoLabel)}</a> and on npm as <code>${esc(cfg.deploy?.npm || "agent-stack-deploy")}</code>. Upstream servers are <strong>not</strong> bundled: every recipe only names the official npm package and pinned version, which <code>npx</code> fetches at run time. Copyright in each server stays with its original authors — the full credit list is in <code>CREDITS.md</code>.</p>`,
      `<p><strong>Need the integrations?</strong> The Deploy Kit ($${Number(kit.priceUsd)}) adds ${proN} integration recipes (${proIds.map((id) => `<code>${esc(id)}</code>`).join(", ")}), a detailed solution per integration and three one-click scripts — <a href="${esc(dkUrl)}">what is inside and what it has measured</a>. The CLI has no paid switch; the free starter is not a trial.</p>`,
      `<p><strong>Upgraded from an older starter?</strong> Replace your folder with this zip; the changelog is inside (<code>CHANGELOG.md</code>).</p>`,
      termsHtml(cfg, { refund: false }),
      whatsNewHtml(cfg, updates),
    ].join(""),
    checkoutText: `<p>Free download. Unzip, run <code>deploy.cmd</code> (Windows) or <code>./deploy.sh</code>, then <code>add filesystem --client=claude --set dirs=.</code> and <code>verify filesystem --set dirs=.</code>.</p>`,
    thankYouText: `<p>Thanks — your free starter is on this page and in your receipt email. The same starter is MIT-licensed on <a href="${esc(repo)}">${esc(repoLabel)}</a> and on npm as <code>${esc(cfg.deploy?.npm || "agent-stack-deploy")}</code>.</p>`,
  };

  // ------------------------------------------------------------------ Deploy Kit ($9)
  const deployCopy = {
    subtitle: `Free doctor finds what is wrong with your MCP setup. The Deploy Kit ($${Number(kit.priceUsd)}) says what you are missing, gives the detailed solution per integration, and solves it with three one-click scripts (preflight, fix, up) + ${proN} integration recipes.`,
    description: [
      `<p><strong>Free first.</strong> ${freeHook} The free tier is not a trial.</p>`,
      `<p><strong>What are you missing?</strong> Usually one of: an API token (Brave Search, Firecrawl, Slack), a PostgreSQL connection string, a remote MCP server URL, or the right config key for your client. <code>node kit/scripts/preflight.mjs</code> checks every integration recipe against your environment and lists exactly what is missing and where to get it — read-only, values never printed.</p>`,
      `<p><strong>The Deploy Kit — $${Number(kit.priceUsd)} — is the done-for-you part:</strong> ${proN} integration recipes (${proIds.map((id) => `<code>${esc(id)}</code>`).join(", ")}) with a detailed solution per integration and three one-click scripts. Unzip and run from the pack root:</p>`,
      `<ul><li><code>kit/SOLUTIONS.md</code> — detailed solution per integration: what it gives your agent, what you are missing, where to get it, the exact command, how to verify, and the error strings we reproduced against the pinned versions.</li><li><code>node kit/scripts/preflight.mjs</code> — one-click "what am I missing?": READY / MISSING per recipe with a how-to-obtain hint for every missing value.</li><li><code>node kit/scripts/up.mjs --client=claude --all</code> — one-click batch deploy: prefetches every package in parallel, writes all chosen servers in one write (backup first), handshakes each one. A server that fails its handshake is rolled back (previous entry restored, or removed if new) and the command exits 1; <code>--keep-failed</code> keeps it.</li><li><code>node kit/scripts/fix.mjs</code> — one-click repair of the mechanical <code>doctor</code> findings (wrong root key, duplicates, unpinned known recipe), backing the file up first.</li></ul>`,
      ms && cs && ks
        ? `<h3>Measured time, not adjectives</h3><p>Stopwatch on ${esc(String(timing.measuredAt || ""))}, ${esc(String(timing.repeats || 3))} runs per method, each in a fresh project folder; run 1 with an empty npm cache (cold), runs 2–${esc(String(timing.repeats || 3))} warm (median shown). 3 starter servers: by hand ${esc(String(ms.cold))}s cold / ${esc(String(ms.warm))}s warm; free CLI ${esc(String(cs.cold))}s / ${esc(String(cs.warm))}s; <code>up.mjs</code> ${esc(String(ks.cold))}s / ${esc(String(ks.warm))}s.${mp && kp ? ` 2 integration recipes (brave-search + firecrawl, placeholder keys, handshake only): by hand ${esc(String(mp.cold))}s / ${esc(String(mp.warm))}s; <code>up.mjs</code> ${esc(String(kp.cold))}s / ${esc(String(kp.warm))}s.` : ""}${fail.seconds ? ` Failure path: <code>up.mjs --only=postgres,slack</code> with an unreachable database and a bad Slack token — ${esc(String(fail.seconds))}s to completion, exit ${esc(String(fail.exit))}, both entries rolled back, no config file left behind.` : ""}</p><p><strong>What the stopwatch does not count:</strong> ${esc(String(timing.caveat || ""))}</p>`
        : "",
      `<p><strong>What you get:</strong> <code>agent-stack-deploy-kit.zip</code> — CLI v${v} (MIT), the ${freeN} starter recipes and the <code>kit/</code> folder (kit v${v}): <code>SOLUTIONS.md</code>, <code>preflight.json</code>, the three scripts, ${proN} integration recipes and offline docs.</p>`,
      termsHtml(cfg, { refund, licence: true }),
      whatsNewHtml(cfg, updates),
      `<p><strong>Upstream code stays with its authors.</strong> No server is bundled, modified or relicensed; each recipe records the official npm package and a pinned version, and <code>npx</code> fetches it at run time. Credits: <code>CREDITS.md</code> and <code>kit/CREDITS-KIT.md</code>.</p>`,
    ].join(""),
    checkoutText: `<p>One-time $${Number(kit.priceUsd)} purchase with a ${esc(String(terms.refundDays))}-day refund. You get <code>agent-stack-deploy-kit.zip</code> (CLI + ${freeN} starter recipes + the <code>kit/</code> folder): <code>SOLUTIONS.md</code>, <code>preflight.mjs</code>, <code>up.mjs</code>, <code>fix.mjs</code>, ${proN} integration recipes (<code>${esc(proIds.join("</code>, <code>"))}</code>) and <code>preflight.json</code>.</p>`,
    thankYouText: `<p>Thank you. Your download is on this page and in your receipt email. Unzip, then from the pack root: <code>node deploy.mjs doctor --live</code> (free diagnosis) → <code>node kit/scripts/preflight.mjs</code> (what you are missing) → <code>node kit/scripts/up.mjs --client=claude --all</code> (deploy + handshake; a failed server rolls back and exits 1) → <code>node kit/scripts/fix.mjs</code> (repair). Missing values are never guessed: pass <code>--set NAME=VALUE</code> or export the variable; <code>kit/SOLUTIONS.md</code> has the steps per integration. Questions or a refund within ${esc(String(terms.refundDays))} days: <a href="${esc(terms.supportUrl)}">${esc(terms.supportLabel)}</a> — first reply within ${esc(String(terms.supportHours))} hours.</p>`,
  };

  return { primary: primaryCopy, sample: sampleCopy, archive: archiveCopy, deploy_free: starterCopy, deploy: deployCopy };
}
