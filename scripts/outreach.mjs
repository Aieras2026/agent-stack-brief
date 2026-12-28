#!/usr/bin/env node
// DEV outreach: capped, value-first participation under other people's posts.
// Policy (caps, tags, windows, draft limits) lives in config.json -> "outreach".
// What was actually posted lives in outreach.json (the ledger); pace is derived from it.
//
//   node scripts/outreach.mjs status
//   node scripts/outreach.mjs candidates [--tag=mcp] [--limit=10] [--json]
//   node scripts/outreach.mjs draft-check --file=<path>
//   node scripts/outreach.mjs record --article=<id> --url=<url> --title=<t> --author=<a> --comment=<id_code> --file=<path>
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const HOUR = 3600 * 1000;
export const DAY = 24 * HOUR;

const policy = (cfg) => cfg.outreach || {};

export function normalizeArticle(raw) {
  const rawTags = raw.tag_list ?? raw.tags ?? [];
  const tags = Array.isArray(rawTags) ? rawTags : String(rawTags).split(",");
  return {
    id: Number(raw.id),
    title: String(raw.title || "").trim(),
    url: raw.url || `https://dev.to${raw.path || ""}`,
    author: (raw.user && raw.user.username) || raw.author || "",
    publishedAt: raw.published_at || raw.publishedAt || null,
    reactions: Number(raw.public_reactions_count ?? raw.reactions ?? 0),
    comments: Number(raw.comments_count ?? raw.comments ?? 0),
    tags: tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean),
  };
}

// Rolling windows: at most maxPerWeek posts in the last 7 days, maxPerDay in the last 24h,
// and at least minGapHours since the previous post.
export function pace(ledger, cfg, now = Date.now()) {
  const o = policy(cfg);
  const maxWeek = o.maxPerWeek ?? 3;
  const maxDay = o.maxPerDay ?? 1;
  const gap = (o.minGapHours ?? 24) * HOUR;
  const posted = (ledger.comments || [])
    .map((c) => ({ at: Date.parse(c.postedAt) }))
    .filter((c) => Number.isFinite(c.at) && c.at <= now)
    .sort((a, b) => b.at - a.at);
  const week = posted.filter((c) => now - c.at < 7 * DAY);
  const day = posted.filter((c) => now - c.at < DAY);
  const last = posted[0] || null;

  const reasons = [];
  if (!o.enabled) reasons.push("outreach disabled");
  if (week.length >= maxWeek) reasons.push(`weekly cap reached (${week.length}/${maxWeek})`);
  if (day.length >= maxDay) reasons.push(`daily cap reached (${day.length}/${maxDay})`);
  if (last && now - last.at < gap) reasons.push(`min gap ${o.minGapHours ?? 24}h not elapsed`);

  const unlocks = [now];
  if (last) unlocks.push(last.at + gap);
  if (week.length >= maxWeek) unlocks.push(week[maxWeek - 1].at + 7 * DAY);
  if (day.length >= maxDay) unlocks.push(day[maxDay - 1].at + DAY);
  return {
    allowed: reasons.length === 0,
    reasons,
    usedWeek: week.length,
    maxPerWeek: maxWeek,
    usedDay: day.length,
    maxPerDay: maxDay,
    lastAt: last ? new Date(last.at).toISOString() : null,
    nextAllowedAt: reasons.length && o.enabled ? new Date(Math.max(...unlocks)).toISOString() : null,
  };
}

