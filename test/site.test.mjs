import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
const base = cfg.siteUrl.replace(/\/$/, "");

// Handles the project used before the 2026-12-29 rename. None of them may survive in a build artifact.
const STALE = /aieras2026|aiera-2026/i;

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(html|md|xml|json|txt)$/i.test(name)) acc.push(p);
  }
  return acc;
}

const artifacts = walk(out);
const rel = (p) => path.relative(out, p).split(path.sep).join("/");

test("built artifacts carry no stale GitHub or dev.to handles", () => {
  assert.ok(artifacts.length > 10, "out/ should contain the built site");
  const offenders = artifacts.filter((p) => STALE.test(readFileSync(p, "utf8")));
  assert.deepEqual(offenders.map(rel), [], "rebuild instead of leaving stale links in archived pages");
});

test("every archived issue is re-rendered with the current canonical base and nav", () => {
  const dates = readdirSync(path.join(out, "data"))
    .filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n))
    .map((n) => n.replace(/\.json$/, ""))
    .sort();
  assert.ok(dates.length >= 1);
  for (const d of dates) {
    const html = readFileSync(path.join(out, "archive", `${d}.html`), "utf8");
    assert.ok(html.includes(`<link rel="canonical" href="${base}/archive/${d}.html">`), `${d} canonical`);
    assert.ok(html.includes(`<meta property="og:url" content="${base}/archive/${d}.html">`), `${d} og:url`);
    assert.ok(html.includes(`href="${base}/signals.html">Signals</a>`), `${d} nav has Signals`);
    const md = readFileSync(path.join(out, `digest-${d}.md`), "utf8");
    assert.ok(md.includes(`_Free JSON, archive, signals and RSS: ${base}/_`), `${d} markdown footer`);
  }
});

test("analytics is served first-party: vendored script present and referenced by every page", () => {
  const code = cfg.analytics?.goatcounter;
  assert.ok(code, "config.analytics.goatcounter is set");
  const vendored = readFileSync(path.join(out, "goatcounter.js"), "utf8");
  assert.ok(vendored.includes("data-goatcounter"), "vendored count.js is intact");
  const pages = artifacts.filter((p) => p.endsWith(".html"));
  for (const p of pages) {
    const html = readFileSync(p, "utf8");
    assert.ok(html.includes(`data-goatcounter="https://${code}.goatcounter.com/count"`), `${rel(p)} has counter endpoint`);
    assert.ok(html.includes(`src="${base}/goatcounter.js"`), `${rel(p)} loads first-party script`);
    assert.ok(!html.includes("gc.zgo.at"), `${rel(p)} does not depend on the blocked CDN`);
  }
});
