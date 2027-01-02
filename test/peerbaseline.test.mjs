import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { median, peerStats, topTags } from "../src/peerbaseline.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");

test("median handles odd, even and empty inputs", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
  assert.equal(median([null, undefined, "x"]), null);
});

test("topTags ranks by frequency and caps at limit", () => {
  const tags = topTags([["mcp", "ai"], ["mcp", "claude"], ["mcp", "ai"], ["ai", "devtools"], ["mcp"]], 2);
  assert.deepEqual(tags, ["mcp", "ai"]);
});

test("peerStats keeps only posts inside the 7-day window and reports medians", () => {
  const now = Date.parse("2027-01-01T08:00:00Z");
  const day = 86400000;
  const at = (d) => new Date(now - d * day).toISOString();
  const sample = [
    { published_at: at(1), public_reactions_count: 10, comments_count: 2 },
    { published_at: at(2), public_reactions_count: 30, comments_count: 4 },
    { published_at: at(3), public_reactions_count: 0, comments_count: 0 },
    { published_at: at(20), public_reactions_count: 999, comments_count: 99 }, // stale -> excluded
  ];
  const s = peerStats(sample, { now });
  assert.equal(s.n, 3);
  assert.equal(s.medianReactions, 10);
  assert.equal(s.medianComments, 2);
  assert.equal(s.zeroReactionShare, 0.33);
});

test("reverse lock: benchmark must report the peer gap, not only the A/C ratio", () => {
  const src = read("scripts/benchmark.mjs");
  assert.match(src, /peerbaseline\.mjs/, "benchmark must import the peer baseline helper");
  assert.match(src, /peer gap/, "benchmark must print the gap to the tag peer median");
  assert.match(src, /diagnostic only/, "A/C ratio must be labelled diagnostic, never a growth signal");
});

test("reverse lock: benchmark flags account posts missing from devtoCompare", () => {
  const src = read("scripts/benchmark.mjs");
  assert.match(src, /unmapped/, "benchmark must detect account articles absent from config.devtoCompare");
  assert.match(src, /not in config\.devtoCompare/, "benchmark must print the drift warning when a line has unmapped posts");
});

test("reverse lock: anti-self-deception gate stays in the operating rules", () => {
  const traffic = read("playbooks/TRAFFIC.md");
  assert.match(traffic, /反自欺闸门/, "TRAFFIC.md keeps the gate");
  assert.match(traffic, /零访客动作不算动作/, "zero-visitor work must not count as an action");
  assert.match(traffic, /peer gap/, "peer gap must be the primary readout");
  assert.match(read("STATE.md"), /反自欺规则修正/, "STATE.md records the rule fix");
});