export function eligible(article, cfg, ledger, now = Date.now()) {
  const o = policy(cfg);
  const a = normalizeArticle(article);
  const reasons = [];
  if (!o.enabled) reasons.push("outreach disabled");
  if (a.author && o.username && a.author.toLowerCase() === String(o.username).toLowerCase()) reasons.push("own post");
  if ((ledger.comments || []).some((c) => Number(c.articleId) === a.id)) reasons.push("already commented");
  const at = Date.parse(a.publishedAt);
  if (!Number.isFinite(at)) reasons.push("no publish time");
  else {
    const hours = (now - at) / HOUR;
    const minAge = o.minArticleAgeHours ?? 1;
    const maxAge = o.maxArticleAgeDays ?? 7;
    if (hours < minAge) reasons.push(`too fresh (${hours.toFixed(1)}h < ${minAge}h)`);
    if (hours > maxAge * 24) reasons.push(`too old (${(hours / 24).toFixed(1)}d > ${maxAge}d)`);
  }
  if (a.reactions < (o.minReactions ?? 0)) reasons.push(`reactions ${a.reactions} < ${o.minReactions}`);
  if (a.comments > (o.maxComments ?? Infinity)) reasons.push(`thread busy (${a.comments} > ${o.maxComments})`);
  const want = (o.tags || []).map((t) => String(t).toLowerCase());
  if (want.length && !a.tags.some((t) => want.includes(t))) reasons.push("no matching tag");
  return { ok: reasons.length === 0, reasons };
}

// Higher is better: tag overlap, freshness (gone after 48h), light engagement, penalty for crowded threads.
export function score(article, cfg, now = Date.now()) {
  const o = policy(cfg);
  const a = normalizeArticle(article);
  const want = (o.tags || []).map((t) => String(t).toLowerCase());
  const hits = a.tags.filter((t) => want.includes(t)).length;
  const ageH = Math.max(0, (now - Date.parse(a.publishedAt)) / HOUR);
  const freshness = Math.max(0, 48 - ageH) / 6;
  const reactions = Math.min(5, a.reactions / 6);
  const discussion = Math.min(2, a.comments / 5);
  const crowded = a.comments > 20 ? -(a.comments - 20) * 0.5 : 0;
  return Math.round((hits * 3 + freshness + reactions + discussion + crowded) * 100) / 100;
}

