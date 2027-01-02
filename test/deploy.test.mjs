import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toDeployKit, topStrip, whatsNew } from "../src/render.mjs";
import { utmUrl } from "../src/attribution.mjs";
import { esc } from "../src/render.mjs";

const cfg = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
const OPEN = { ...cfg, storeStatus: { ...(cfg.storeStatus || {}), open: true } };

test("productLine keeps paid flags truthful for the deploy SKUs", () => {
  const byRole = Object.fromEntries(cfg.productLine.map((p) => [p.role, p]));
  for (const role of ["primary", "archive", "deploy", "sample", "deploy_free"]) assert.ok(byRole[role], `missing role ${role}`);
  assert.equal(byRole.deploy_free.paid, false);
  assert.equal(byRole.deploy_free.priceUsd, 0);
  assert.equal(byRole.deploy.paid, true);
  assert.equal(byRole.deploy.priceUsd, 9);
  const ids = cfg.productLine.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, "product ids must be unique");
});

test("deploy-kit landing page is config-driven, attributed and measurable", () => {
  const html = toDeployKit(OPEN);
  assert.ok(html.includes('<link rel="canonical" href="https://airea2026.github.io/agent-stack-brief/deploy-kit.html">'));
  for (const role of ["deploy_free", "deploy"]) {
    const p = cfg.productLine.find((x) => x.role === role);
    const url = utmUrl(p.url, OPEN, { source: "site", content: "deploy-kit" });
    assert.ok(html.includes(esc(url)), `missing attributed link for ${role}`);
    assert.ok(html.includes(`data-goatcounter-click="outbound/product-${role}"`), `missing click event for ${role}`);
    assert.ok(html.includes(p.name), `missing product name for ${role}`);
  }
  assert.ok(html.includes(cfg.deploy.repo), "links the upstream repository");
  assert.ok(html.includes("CREDITS.md"), "states the attribution model");
  assert.ok(!/AI disclosure|Disclosure:/i.test(html), "no boilerplate disclosure copy");
});

test("deploy-kit page answers: what we can do, what you are missing, how it is solved", () => {
  const html = toDeployKit(OPEN);
  for (const s of ["What we can do", "What are you missing", "preflight.mjs", "SOLUTIONS.md", "up.mjs", "fix.mjs", "one-click"]) {
    assert.ok(html.includes(s), `landing page must include: ${s}`);
  }
  assert.ok(html.indexOf("<h2>What we can do</h2>") < html.indexOf("Step 1"), "problem-first sections come before the step-by-step");
  assert.ok(html.indexOf("<h2>What are you missing?") < html.indexOf("Step 1"), "missing-inputs table comes before the step-by-step");
  const strip = topStrip(OPEN, "issue");
  assert.ok(strip.includes("Missing a token"), "above-the-fold strip uses the what-are-you-missing framing");
});

test("deploy-kit page publishes the measured onboarding table from config, with its limits", () => {
  const html = toDeployKit(OPEN);
  const timing = cfg.deploy.timing;
  assert.ok(Array.isArray(timing.modes) && timing.modes.length >= 5, "config.deploy.timing.modes must list every measured method");
  assert.ok(html.includes("Measured: the same servers by hand, with the free CLI, and with one command"), "timing section heading");
  for (const m of timing.modes) {
    assert.ok(html.includes(`>${m.cold}s</td><td>${m.warm}s<`), `page is missing the measured row for ${m.key} (${m.cold}s cold / ${m.warm}s warm)`);
    assert.ok(html.includes(m.label), `page is missing the measured label for ${m.key}`);
  }
  const f = timing.failureCheck;
  assert.ok(html.includes(`${f.seconds}s`) && html.includes(`exit ${f.exit}`), "failure-path measurement and exit code are on the page");
  assert.ok(html.includes("What the stopwatch does not count"), "the lower-bound caveat must be shown next to the numbers");
  assert.ok(html.includes(esc(timing.rerun)), "the rerun command is shown so the numbers can be recomputed");
  // Reverse assertion: the numbers live in config.json only — render.mjs must not hard-code them.
  const src = readFileSync(new URL("../src/render.mjs", import.meta.url), "utf8");
  for (const m of timing.modes) {
    assert.ok(!src.includes(m.cold), `src/render.mjs hard-codes the timing value ${m.cold}`);
    assert.ok(!src.includes(m.warm), `src/render.mjs hard-codes the timing value ${m.warm}`);
  }
});

test("deploy-kit page carries the terms and the What's new block from config and updates.json", () => {
  const updates = JSON.parse(readFileSync(new URL("../updates.json", import.meta.url), "utf8"));
  const html = toDeployKit(OPEN, updates);
  const t = cfg.terms;
  assert.ok(html.includes("Terms, refunds and support"), "terms section heading");
  assert.ok(html.includes(`${t.refundDays}-day`), "refund window comes from config.terms");
  assert.ok(html.includes(`${t.supportHours} hours`), "support window comes from config.terms");
  assert.ok(html.includes(esc(t.supportUrl)), "support issue link comes from config.terms");
  assert.ok(html.includes(`What's new in v${cfg.deploy.kitVersion}`), "What's new heading names the shipped version");
  const wn = whatsNew(cfg, updates);
  assert.ok(wn && html.includes(esc(wn.summary)), "What's new summary is the updates.json entry for this version");
  for (const item of wn.items) assert.ok(html.includes(esc(item)), `What's new item missing: ${item.slice(0, 40)}`);
  // Reverse assertion: the terms numbers and What's new text live in config/updates, not in render.mjs.
  const src = readFileSync(new URL("../src/render.mjs", import.meta.url), "utf8");
  assert.ok(!/\b14-day\b/.test(src) && !/\b48 hours\b/.test(src), "render.mjs must not hard-code the refund or support window");
  assert.ok(!src.includes(wn.summary.slice(0, 40)), "render.mjs must not hard-code the What's new text");
});
