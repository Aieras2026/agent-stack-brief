// Release-check wrapper for the new-user simulation. Extracts the shipped Deploy Kit zip
// (dist/agent-stack-deploy-kit.zip) with the project's own zip reader — no external unzip — reads
// the CLI version from the shipped starter zip, then runs the single implementation of the
// simulation in ../agent-stack-deploy/scripts/newuser-sim.mjs against the npm package and the
// extracted pack. Extra arguments are forwarded (e.g. `-- --keep --save=out.json`).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readZip } from "./zip.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sim = path.resolve(root, "..", "agent-stack-deploy", "scripts", "newuser-sim.mjs");
if (!existsSync(sim)) {
  console.error(`error: ${sim} not found — the new-user simulation lives in the agent-stack-deploy repo checked out next to this one`);
  process.exit(2);
}
const kitZipPath = path.join(root, "dist", "agent-stack-deploy-kit.zip");
const starterZipPath = path.join(root, "dist", "agent-stack-deploy-starter.zip");
for (const p of [kitZipPath, starterZipPath]) {
  if (!existsSync(p)) {
    console.error(`error: ${p} is missing — run: npm run pack:all`);
    process.exit(2);
  }
}
const starter = readZip(starterZipPath);
const pkg = JSON.parse(starter.get("agent-stack-deploy-starter/package.json").toString("utf8"));
const tmp = mkdtempSync(path.join(os.tmpdir(), "asb-kitpack-"));
try {
  for (const [name, buf] of readZip(kitZipPath)) {
    if (!name.startsWith("agent-stack-deploy-kit/")) continue;
    const dest = path.join(tmp, name);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, buf);
  }
  const args = [sim, `--version=${pkg.version}`, `--kit=${path.join(tmp, "agent-stack-deploy-kit")}`, ...process.argv.slice(2)];
  const r = spawnSync(process.execPath, args, { stdio: "inherit", env: process.env });
  process.exitCode = r.status === null ? 1 : r.status;
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
