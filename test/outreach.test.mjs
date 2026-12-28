import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HOUR,
  DAY,
  normalizeArticle,
  pace,
  eligible,
  score,
  candidates,
  selfLinks,
  checkDraft,
  addToLedger,
  entryFor,
} from "../scripts/outreach.mjs";

const cfg = {
  siteUrl: "https://aieras2026.github.io/agent-stack-brief/",
  outreach: {
    enabled: true,
    username: "Aieras2026",
    tags: ["mcp", "ai", "devtools", "agents"],
    maxPerWeek: 3,
    maxPerDay: 1,
    minGapHours: 24,
    minArticleAgeHours: 1,
    maxArticleAgeDays: 7,
    minReactions: 1,
    maxComments: 40,
    minChars: 180,
    maxChars: 1400,
    maxSelfLinks: 1,
    ledger: "outreach.json",
  },
};

const NOW = Date.parse("2026-12-29T00:00:00Z");
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();

function article(over = {}) {
  return {
    id: 1001,
    title: "Three hosts serve one in six live remote MCP servers",
    url: "https://dev.to/alexar76/three-hosts-16ah",
    user: { username: "alexar76" },
    published_at: "2026-12-28T08:00:00Z",
    public_reactions_count: 4,
    comments_count: 2,
    tag_list: "mcp, ai, dataanalysis, api",
    ...over,
  };
}

const longDraft = `${"The registry listing returns one row per version, not per server. ".repeat(4)}Details: https://aieras2026.github.io/agent-stack-brief/archive/2026-12-28.html`;

test("normalizeArticle parses the comma-separated tag_list and lowercases tags", () => {
  const a = normalizeArticle(article({ tag_list: "MCP, AI , devtools" }));
  assert.deepEqual(a.tags, ["mcp", "ai", "devtools"]);
  assert.equal(a.author, "alexar76");
  assert.equal(a.reactions, 4);
});

test("pace allows the first post and blocks everything inside the 24h gap", () => {
  const first = pace({ comments: [] }, cfg, NOW);
  assert.equal(first.allowed, true);
  assert.equal(first.usedWeek, 0);
  assert.equal(first.nextAllowedAt, null);

  const ledger = { comments: [{ articleId: 1, postedAt: iso(20 * HOUR) }] };
  const p = pace(ledger, cfg, NOW);
  assert.equal(p.allowed, false);
  assert.ok(p.reasons.some((r) => /min gap 24h/.test(r)));
  assert.equal(p.nextAllowedAt, new Date(NOW + 4 * HOUR).toISOString());
});

test("pace enforces the daily and weekly caps", () => {
  const day = { comments: [{ articleId: 1, postedAt: iso(2 * HOUR) }] };
  assert.ok(pace(day, cfg, NOW).reasons.some((r) => /daily cap/.test(r)));

  const week = {
    comments: [
      { articleId: 1, postedAt: iso(100 * HOUR) },
      { articleId: 2, postedAt: iso(70 * HOUR) },
      { articleId: 3, postedAt: iso(40 * HOUR) },
    ],
  };
  const p = pace(week, cfg, NOW);
  assert.equal(p.allowed, false);
  assert.equal(p.usedWeek, 3);
  assert.equal(p.usedDay, 0);
  assert.ok(p.reasons.some((r) => /weekly cap/.test(r)));
  assert.ok(!p.reasons.some((r) => /min gap/.test(r)));
  assert.equal(p.nextAllowedAt, new Date(NOW - 100 * HOUR + 7 * DAY).toISOString());
});

test("pace ignores future-dated or malformed ledger rows and respects enabled=false", () => {
  const ledger = { comments: [{ postedAt: "nonsense" }, { postedAt: new Date(NOW + DAY).toISOString() }] };
  assert.equal(pace(ledger, cfg, NOW).allowed, true);
  const off = pace({ comments: [] }, { ...cfg, outreach: { ...cfg.outreach, enabled: false } }, NOW);
  assert.equal(off.allowed, false);
  assert.ok(off.reasons.includes("outreach disabled"));
});

test("eligible rejects own posts, stale posts, busy threads, off-topic tags and repeats", () => {
  const ledger = { comments: [] };
  const reasonsFor = (over, led = ledger) => eligible(article(over), cfg, led, NOW).reasons;

  assert.ok(reasonsFor({ user: { username: "aieras2026" } }).includes("own post"));
  assert.ok(reasonsFor({ published_at: iso(10 * DAY) }).some((r) => /too old/.test(r)));
  assert.ok(reasonsFor({ published_at: iso(0.2 * HOUR) }).some((r) => /too fresh/.test(r)));
  assert.ok(reasonsFor({ comments_count: 55 }).some((r) => /thread busy/.test(r)));
  assert.ok(reasonsFor({ tag_list: "python, rails" }).includes("no matching tag"));
  assert.ok(reasonsFor({ public_reactions_count: 0 }).some((r) => /reactions/.test(r)));
  assert.ok(
    reasonsFor({}, { comments: [{ articleId: 1001, postedAt: iso(3 * DAY) }] }).includes("already commented")
  );
  // archived/old entries do not block a new article
  assert.equal(eligible(article(), cfg, { comments: [{ articleId: 999, postedAt: iso(3 * DAY) }] }, NOW).ok, true);
});

