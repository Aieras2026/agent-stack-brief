import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { storeCopy } from "../src/storecopy.mjs";
import { supportCta } from "../src/render.mjs";

const root = new URL("..", import.meta.url);
const cfg = JSON.parse(readFileSync(new URL("config.json", root), "utf8"));
const updates = JSON.parse(readFileSync(new URL("updates.json", root), "utf8"));

test("store copy is generated from config + updates, not typed into a template", () => {
  const copy = storeCopy(cfg, updates);
  assert.deepEqual(Object.keys(copy).sort(), cfg.productLine.map((p) => p.role).sort());
  const changed = structuredClone(cfg);
  changed.terms.refundDays = 30;
  changed.terms.refundText = changed.terms.refundText.replace(`${cfg.terms.refundDays}-day`, "30-day");
  changed.deploy.kitVersion = "9.9.9";
  changed.productLine.find((p) => p.role === "deploy").priceUsd = 19;
  changed.deploy.proRecipeIds = [...changed.deploy.proRecipeIds, "extra-recipe"];
  const updates2 = {
    entries: [
      { date: "2099-01-01", title: "v9.9.9: changed", summary: "unique-summary-xyz", items: ["unique-item-xyz"] },
      ...updates.entries,
    ],
  };
  const c2 = storeCopy(changed, updates2);
  assert.ok(c2.deploy.subtitle.includes("$19"), "price follows config");
  assert.ok(c2.deploy.description.includes("6 integration recipes") && c2.deploy.description.includes("extra-recipe"), "pro count and ids follow config");
  assert.ok(c2.deploy.description.includes("30-day") && c2.primary.description.includes("30-day"), "refund window follows config");
  assert.ok(c2.deploy.description.includes("What's new in v9.9.9") && c2.deploy.description.includes("unique-summary-xyz") && c2.deploy.description.includes("unique-item-xyz"), "What's new follows updates.json + kitVersion");
  assert.ok(!c2.deploy.description.includes(`${cfg.terms.refundDays}-day`), "no stale refund number survives a config change");
});

test("store copy states the tip, the terms, no retired packages, and the support CTA says tip", () => {
  const copy = storeCopy(cfg, updates);
  const t = cfg.terms;
  const all = Object.values(copy).map((c) => [c.subtitle, c.description, c.checkoutText, c.thankYouText].join("\n"));
  for (const text of all) {
    assert.ok(text.includes(`${t.supportHours} hours`), "support window");
    assert.ok(text.includes("github.com/Airea2026/agent-stack-brief/issues"), "support link");
    assert.ok(!/server-github|server-postgres|server-slack|server-brave-search|6 integration recipes/.test(text), "no retired package or old count");
  }
  assert.match(copy.primary.description, /^<p><strong>This is a tip, not a purchase\.<\/strong>/);
  for (const role of ["primary", "archive", "deploy"]) assert.ok(copy[role].description.includes(`${t.refundDays}-day`), `${role} states the refund`);
  assert.ok(!/No subscriptions, no invoices, no support SLA/.test(copy.primary.description), "the old no-support line is gone");
  assert.ok(!/about ten minutes/.test(copy.primary.description), "the unmeasured ten-minutes claim is gone");
  const cta = supportCta(cfg, "issue");
  assert.match(cta, /a tip unlocks nothing/);
  assert.match(cta, />Tip — from \$1</);
  // Reverse assertion: storecopy.mjs must not hard-code the numbers it prints.
  const src = readFileSync(new URL("src/storecopy.mjs", root), "utf8");
  assert.ok(!/\b14-day\b/.test(src) && !/\b48 hours\b/.test(src) && !/"\$9"|\$9 /.test(src), "storecopy.mjs hard-codes a price or term");
});
