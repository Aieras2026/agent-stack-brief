// End-to-end smoke for the paid Deploy Kit scripts, run against the zip that is actually shipped
// (dist/agent-stack-deploy-kit.zip). No network: a fixture recipe whose command exits immediately
// stands in for a server that fails its handshake.
//
//   node scripts/test-kit.mjs
//
// Asserts: a failed handshake rolls the server back (new file removed / previous entry restored),
// the exit code is 1 (not 0), --keep-failed keeps it, --no-verify writes it and exits 0, and
// preflight --json reports the declared Node engines of the five integration recipes.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readZip } from "./zip.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const zipFile = path.join(root, "dist", "agent-stack-deploy-kit.zip");
if (!existsSync(zipFile)) {
  console.error(`FAIL test-kit: ${path.relative(root, zipFile)} is missing — build it first: node .workbuddy/kit-src/build-kit.mjs`);
  process.exit(1);
}

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const work = mkdtempSync(path.join(os.tmpdir(), "asd-kit-smoke-"));
const pack = path.join(work, "pack");
for (const [name, buf] of readZip(zipFile)) {
  const rel = name.replace(/^agent-stack-deploy-kit\//, "");
  if (!rel || rel.startsWith("..")) continue;
  const dest = path.join(pack, rel);
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
}

// A recipe that always exits 3 before answering initialize → verifyServer fails.
const BROKEN = {
  id: "zz-broken",
  title: "Broken fixture",
  summary: "test fixture: exits before answering the handshake",
  tier: "pro",
  command: "node",
  args: ["-e", "process.exit(3)"],
  inputs: [],
  credit: { project: "fixture", authors: "test", license: "MIT", repo: "https://example.invalid" },
};
writeFileSync(path.join(pack, "kit", "recipes", "zz-broken.json"), JSON.stringify(BROKEN, null, 2) + "\n");

const env = { ...process.env, AGENT_STACK_KIT: "" };
const up = (proj, extra = []) => spawnSync(process.execPath, [path.join(pack, "kit", "scripts", "up.mjs"), "--client=claude", "--cwd", proj, ...extra], { encoding: "utf8", timeout: 60000, env });
const projDir = (name) => {
  const d = path.join(work, name);
  mkdirSync(d, { recursive: true });
  return d;
};

try {
  // A) new config file, the only server fails → exit 1, nothing left behind
  {
    const d = projDir("a");
    const r = up(d, ["--only=zz-broken"]);
    const out = r.stdout + r.stderr;
    check("A1 failed handshake exits 1 (not 0)", r.status === 1, `status=${r.status}`);
    check("A2 says it rolled back", /rolled back 1 server\(s\).*zz-broken/.test(out));
    check("A3 a config created by the run is removed", !existsSync(path.join(d, ".mcp.json")));
  }
  // B) existing config with an unrelated server → that server survives untouched, no zz-broken
  {
    const d = projDir("b");
    const before = JSON.stringify({ mcpServers: { keep: { command: "node", args: ["keep.js"] } }, note: "top-level kept" }, null, 2) + "\n";
    writeFileSync(path.join(d, ".mcp.json"), before);
    const r = up(d, ["--only=zz-broken"]);
    const out = JSON.parse(readFileSync(path.join(d, ".mcp.json"), "utf8"));
    check("B1 existing config: exit 1", r.status === 1, `status=${r.status}`);
    check("B2 existing config: unrelated server and top-level key untouched", out.mcpServers.keep.command === "node" && out.note === "top-level kept" && out.mcpServers["zz-broken"] === undefined);
    check("B3 backup file was written before the change", /backup: .*\.bak-/.test(r.stdout));
  }
  // C) --keep-failed keeps the failing entry for inspection, still exit 1
  {
    const d = projDir("c");
    const r = up(d, ["--only=zz-broken", "--keep-failed"]);
    const cfg = existsSync(path.join(d, ".mcp.json")) ? JSON.parse(readFileSync(path.join(d, ".mcp.json"), "utf8")) : null;
    check("C1 --keep-failed keeps the entry", !!cfg && !!cfg.mcpServers["zz-broken"]);
    check("C2 --keep-failed still exits 1", r.status === 1, `status=${r.status}`);
  }
  // D) --no-verify writes the entry and exits 0 (explicitly opting out of the handshake)
  {
    const d = projDir("d");
    const r = up(d, ["--only=zz-broken", "--no-verify"]);
    const cfg = existsSync(path.join(d, ".mcp.json")) ? JSON.parse(readFileSync(path.join(d, ".mcp.json"), "utf8")) : null;
    check("D1 --no-verify writes and exits 0", r.status === 0 && !!cfg && !!cfg.mcpServers["zz-broken"], `status=${r.status}`);
  }
  // E) preflight --json carries the declared Node engines of the real integration recipes
  {
    const r = spawnSync(process.execPath, [path.join(pack, "kit", "scripts", "preflight.mjs"), "--json"], { encoding: "utf8", timeout: 30000, env });
    let j = null;
    try {
      j = JSON.parse(r.stdout);
    } catch {
      /* reported below */
    }
    const byId = Object.fromEntries(((j && j.recipes) || []).map((x) => [x.id, x]));
    check("E1 preflight --json lists the 5 integration recipes", !!j && ["postgres", "slack", "brave-search", "firecrawl", "mcp-remote"].every((id) => byId[id]));
    check("E2 preflight carries node requirements (postgres >=22.5.0, firecrawl >=22.18.0)", byId.postgres?.node === ">=22.5.0" && byId.firecrawl?.node === ">=22.18.0");
  }
  // F) up.mjs --help documents the rollback and the exit codes
  {
    const r = spawnSync(process.execPath, [path.join(pack, "kit", "scripts", "up.mjs"), "--help"], { encoding: "utf8", timeout: 30000, env });
    check("F1 help documents --keep-failed and exit codes", /--keep-failed/.test(r.stdout) && /Exit codes: 0/.test(r.stdout));
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok);
console.log(`\ntest-kit: ${results.length - failed.length} pass · ${failed.length} fail`);
process.exit(failed.length ? 1 : 0);