test("candidates keeps only eligible articles and ranks fresher, on-topic ones first", () => {
  const list = [
    article({ id: 1, published_at: iso(5 * DAY), public_reactions_count: 2, tag_list: "mcp" }),
    article({ id: 2, published_at: iso(6 * HOUR), public_reactions_count: 3, tag_list: "mcp, ai" }),
    article({ id: 3, published_at: iso(6 * HOUR), public_reactions_count: 3, tag_list: "python" }),
    article({ id: 4, published_at: iso(2 * HOUR), public_reactions_count: 30, comments_count: 35, tag_list: "mcp" }),
  ];
  const ranked = candidates(list, cfg, { comments: [] }, NOW);
  assert.deepEqual(ranked.map((x) => x.id), [2, 4, 1]);
  assert.ok(score(article({ id: 2 }), cfg, NOW) > score(article({ id: 1, published_at: iso(5 * DAY) }), cfg, NOW));
  // crowded threads lose to quiet ones of the same age
  assert.ok(
    score(article({ id: 4, comments_count: 35 }), cfg, NOW) < score(article({ id: 5, comments_count: 2 }), cfg, NOW)
  );
});

test("selfLinks counts only links to the project's own host", () => {
  const md = "see https://aieras2026.github.io/agent-stack-brief/archive/2026-12-28.html and https://modelmarket.dev/blog/x and http://aieras2026.github.io/agent-stack-brief/";
  assert.equal(selfLinks(md, cfg), 2);
  assert.equal(selfLinks("no links here https://dev.to/alexar76/x", cfg), 0);
});

test("checkDraft enforces length bounds, placeholder guard and the self-link cap", () => {
  const ok = checkDraft(longDraft, cfg);
  assert.equal(ok.ok, true);
  assert.equal(ok.selfLinks, 1);

  assert.ok(checkDraft("too short", cfg).reasons.some((r) => /too short/.test(r)));
  assert.ok(checkDraft(`${longDraft} ${"x".repeat(1500)}`, cfg).reasons.some((r) => /too long/.test(r)));
  assert.ok(
    checkDraft(`${longDraft} https://aieras2026.github.io/agent-stack-brief/`, cfg).reasons.some((r) => /self-links 2 > 1/.test(r))
  );
  assert.ok(checkDraft(`${longDraft} TODO add numbers`, cfg).reasons.includes("unfinished placeholder text"));
});

test("addToLedger refuses when pace is closed and appends only when open", () => {
  const entry = entryFor(
    { article: "1001", url: "https://dev.to/alexar76/three-hosts-16ah", title: "t", author: "alexar76", comment: "abc12" },
    longDraft,
    cfg,
    NOW
  );
  const blocked = addToLedger({ comments: [{ articleId: 5, postedAt: iso(2 * HOUR) }] }, entry, cfg, NOW);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.reasons.some((r) => /daily cap/.test(r)));
  assert.equal(blocked.ledger.comments.length, 1);

  const ok = addToLedger({ comments: [] }, entry, cfg, NOW);
  assert.equal(ok.ok, true);
  assert.equal(ok.ledger.comments.length, 1);
  assert.equal(ok.ledger.comments[0].sha256.length, 16);
  assert.equal(ok.ledger.comments[0].postedAt, new Date(NOW).toISOString());
});

test("committed policy stays inside the authorised caps and the ledger is well-formed", () => {
  const json = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
  const o = json.outreach;
  assert.equal(o.enabled, true);
  assert.ok(o.maxPerWeek <= 3, "weekly cap must not exceed 3 (user limit)");
  assert.ok(o.maxPerDay <= 1, "daily cap must not exceed 1");
  assert.ok(o.minGapHours >= 24, "gap must be at least 24h");
  assert.ok(o.maxSelfLinks <= 1, "at most one self-link per comment");
  assert.ok(o.maxComments <= 40, "do not pile into crowded threads");

  const ledger = JSON.parse(readFileSync(new URL(`../${o.ledger}`, import.meta.url), "utf8"));
  assert.ok(Array.isArray(ledger.comments));
  for (const c of ledger.comments) {
    assert.equal(typeof c.articleId, "number");
    assert.match(c.articleUrl, /^https:\/\/dev\.to\//);
    assert.ok(!Number.isNaN(Date.parse(c.postedAt)));
    assert.ok(c.chars >= o.minChars && c.chars <= o.maxChars);
    assert.ok(c.selfLinks <= o.maxSelfLinks);
  }
  // the ledger's own history must never exceed the weekly cap
  const p = pace(ledger, json, Date.now());
  assert.ok(p.usedWeek <= o.maxPerWeek, "ledger exceeds weekly cap");
});