export function candidates(articles, cfg, ledger, now = Date.now()) {
  return articles
    .map((raw) => ({ article: normalizeArticle(raw), ...eligible(raw, cfg, ledger, now) }))
    .filter((x) => x.ok)
    .map((x) => ({ ...x.article, score: score(x.article, cfg, now) }))
    .sort((a, b) => b.score - a.score || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export function selfLinks(markdown, cfg) {
  const host = new URL(cfg.siteUrl).host.toLowerCase();
  const urls = String(markdown || "").match(/https?:\/\/[^\s)\]>"']+/gi) || [];
  return urls.filter((u) => {
    try {
      return new URL(u).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }).length;
}

export function checkDraft(markdown, cfg) {
  const o = policy(cfg);
  const text = String(markdown || "").trim();
  const reasons = [];
  if (!o.enabled) reasons.push("outreach disabled");
  const chars = text.length;
  const minChars = o.minChars ?? 180;
  const maxChars = o.maxChars ?? 1400;
  if (chars < minChars) reasons.push(`too short (${chars} < ${minChars})`);
  if (chars > maxChars) reasons.push(`too long (${chars} > ${maxChars})`);
  if (/\bTODO\b|\bTBD\b|\[insert|placeholder/i.test(text)) reasons.push("unfinished placeholder text");
  const links = selfLinks(text, cfg);
  const maxLinks = o.maxSelfLinks ?? 1;
  if (links > maxLinks) reasons.push(`self-links ${links} > ${maxLinks}`);
  return { ok: reasons.length === 0, reasons, chars, selfLinks: links };
}

export function addToLedger(ledger, entry, cfg, now = Date.now()) {
  const p = pace(ledger, cfg, now);
  if (!p.allowed) return { ok: false, reasons: p.reasons, ledger };
  return { ok: true, reasons: [], ledger: { comments: [...(ledger.comments || []), entry] } };
}

export function entryFor(args, body, cfg, now = Date.now()) {
  const text = String(body || "").trim();
  return {
    articleId: Number(args.article),
    articleUrl: String(args.url || ""),
    articleTitle: String(args.title || ""),
    author: String(args.author || ""),
    commentId: String(args.comment || ""),
    postedAt: new Date(now).toISOString(),
    chars: text.length,
    selfLinks: selfLinks(text, cfg),
    sha256: createHash("sha256").update(text).digest("hex").slice(0, 16),
    excerpt: text.replace(/\s+/g, " ").slice(0, 160),
  };
}

function parseArgs(argv) {
  const out = { _: [] };
  for (const a of argv) {
    const m = /^--([^=]+)=(.*)$/.exec(a);
    if (m) out[m[1]] = m[2];
    else if (a.startsWith("--")) out[a.slice(2)] = true;
    else out._.push(a);
  }
  return out;
}

const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);

async function fetchTag(tag) {
  const res = await fetch(`https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&top=7&per_page=30`, {
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`dev.to tag=${tag}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const cfg = readJson(path.join(ROOT, "config.json"), {});
  const ledgerFile = path.join(ROOT, policy(cfg).ledger || "outreach.json");
  const ledger = readJson(ledgerFile, { comments: [] });
  const now = Date.now();

  if (cmd === "status") {
    console.log(JSON.stringify({ now: new Date(now).toISOString(), ledger: ledgerFile, ...pace(ledger, cfg, now), comments: (ledger.comments || []).length }, null, 2));
    return;
  }

  if (cmd === "candidates") {
    const tags = args.tag ? [args.tag] : policy(cfg).tags || [];
    const seen = new Map();
    for (const tag of tags) {
      for (const raw of await fetchTag(tag)) if (!seen.has(Number(raw.id))) seen.set(Number(raw.id), raw);
    }
    const list = candidates([...seen.values()], cfg, ledger, now);
    const limit = Number(args.limit || 10);
    const top = list.slice(0, limit);
    if (args.json) {
      console.log(JSON.stringify({ fetched: seen.size, eligible: list.length, now: new Date(now).toISOString(), candidates: top }, null, 2));
      return;
    }
    console.log(`fetched ${seen.size} articles from tags [${tags.join(", ")}], ${list.length} eligible (caps: ${JSON.stringify({ perWeek: policy(cfg).maxPerWeek, perDay: policy(cfg).maxPerDay, gapH: policy(cfg).minGapHours })})`);
    for (const c of top) {
      const ageH = ((now - Date.parse(c.publishedAt)) / HOUR).toFixed(1);
      console.log(`${String(c.score).padStart(5)} | ${c.id} | ${ageH}h | re ${c.reactions} | c ${c.comments} | @${c.author} | ${c.title.slice(0, 90)}\n      ${c.url}`);
    }
    return;
  }

  if (cmd === "draft-check") {
    if (!args.file) throw new Error("--file=<path> required");
    const body = readFileSync(args.file, "utf8");
    const check = checkDraft(body, cfg);
    console.log(JSON.stringify(check, null, 2));
    if (!check.ok) process.exitCode = 1;
    return;
  }

  if (cmd === "record") {
    if (!args.file) throw new Error("--file=<body path> required");
    if (!args.article || !args.url || !args.comment) throw new Error("--article, --url and --comment are required");
    const body = readFileSync(args.file, "utf8");
    const check = checkDraft(body, cfg);
    if (!check.ok) throw new Error(`draft rejected: ${check.reasons.join("; ")}`);
    if ((ledger.comments || []).some((c) => Number(c.articleId) === Number(args.article))) throw new Error(`article ${args.article} already in ledger`);
    const entry = entryFor(args, body, cfg, now);
    const res = addToLedger(ledger, entry, cfg, now);
    if (!res.ok) throw new Error(`pace blocked: ${res.reasons.join("; ")}`);
    writeFileSync(ledgerFile, `${JSON.stringify(res.ledger, null, 2)}\n`);
    console.log(JSON.stringify({ recorded: entry, pace: pace(res.ledger, cfg, now) }, null, 2));
    return;
  }

  throw new Error(`unknown command: ${cmd || "(none)"} — use status | candidates | draft-check | record`);
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (invokedDirectly) {
  main().catch((e) => {
    console.error("[outreach]", e.message);
    process.exit(1);
  });
}
