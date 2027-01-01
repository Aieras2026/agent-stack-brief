#!/usr/bin/env node
// Cross-post A-line dev.to articles to the Hashnode publication through its GraphQL API.
//
// Credential (never committed): .workbuddy/hashnode.txt, lines "token: <Personal Access Token>"
// (a bare single-line token works too). Optional "host: aieras.hashnode.dev" selects the publication
// when the token can see more than one.
//
// Usage:
//   node scripts/hashnode-sync.mjs --check               # verify the token and list publications
//   node scripts/hashnode-sync.mjs                       # dry run: show what would be published
//   node scripts/hashnode-sync.mjs --apply               # publish missing A-line articles
//   node scripts/hashnode-sync.mjs --ids=5409505 --apply # only these dev.to article ids
//   node scripts/hashnode-sync.mjs --draft --apply       # create drafts instead of publishing
//
// The endpoint is gql-beta.hashnode.com (gql.hashnode.com was retired to a 301 in Dec 2026; the API
// now needs a Pro publication — a free-plan token will be rejected by the server, which this script
// reports verbatim instead of retrying blindly). Links inside the copied body keep the neutral UTM
// schema from config.attribution, only utm_source/utm_content change (article-<id>).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attributeMarkdown } from "../src/attribution.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GQL = process.env.HASHNODE_GQL || "https://gql-beta.hashnode.com/";
const CRED = path.join(ROOT, ".workbuddy", "hashnode.txt");

export function parseCredential(text) {
  const out = {};
  for (const line of String(text || "").split(/\r?\n/)) {
    const m = line.match(/^\s*(token|host|publicationId)\s*:\s*(.+?)\s*$/i);
    if (m) out[m[1].toLowerCase() === "publicationid" ? "publicationId" : m[1].toLowerCase()] = m[2];
    else if (line.trim() && !out.token) out.token = line.trim();
  }
  return out;
}

export function tagInputs(tagList) {
  const list = Array.isArray(tagList) ? tagList : String(tagList || "").split(/[,\s]+/);
  return list
    .map((t) => String(t || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""))
    .filter(Boolean)
    .slice(0, 5)
    .map((slug) => ({ slug, name: slug }));
}

// Build the publishPost input for one dev.to article: title/subtitle/tags from the article itself,
// body with every own-site link re-attributed to hashnode (utm_content=article-<id>), and the dev.to
// URL as originalArticleURL so Hashnode sets the canonical to the original post.
export function buildPublishInput(cfg, art, publicationId) {
  const id = art.id;
  const devtoUrl = art.url || `https://dev.to/ai-era/${art.slug}-${id}`;
  const body = attributeMarkdown(art.body_markdown || "", cfg, {
    source: "hashnode",
    content: `article-${id}`,
  });
  const input = {
    publicationId,
    title: art.title,
    subtitle: String(art.description || "").slice(0, 150),
    contentMarkdown: body,
    slug: art.slug,
    tags: tagInputs(art.tag_list),
    originalArticleURL: devtoUrl,
  };
  return input;
}

