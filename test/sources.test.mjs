import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { thinRows, mcpRegistry, npmUpdates, devtoTop } from "../src/sources.mjs";

const root = new URL("../", import.meta.url);
const cfg = JSON.parse(readFileSync(new URL("config.json", root), "utf8"));
const since = Date.parse("2026-12-28T00:00:00Z");

async function withFetch(payload, fn) {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => payload });
  try {
    return await fn();
  } finally {
    globalThis.fetch = orig;
  }
}

test("thinRows flags only responses below the expected floor", () => {
  assert.equal(thinRows(0, 10), "only 0 rows returned, expected at least 10");
  assert.equal(thinRows(9, 10), "only 9 rows returned, expected at least 10");
  assert.equal(thinRows(1, 10), "only 1 row returned, expected at least 10");
  assert.equal(thinRows(10, 10), "");
  assert.equal(thinRows(50, 10), "");
});

test("a 200 with a near-empty listing becomes a warning instead of passing as a quiet day", async () => {
  const mcp = await withFetch({ servers: [] }, () => mcpRegistry(cfg, since));
  assert.deepEqual(mcp.items, []);
  assert.ok(mcp.warnings.some((w) => /only 0 rows returned/.test(w)));

  const npm = await withFetch({ objects: [] }, () => npmUpdates(cfg, since));
  assert.ok(npm.warnings.some((w) => /only 0 rows returned/.test(w)));

  const devto = await withFetch([], () => devtoTop(cfg, since));
  assert.ok(devto.warnings.some((w) => /only 0 rows returned/.test(w)));
});

test("a healthy listing with nothing new in the window stays clean", async () => {
  const old = "2026-12-01T00:00:00Z";
  const mcp = await withFetch(
    { servers: Array.from({ length: 12 }, (_, i) => ({ server: { name: `p/s${i}`, version: "1.0.0" }, _meta: { "io.modelcontextprotocol.registry/official": { publishedAt: old } } })) },
    () => mcpRegistry(cfg, since),
  );
  assert.deepEqual(mcp.items, []);
  assert.deepEqual(mcp.warnings, [], "in-window zero from a full page is a legitimately quiet day");

  const npm = await withFetch(
    { objects: Array.from({ length: 6 }, () => ({ package: { name: "x", version: "1.0.0", date: old } })) },
    () => npmUpdates(cfg, since),
  );
  assert.deepEqual(npm.warnings, []);
});
