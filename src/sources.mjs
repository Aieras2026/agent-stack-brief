const UA = "agent-stack-brief/0.1";

async function getJson(url, opts = {}) {
  const { timeout = 12000, ...rest } = opts;
  const res = await fetch(url, {
    ...rest,
    signal: AbortSignal.timeout(timeout),
    headers: { "user-agent": UA, ...(rest.headers || {}) },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${new URL(url).host}`);
  return res.json();
}

const clean = (s = "", max = 220) => {
  const t = String(s).replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  const base = sp > max * 0.6 ? cut.slice(0, sp) : cut;
  return `${base.replace(/[,.;:\s]+$/, "")}…`;
};

// Listing endpoints are asked for a fixed page size (MCP 100, npm 50, DEV 20). A 200 that
// returns far fewer rows than that means the upstream API changed shape or is degraded, so
// it is reported as a warning and shows up in the issue's Coverage note instead of passing as a quiet day.
const MIN_ROWS = { mcp: 10, npm: 5, devto: 3 };

export function thinRows(got, min) {
  return got < min ? `only ${got} row${got === 1 ? "" : "s"} returned, expected at least ${min}` : "";
}

export async function mcpRegistry(cfg, since) {
  const j = await getJson("https://registry.modelcontextprotocol.io/v0.1/servers?limit=100");
  const raw = (j.servers || []).length;
  const warnings = [];
  const thin = thinRows(raw, MIN_ROWS.mcp);
  if (thin) warnings.push(thin);
  const items = (j.servers || [])
    .map((s) => {
      const meta = s._meta?.["io.modelcontextprotocol.registry/official"] || {};
      const first = s.server?.remotes?.[0];
      const pkg = s.server?.packages?.[0];
      return {
        name: s.server?.name || "",
        title: clean(s.server?.title || s.server?.name || "", 80),
        description: clean(s.server?.description || "", 200),
        version: s.server?.version || "",
        transport: first?.type || (pkg ? pkg.registryType || "package" : ""),
        publishedAt: meta.publishedAt || meta.updatedAt || "",
      };
    })
    .filter((x) => x.name && Date.parse(x.publishedAt) >= since)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const latestByName = new Map();
  for (const x of items) if (!latestByName.has(x.name)) latestByName.set(x.name, x);
  const perPrefix = new Map();
  const diverse = [];
  for (const x of latestByName.values()) {
    const prefix = x.name.includes("/") ? x.name.split("/")[0] : x.name;
    const used = perPrefix.get(prefix) || 0;
    if (used >= cfg.limits.mcpPerPublisher) continue;
    perPrefix.set(prefix, used + 1);
    diverse.push(x);
  }
  return { items: diverse.slice(0, cfg.limits.mcp), warnings };
}

export async function npmUpdates(cfg, since) {
  const url = `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(cfg.npmSearchText)}&size=50`;
  const j = await getJson(url);
  const raw = (j.objects || []).length;
  const warnings = [];
  const thin = thinRows(raw, MIN_ROWS.npm);
  if (thin) warnings.push(thin);
  const items = (j.objects || [])
    .map((o) => ({
      name: o.package?.name || "",
      version: o.package?.version || "",
      description: clean(o.package?.description || "", 140),
      updated: o.package?.date || o.updated || "",
      weekly: o.downloads?.weekly ?? 0,
      url: o.package?.links?.npm || `https://www.npmjs.com/package/${o.package?.name || ""}`,
    }))
    .filter((x) => x.name && Date.parse(x.updated) >= since)
    .sort((a, b) => b.weekly - a.weekly);
  return { items: items.slice(0, cfg.limits.npm), warnings };
}

