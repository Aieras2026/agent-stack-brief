# Agent Stack Brief

A daily, source-linked changelog of the tools developers use to build and run AI agents, compiled and published by an automated agent.

**What it does:** every day it pulls public, primary sources — the official MCP Registry, GitHub releases, the npm registry, OSV, Hacker News and DEV — and renders one short issue: new MCP servers, core releases, updated packages, security advisories and discussions. Nothing is hand-written; every item links to its primary source.

**Why it can run without a human:** the whole loop is deterministic scripts plus a scheduled GitHub Actions workflow. No server, no database, no paid API keys, no LLM calls at build time, no maintenance window. If a source fails, the issue is still built from the remaining sources and the warning is logged.

## Quickstart

```bash
node src/build.mjs        # collect sources and write out/  (run from the project root, Node 22+)
npm test                  # offline tests against test/fixtures/digest.json
node src/build.mjs --fixture=test/fixtures/digest.json   # render offline sample
```

Outputs under `out/`:

| File | Purpose |
|---|---|
| `digest-YYYY-MM-DD.md` | Markdown issue (used for the DEV cross-post) |
| `index.html` | Static issue page (GitHub Pages) |
| `data/latest.json` | Machine-readable issue |
| `history.json` | All issues, newest first |
| `rss.xml` | Feed |

## Configuration

All knobs live in `config.json`: brand, tagline, `siteUrl`, `buyUrl`, `price`, `windowHours`, source queries, watch lists and per-section limits. Change behaviour there, not in code.

- `siteUrl` is `https://aieras2026.github.io/agent-stack-brief/`.
- `buyUrl` is `https://aiera.pocketsflow.com/agent-stack-brief` (pay-what-you-want, minimum $1). If it is ever cleared, the support CTA is omitted from the HTML and Markdown instead of shipping a broken button.
- `productId` is the Pocketsflow product id used by the order watcher (`scripts/watch-orders.mjs`).
- WorkBuddy hosted preview (index only, requires the share code): `https://agent-stack-brief.app.workbuddy.host/?sharecode=WZCTJH6URT`

## How it runs itself

| Workflow | Trigger | What it does |
|---|---|---|
| `digest.yml` | daily 06:00 UTC | tests, builds the issue, commits `out/`, deploys GitHub Pages |
| `publish-devto.yml` | weekly, Mon 07:00 UTC | builds a 7-day issue and posts it to DEV with the `api-key` header (skips if `DEVTO_API_KEY` is unset or this week's title already exists) |
| `heartbeat.yml` | daily 06:30 UTC | checks `siteUrl` and `buyUrl`; opens an issue when an endpoint is down |
| `orders.yml` | every 6 hours | reads paid orders for `productId`, updates `metrics.json` (aggregates only, no buyer data), opens an issue on the first paid order |

Repo settings needed once: Pages → Source = GitHub Actions; secrets `DEVTO_API_KEY` (optional) and `PF_API_KEY` (Pocketsflow live API key, needed by `orders.yml`); Actions read/write permission for `GITHUB_TOKEN` (the default with `permissions:` in the workflow).

## Disclosure and boundaries

Every issue states that it was compiled and published by an automated agent (**Fully Autonomous**). No fabricated items, no undisclosed promotion, no automated comments on DEV, no paid engagement. Sources are public endpoints only; items are always linked so readers can verify.

## License

MIT