async function gql(query, variables, token, mode = "raw") {
  const headers = { "Content-Type": "application/json", "User-Agent": "agent-stack-brief-hashnode-sync" };
  if (token) headers.Authorization = mode === "bearer" ? `Bearer ${token}` : token;
  const res = await fetch(GQL, { method: "POST", headers, body: JSON.stringify({ query, variables }) });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Hashnode returned non-JSON (${res.status}): ${text.slice(0, 200)}`);
  }
  if (res.status === 401 || /UNAUTHENTICATED|UNAUTHORIZED/i.test(JSON.stringify(json.errors || ""))) {
    const err = new Error(`auth failed (${res.status}) ${JSON.stringify(json.errors || {}).slice(0, 300)}`);
    err.auth = true;
    throw err;
  }
  if (json.errors && json.errors.length) {
    throw new Error(`GraphQL error: ${JSON.stringify(json.errors).slice(0, 500)}`);
  }
  return json.data;
}

async function authed(query, variables, token) {
  try {
    return await gql(query, variables, token, "raw");
  } catch (e) {
    if (e.auth) return await gql(query, variables, token, "bearer");
    throw e;
  }
}

const ME_QUERY = `
  query Me {
    me {
      id
      username
      name
      publications(first: 20) {
        edges { node { id title url } }
      }
    }
  }
`;

const PUBLICATION_POSTS = `
  query PubPosts($id: ObjectId!) {
    publication(id: $id) {
      id title url
      posts(first: 50) { edges { node { id slug title canonicalUrl } } }
    }
  }
`;

const PUBLISH = `
  mutation Publish($input: PublishPostInput!) {
    publishPost(input: $input) { post { id slug url canonicalUrl publishedAt } }
  }
`;

const CREATE_DRAFT = `
  mutation Draft($input: CreateDraftInput!) {
    createDraft(input: $input) { draft { id slug title } }
  }
`;

async function fetchDevtoArticle(id) {
  const keyPath = path.join(ROOT, ".workbuddy", "devto_key.txt");
  const key = fs.existsSync(keyPath) ? fs.readFileSync(keyPath, "utf8").trim() : "";
  const res = await fetch(`https://dev.to/api/articles/${id}`, {
    headers: { "User-Agent": "agent-stack-brief-hashnode-sync", ...(key ? { "api-key": key } : {}) },
  });
  if (!res.ok) throw new Error(`dev.to article ${id} -> HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const argv = process.argv.slice(2);
  const flag = (name) => argv.includes(`--${name}`);
  const opt = (name, dflt = "") => {
    const hit = argv.find((a) => a.startsWith(`--${name}=`));
    return hit ? hit.slice(name.length + 3) : dflt;
  };
  if (!fs.existsSync(CRED)) {
    console.error(`missing credential: ${path.relative(ROOT, CRED)} (line "token: <PAT>")`);
    process.exit(2);
  }
  const cred = parseCredential(fs.readFileSync(CRED, "utf8"));
  if (!cred.token) {
    console.error("no token found in .workbuddy/hashnode.txt");
    process.exit(2);
  }
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));

  const me = (await authed(ME_QUERY, {}, cred.token)).me;
  const pubs = (me.publications?.edges || []).map((e) => e.node);
  console.log(`token ok: ${me.name || me.username} (@${me.username}) | publications: ${pubs.length}`);
  for (const p of pubs) console.log(`  - ${p.id} ${p.title} ${p.url}`);
  if (flag("check")) return;

  const pub =
    pubs.find((p) => (cred.publicationId && p.id === cred.publicationId) || (cred.host && p.url && p.url.includes(cred.host))) ||
    pubs[0];
  if (!pub) throw new Error("no publication visible to this token (create one or check the token scope)");

  const ids = (opt("ids") || (cfg.devtoCompare?.aLine || []).join(","))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const existing = (await authed(PUBLICATION_POSTS, { id: pub.id }, cred.token)).publication.posts.edges.map((e) => e.node);
  const seen = new Set(existing.flatMap((p) => [p.slug, p.title]));
  console.log(`publication: ${pub.title} (${pub.url}) | existing posts: ${existing.length} | ids: ${ids.join(", ")}`);

  const results = [];
  for (const id of ids) {
    const art = await fetchDevtoArticle(id);
    const input = buildPublishInput(cfg, art, pub.id);
    if (seen.has(input.slug) || seen.has(input.title)) {
      console.log(`= ${id} already on Hashnode: ${input.slug}`);
      results.push({ id, status: "exists", slug: input.slug });
      continue;
    }
    const own = (input.contentMarkdown.match(new RegExp(`https://[^\\s)]*utm_source=hashnode`, "g")) || []).length;
    console.log(`+ ${id} ${input.title.slice(0, 70)} | tags ${input.tags.map((t) => t.slug).join(",")} | hashnode links ${own}`);
    if (!flag("apply")) {
      results.push({ id, status: "would-publish", slug: input.slug });
      continue;
    }
    const data = flag("draft")
      ? await authed(CREATE_DRAFT, { input }, cred.token)
      : await authed(PUBLISH, { input }, cred.token);
    const out = data.publishPost?.post || data.createDraft?.draft;
    console.log(`  -> ${flag("draft") ? "draft" : "published"} ${out?.url || out?.id || JSON.stringify(data).slice(0, 200)}`);
    results.push({ id, status: flag("draft") ? "draft" : "published", slug: input.slug, url: out?.url || null, id: out?.id || null });
  }
  const outFile = path.join(ROOT, ".workbuddy", "tmp", "hashnode-sync.json");
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify({ at: new Date().toISOString(), publication: pub, results }, null, 2));
  console.log(`wrote ${path.relative(ROOT, outFile)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error("ERROR:", e.message);
    process.exit(1);
  });
}
