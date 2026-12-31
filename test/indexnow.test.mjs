import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { indexNowUrls, indexNowPayload } from "../scripts/indexnow.mjs";

const root = new URL("../", import.meta.url);
const cfg = JSON.parse(readFileSync(new URL("config.json", root), "utf8"));
const history = [
  { date: "2026-12-29" },
  { date: "2026-12-28" },
  { date: "2026-12-27" },
  { date: "2026-12-26" },
];

test("config carries a valid IndexNow key and build publishes it at the site root", () => {
  assert.match(cfg.indexNowKey, /^[a-f0-9]{8,128}$/);
  const build = readFileSync(new URL("src/build.mjs", root), "utf8");
  assert.ok(build.includes("writeFileSync(path.join(out, `${cfg.indexNowKey}.txt`), cfg.indexNowKey)"), "build must emit out/<key>.txt");
});

test("IndexNow payload names host, key location and the pages that change with each issue", () => {
  const urls = indexNowUrls(cfg, history);
  assert.deepEqual(urls, [
    "https://airea2026.github.io/agent-stack-brief/",
    "https://airea2026.github.io/agent-stack-brief/archive/",
    "https://airea2026.github.io/agent-stack-brief/archive/2026-12-29.html",
    "https://airea2026.github.io/agent-stack-brief/archive/2026-12-28.html",
    "https://airea2026.github.io/agent-stack-brief/archive/2026-12-27.html",
    "https://airea2026.github.io/agent-stack-brief/monthly/",
    "https://airea2026.github.io/agent-stack-brief/monthly/2026-12.html",
    "https://airea2026.github.io/agent-stack-brief/signals.html",
    "https://airea2026.github.io/agent-stack-brief/deploy-kit.html",
  ]);
  const p = indexNowPayload(cfg, urls);
  assert.equal(p.host, "airea2026.github.io");
  assert.equal(p.key, cfg.indexNowKey);
  assert.equal(p.keyLocation, `https://airea2026.github.io/agent-stack-brief/${cfg.indexNowKey}.txt`);
  assert.deepEqual(p.urlList, urls);
  assert.ok(!p.urlList.some((u) => /\.md$|\.xml$/.test(u)), "only HTML pages are submitted");
});
