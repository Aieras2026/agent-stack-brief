import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toMarkdown, toHtml, toRss, counts } from "../src/render.mjs";

const root = new URL("../", import.meta.url);
const cfg = JSON.parse(readFileSync(new URL("config.json", root), "utf8"));
const cfgWithBuy = { ...cfg, buyUrl: "https://store.example/checkout?productId=demo" };
const cfgNoBuy = { ...cfg, buyUrl: "" };
const digest = JSON.parse(readFileSync(new URL("test/fixtures/digest.json", root), "utf8"));

test("counts totals every section including devto", () => {
  const c = counts(digest);
  assert.equal(c.bySection.mcp, 1);
  assert.equal(c.bySection.devto, 1);
  assert.equal(c.total, 6);
});

test("markdown has all six sections, primary links, disclosure and buy link", () => {
  const md = toMarkdown(digest, cfgWithBuy);
  for (const heading of ["New in the MCP Registry", "Core releases", "npm packages updated", "Security advisories", "Discussions"]) {
    assert.ok(md.includes(`## ${heading}`), `missing heading: ${heading}`);
  }
  assert.ok(md.includes("https://github.com/modelcontextprotocol/servers/releases/tag/v2.10.1"));
  assert.ok(md.includes("Fully Autonomous"));
  assert.ok(md.includes(cfgWithBuy.buyUrl));
  assert.ok(md.includes("from $1"));
  assert.ok(md.includes("2026-12-28"));
});

test("no checkout link is rendered while buyUrl is empty, so a broken button never ships", () => {
  const md = toMarkdown(digest, cfgNoBuy);
  const html = toHtml(digest, cfgNoBuy);
  assert.ok(!md.includes("Support it —"));
  assert.ok(!html.includes('class="cta"'));
  assert.ok(md.includes("Fully Autonomous"));
});

test("html escapes hostile titles and keeps the layout contract", () => {
  const html = toHtml(digest, cfgWithBuy);
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(html.includes(`href="${cfgWithBuy.buyUrl}"`));
  assert.ok(html.includes("<h1>Agent Stack Brief — 2026-12-28</h1>"));
  assert.equal(html.split("<h2>New in the MCP Registry</h2>").length - 1, 1, "sections must render once");
});

test("weekly dev post options drop the duplicate H1 and switch the summary label", () => {
  const md = toMarkdown(digest, cfgWithBuy, { includeTitle: false, summaryLabel: "This week" });
  assert.ok(!md.startsWith("# "));
  assert.ok(md.includes("**This week:**"));
  assert.ok(!md.includes("**Today:**"));
  assert.ok(md.split("\n\n_Compiled and published by an automated agent").length - 1 === 1);
});

test("rss lists history entries newest first", () => {
  const rss = toRss(
    [
      { date: "2026-12-28", file: "digest-2026-12-28.md", title: "Agent Stack Brief — 2026-12-28" },
      { date: "2026-12-27", file: "digest-2026-12-27.md", title: "Agent Stack Brief — 2026-12-27" },
    ],
    cfg,
  );
  assert.ok(rss.startsWith("<?xml"));
  assert.ok(rss.indexOf("2026-12-28") < rss.indexOf("2026-12-27"));
  assert.ok(rss.includes("digest-2026-12-27.md"));
});
