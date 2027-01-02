// Neutral, channel-agnostic UTM attribution.
// Single source of truth: config.json -> attribution { medium, campaign, channels }.
//
// Rules:
//   utm_source   = the channel that sent the click (devto / github / site / store / ...), never a product line
//   utm_medium   = config.attribution.medium (default "referral")
//   utm_campaign = config.attribution.campaign (neutral project slug, identical on every channel)
//   utm_content  = optional placement id (article-<id>, readme, archive-<date>, ...)
// Because only utm_content changes per placement and only utm_source per channel, one schema works for
// every distribution channel and any project can reuse it with its own neutral campaign slug.

export const CTA_MARKER = "<!-- asb-cta:v1 -->";

export function attribution(cfg) {
  const a = cfg?.attribution || {};
  return {
    medium: a.medium || "referral",
    campaign: a.campaign || cfg?.slug || "",
    channels: a.channels || {},
  };
}

export function utmUrl(url, cfg, { source, content, medium, campaign } = {}) {
  if (!url) return url;
  let u;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  const a = attribution(cfg);
  const src = (source && (a.channels[source] || source)) || "";
  if (src) u.searchParams.set("utm_source", src);
  u.searchParams.set("utm_medium", medium || a.medium);
  const camp = campaign || a.campaign;
  if (camp) u.searchParams.set("utm_campaign", camp);
  if (content) u.searchParams.set("utm_content", content);
  return u.toString();
}

// Hosts that belong to this project: the site and every product-line URL.
export function ownHosts(cfg) {
  const hosts = new Set();
  for (const raw of [cfg?.siteUrl, ...((cfg?.productLine || []).map((p) => p.url))]) {
    try {
      hosts.add(new URL(raw).host.toLowerCase());
    } catch {
      /* ignore malformed or empty entries */
    }
  }
  return hosts;
}

export function isOwnUrl(url, cfg, hosts = ownHosts(cfg)) {
  try {
    return hosts.has(new URL(url).host.toLowerCase());
  } catch {
    return false;
  }
}

// Rewrite every link that points at this project (site or product line) so it carries the neutral UTM
// parameters. Third-party links (sources, docs, npm, GitHub repos of others) are left untouched.
export function attributeMarkdown(markdown, cfg, opts = {}) {
  const hosts = ownHosts(cfg);
  return String(markdown || "").replace(/https?:\/\/[^\s<>"'`)\]]+/g, (raw) => {
    const core = raw.replace(/[.,;:]+$/, "");
    const tail = raw.slice(core.length);
    if (!isOwnUrl(core, cfg, hosts)) return raw;
    return utmUrl(core, cfg, opts) + tail;
  });
}

// Fixed conversion block used at the end of articles: free sample + paid support + archive, all
// generated from config.productLine so names, URLs and prices never drift from the shop config.
export function ctaMarkdown(cfg, { source, content, medium } = {}) {
  const pick = (role) => (cfg?.productLine || []).find((p) => p.role === role);
  const link = (p) => {
    const label = String(p.name || "").replace(/^.*?—\s*/, "") || p.slug || p.id;
    return `[${label}](${utmUrl(p.url, cfg, { source, content, medium })})`;
  };
  const rows = [];
  const sample = pick("sample");
  const deployFree = pick("deploy_free");
  const primary = pick("primary");
  const archive = pick("archive");
  const deploy = pick("deploy");
  const freeRecipes = (cfg?.deploy?.freeRecipeIds || []).length;
  const proRecipes = (cfg?.deploy?.proRecipeIds || []).length;
  if (sample) rows.push(`**Free sample (no purchase):** ${link(sample)}`);
  if (deployFree) rows.push(`**Free deploy starter — one-command MCP setup (${freeRecipes || "starter"} recipes):** ${link(deployFree)}`);
  if (primary) rows.push(`**Tip the run (optional — unlocks nothing; pay what you want, from $${cfg?.price?.minUsd ?? primary.priceUsd}):** ${link(primary)}`);
  if (archive) rows.push(`**Archive & Data Pack ($${archive.priceUsd}):** ${link(archive)}`);
  if (deploy) rows.push(`**Deploy Kit — free \`doctor\` finds the problem; the kit's \`SOLUTIONS.md\` + one-click \`preflight\`/\`fix\`/\`up\` scripts and ${proRecipes || "the"} integration recipes solve it ($${deploy.priceUsd}):** ${link(deploy)}`);
  if (!rows.length) return "";
  return `${CTA_MARKER}\n${rows.join("  \n")}`;
}

// Append the conversion block once; when the config changes (new SKU, new price) the trailing block is
// replaced in place, so re-running over an existing article stays idempotent and never stacks duplicates.
export function ensureCta(markdown, cfg, opts = {}) {
  const md = String(markdown || "").trimEnd();
  const block = ctaMarkdown(cfg, opts);
  if (md.includes(CTA_MARKER)) {
    if (!block) return md + "\n";
    const head = md.slice(0, md.indexOf(CTA_MARKER)).replace(/\n*---\s*$/, "").trimEnd();
    return `${head}\n\n---\n\n${block}\n`;
  }
  if (!block) return md + "\n";
  return `${md}\n\n---\n\n${block}\n`;
}
