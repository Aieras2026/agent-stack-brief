import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toDeployKit, topStrip } from "../src/render.mjs";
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