export async function githubReleases(cfg, since) {
  const token = process.env.GITHUB_TOKEN;
  const headers = {
    accept: "application/vnd.github+json",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const items = [];
  const warnings = [];
  await Promise.all(
    cfg.watchRepos.map(async (repo) => {
      try {
        const rels = await getJson(`https://api.github.com/repos/${repo}/releases?per_page=5`, { headers });
        const fresh = (rels || []).filter(
          (r) => r && !r.draft && r.published_at && Date.parse(r.published_at) >= since,
        );
        if (fresh.length) {
          const r = fresh[0];
          items.push({
            repo,
            tag: r.tag_name,
            name: clean(r.name || r.tag_name, 80),
            url: r.html_url,
            publishedAt: r.published_at,
            prerelease: !!r.prerelease,
          });
        }
      } catch (e) {
        warnings.push(`${repo}: ${e.message}`);
      }
    }),
  );
  items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return { items: items.slice(0, cfg.limits.gh), warnings };
}

const HN_RELEVANT = /mcp|model.?context|agent|claude|codex|cursor|llm/i;

export async function hnStories(cfg, since) {
  const q = encodeURIComponent(cfg.hnQuery);
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${q}&tags=story&numericFilters=created_at_i>${Math.floor(since / 1000)}&hitsPerPage=40`;
  const j = await getJson(url);
  const items = (j.hits || [])
    .filter((h) => (h.points || 0) >= cfg.hnMinPoints)
    .filter((h) => HN_RELEVANT.test(`${h.title || ""} ${h.url || ""}`))
    .map((h) => ({
      title: clean(h.title || "", 120),
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      points: h.points || 0,
      comments: h.num_comments || 0,
      hnUrl: `https://news.ycombinator.com/item?id=${h.objectID}`,
      createdAt: h.created_at,
    }))
    .sort((a, b) => b.points - a.points);
  return { items: items.slice(0, cfg.limits.hn), warnings: [] };
}

export async function osvAdvisories(cfg, since) {
  const seen = new Map();
  const warnings = [];
  await Promise.all(
    cfg.osvTargets.map(async (target) => {
      try {
        const j = await getJson("https://api.osv.dev/v1/query", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ package: target }),
        });
        for (const v of j.vulns || []) {
          if (seen.has(v.id)) continue;
          const published = v.published || v.modified || "";
          if (Date.parse(published) < since) continue;
          seen.set(v.id, {
            id: v.id,
            summary: clean(v.summary || v.details || "", 160),
            package: target.name,
            ecosystem: target.ecosystem,
            published,
            url: `https://osv.dev/vulnerability/${v.id}`,
          });
        }
      } catch (e) {
        warnings.push(`${target.name}: ${e.message}`);
      }
    }),
  );
  const items = [...seen.values()].sort((a, b) => Date.parse(b.published) - Date.parse(a.published));
  return { items: items.slice(0, cfg.limits.osv), warnings };
}

export async function devtoTop(cfg, since) {
  const tag = (cfg.devtoTags || [])[0] || "mcp";
  const j = await getJson(`https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&top=7&per_page=20`);
  const raw = (j || []).length;
  const warnings = [];
  const thin = thinRows(raw, MIN_ROWS.devto);
  if (thin) warnings.push(thin);
  const items = (j || [])
    .map((a) => ({
      title: clean(a.title || "", 120),
      url: a.url,
      author: a.user?.name || a.user?.username || "",
      reactions: a.positive_reactions_count || 0,
      comments: a.comments_count || 0,
      publishedAt: a.published_at || a.published_timestamp || "",
    }))
    .filter((a) => Date.parse(a.publishedAt) >= since)
    .sort((a, b) => b.reactions - a.reactions);
  return { items: items.slice(0, cfg.limits.devto), warnings };
}

export async function collectAll(cfg, since, now = Date.now()) {
  const sources = { mcp: mcpRegistry, npm: npmUpdates, gh: githubReleases, hn: hnStories, osv: osvAdvisories, devto: devtoTop };
  const keys = Object.keys(sources);
  const settled = await Promise.all(
    keys.map((k) =>
      sources[k](cfg, since).catch((e) => ({ items: [], warnings: [e.message] })),
    ),
  );
  const sections = {};
  keys.forEach((k, i) => (sections[k] = settled[i]));
  return {
    brand: cfg.brand,
    generatedAt: new Date(now).toISOString(),
    window: { since: new Date(since).toISOString(), until: new Date(now).toISOString() },
    sections,
  };
}
