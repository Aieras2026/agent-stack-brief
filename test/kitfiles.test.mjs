import test from "node:test";
import assert from "node:assert/strict";
import { kitFiles, isGeneratedKitFile } from "../src/kitfiles.mjs";

const root = new URL("../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

test("kitFiles lists source and optional generated out/ pages, never .workbuddy or dist", () => {
  const files = kitFiles(root);
  assert.ok(files.includes("src/render.mjs"));
  assert.ok(files.includes("scripts/check-product.mjs"));
  assert.ok(files.includes("out/updates.html"));
  assert.ok(files.some((f) => f.startsWith("out/")));
  assert.ok(!files.some((f) => f.startsWith(".workbuddy/") || f.startsWith("dist/")));
  assert.equal(new Set(files).size, files.length);
});

test("only CI-refreshed generated out/ files are exempt from byte-equality; editorial out/updates.html is not", () => {
  assert.equal(isGeneratedKitFile("out/index.html"), true);
  assert.equal(isGeneratedKitFile("out/data/latest.json"), true);
  assert.equal(isGeneratedKitFile("out/updates.html"), false);
  assert.equal(isGeneratedKitFile("src/render.mjs"), false);
  assert.equal(isGeneratedKitFile("updates.json"), false);
});
