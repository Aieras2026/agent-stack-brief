import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toDeployKit } from "../src/render.mjs";
import { utmUrl } from "../src/attribution.mjs";
import { esc } from "../src/render.mjs";

const cfg = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));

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
  const html = toDeployKit(cfg);
  assert.ok(html.includes('<link rel="canonical" href="https://airea2026.github.io/agent-stack-brief/deploy-kit.html">'));
  for (const role of ["deploy_free", "deploy"]) {
    const p = cfg.productLine.find((x) => x.role === role);
    const url = utmUrl(p.url, cfg, { source: "site", content: "deploy-kit" });
    assert.ok(html.includes(esc(url)), `missing attributed link for ${role}`);
    assert.ok(html.includes(`data-goatcounter-click="outbound/product-${role}"`), `missing click event for ${role}`);
    assert.ok(html.includes(p.name), `missing product name for ${role}`);
  }
  assert.ok(html.includes(cfg.deploy.repo), "links the upstream repository");
  assert.ok(html.includes("CREDITS.md"), "states the attribution model");
  assert.ok(!/AI disclosure|Disclosure:/i.test(html), "no boilerplate disclosure copy");
});
