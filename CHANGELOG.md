# Changelog — Agent Stack Brief

Product changelog for everything this repository ships: the daily brief and site, the Support & Kit
bundle, the Archive & Data Pack, the free Deploy Starter and the paid Deploy Kit. The delivered
files carry their own version records as well: the CLI in `CHANGELOG.md` (npm `agent-stack-deploy`)
and the integration kit in `kit/CHANGELOG.md`.

Versions follow the bundle version (`config.json → deploy.kitVersion`, `kit/VERSION`, CLI
`package.json`). Dates are UTC.

## [Unreleased]

### Planned for 0.6.0 — storefront closed while we polish

- Buyer-value page: what the paid pack finds, what it solves, how much time it saves and why it is
  worth paying — each claim tied to a command and a reproducible measurement, not adjectives.
- Release gate in CI: `npm test` (unit + destructive), `npm run pack:all`, `node scripts/check-product.mjs`
  (33 local checks) and `--live` (69 checks) must be green before any bundle is uploaded or any SKU is republished.
- Every release ships its changelog entry here, in `kit/CHANGELOG.md`, in the CLI `CHANGELOG.md`
  and on the storefront ("What's new").

## [0.5.3] - 2027-01-02

### Added
- Measured onboarding time (v0.6 item P1 "saves time"): `agent-stack-deploy@0.5.3` ships
  `scripts/time-onboarding.mjs` (`npm run time:onboarding`), which times the same servers three
  ways in fresh project folders with an empty npm cache per mode — by hand (`npm view` → write
  `.mcp.json` → handshake), free CLI (`add` + `verify`), Deploy Kit (`up.mjs` one command).
- Published numbers (3 runs, cold = empty cache, warm = median of runs 2–3): 3 starter servers
  38.3s / 11.7s by hand, 34.8s / 7.6s free CLI, 26.6s / 4.4s `up.mjs`; brave-search + firecrawl
  (placeholder keys, handshake only) 29.0s / 7.8s by hand vs 17.5s / 4.3s `up.mjs`.
- Failure-path measurement: `up.mjs --only=postgres,slack` with an unreachable database and a bad
  Slack token — 4.5s, exit 1, both entries rolled back, no config file left behind.
- `kit/README.md` and `/deploy-kit.html` now show that table with its method, the public rerun
  command and what the stopwatch does not count (the manual column is a lower bound).

### Changed
- `config.json → deploy.timing` is the single source for the numbers; `check-product` fails if the
  kit README stops matching it, and a render test fails if the page drops a value or the caveat.
- Deploy Starter and Deploy Kit rebuilt with CLI 0.5.3; sales stay paused while v0.6 is finished.

## [0.5.2] - 2027-01-02

### Fixed — technical re-check of the paid pack against npm and a second OS
- `up.mjs` rollback: a failed handshake restores the previous entry (or removes a new one) and
  exits 1 instead of 0; `--keep-failed` keeps the entry when you want to inspect it.
- Windows: a client config that starts a server with `command: "node"` no longer fails its
  handshake because `node` was rewritten to a non-existent `node.cmd`.
- Client configs are written atomically (temp file + rename).
- Runtime honesty: Node 22.23.4 is the tested runtime (CLI test suite on Windows 11 and Ubuntu
  22.04); upstream `engines.node` is recorded per recipe (four reference servers >=24, dbhub
  >=22.5.0, firecrawl >=22.18.0) and shown at preflight / up time.
- Credits: mcp-remote → punkpeye/mcp-remote; the four reference servers are in an
  MIT → Apache-2.0 transition.

### Added
- `scripts/test-kit.mjs` (in `npm run gate`): unpacks the shipped kit zip and proves rollback,
  exit codes, `--no-verify`, `--keep-failed` and preflight's node fields without network.
- `check-product`: `live.npm-engines` (recipe node == npm engines of the pinned version) and
  `kit.credits` (each integration recipe's package + upstream repo named in CREDITS-KIT.md).

## [0.5.1] - 2027-01-02

### Added
- CLI `doctor --report[=<file>]` (npm `agent-stack-deploy@0.5.1`): writes the full diagnosis —
  clients, issues with code/severity/fixable, `--live` handshake results, summary — to JSON for
  sharing or archiving. Config paths and env var names only; a test asserts no env value leaks.

### Changed
- With the storefront closed, CLI output no longer links a paused checkout: the kit offer, the
  after-value line and the unknown-recipe hint point at `/updates.html` (same neutral UTM) and
  quote no price. `STORE_OPEN` in the CLI's `src/links.mjs` is the single switch.
- Starter zip and Deploy Kit rebuilt with CLI 0.5.1 (kit content unchanged); `updates.html`
  records the release.

## [0.5.0] - 2027-01-02

### Added
- `/updates.html`: the iteration brief (data-driven from `updates.json`), linked from every page,
  `sitemap.xml` and `llms.txt`.
- `npm run check:product`: 33 local checks (bundles, kit snapshot, versions, recipe boundaries,
  copy, UTM tags, SKU config) and 69 live checks with `--live` (store price, name, attached file
  sha256 vs `dist/`, store copy scan, page availability, npm pin and deprecation audit).
- `scripts/check-product.mjs --live` fails unless every SKU is unpublished while sales are closed.

### Changed
- Deploy Kit: 5 integration recipes — postgres (DBHub), slack (slack-mcp-server), brave-search
  (official Brave server), firecrawl, mcp-remote — replacing the archived GitHub recipe; SOLUTIONS.md,
  CREDITS-KIT.md and README rewritten for the 5 integrations and measured handshakes.
- Free Deploy Starter and Deploy Kit now ship the same CLI and kit version, 0.5.0; starter pins
  filesystem 3.0.0, memory 2.2.5, context7 4.9.22.
- Recipe lists, measured tool counts and prices are driven from `config.json`
  (`deploy.freeRecipeIds`, `proRecipeIds`, `measured`); the site no longer hardcodes "12 recipes".
- Support & Kit bundle rebuilt from the repository on every release (90 files).

### Removed
- Four upstream packages that were archived (`server-github`, `server-postgres`, `server-slack`,
  `server-brave-search`); the summed "12 recipes, $9" label.

## Earlier builds (2026-12-28 → 2026-12-31)

- Daily brief, archive, monthly rollups, RSS, signals, `llms.txt` and GoatCounter-based analytics.
- Support & Kit (pay-what-you-want from $1), Archive & Data Pack ($5), Free Sample, Deploy Starter
  and Deploy Kit ($9) created on Pocketsflow.
- `agent-stack-deploy` CLI first published to npm (0.1.0 → 0.4.0; see the CLI changelog).
