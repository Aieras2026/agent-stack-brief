import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseCredential, tagInputs, buildPublishInput } from "../scripts/hashnode-sync.mjs";

const cfg = JSON.parse(fs.readFileSync(new URL("../config.json", import.meta.url), "utf8"));

test("hashnode credential parser accepts key:value lines and bare token", () => {
  assert.deepEqual(parseCredential("token: abc123\nhost: aieras.hashnode.dev\n"), {
    token: "abc123",
    host: "aieras.hashnode.dev",
  });
  assert.equal(parseCredential("pat_only_line\n").token, "pat_only_line");
  assert.equal(parseCredential("").token, undefined);
});

test("hashnode tags are slugified and capped at 5", () => {
  assert.deepEqual(tagInputs(["MCP", "AI", "dev tools", "a", "b", "c"]), [
    { slug: "mcp", name: "mcp" },
    { slug: "ai", name: "ai" },
    { slug: "dev-tools", name: "dev-tools" },
    { slug: "a", name: "a" },
    { slug: "b", name: "b" },
  ]);
});

test("hashnode tags accept the comma-separated tag_list string that dev.to returns", () => {
  assert.deepEqual(
    tagInputs("mcp, ai, devtools, opensource").map((t) => t.slug),
    ["mcp", "ai", "devtools", "opensource"]
  );
});

test("hashnode publish input re-attributes own links from devto to hashnode and keeps canonical on dev.to", () => {
  const art = {
    id: 5409505,
    title: "Registry census",
    slug: "registry-census",
    description: "x".repeat(200),
    tag_list: ["mcp", "ai"],
    url: "https://dev.to/ai-era/registry-census-5409505",
    body_markdown:
      "See [the page](https://airea2026.github.io/agent-stack-brief/?utm_source=devto&utm_campaign=agent-stack-brief) and " +
      "[npm](https://www.npmjs.com/package/agent-stack-deploy).",
  };
  const input = buildPublishInput(cfg, art, "pub1");
  assert.equal(input.publicationId, "pub1");
  assert.equal(input.originalArticleURL, "https://dev.to/ai-era/registry-census-5409505");
  assert.equal(input.subtitle.length, 150);
  assert.ok(input.contentMarkdown.includes("utm_source=hashnode"));
  assert.ok(input.contentMarkdown.includes("utm_content=article-5409505"));
  assert.ok(!input.contentMarkdown.includes("utm_source=devto"), "devto source must be replaced, not stacked");
  assert.ok(input.contentMarkdown.includes("https://www.npmjs.com/package/agent-stack-deploy"), "third-party links untouched");
});
