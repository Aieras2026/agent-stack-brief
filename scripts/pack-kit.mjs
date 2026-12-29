import { readFileSync, mkdirSync, existsSync, statSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeZip } from "./zip.mjs";

// Builds dist/agent-stack-brief-kit.zip: the buyer-facing convenience bundle.
// Zero dependencies: entries are the project's tracked files, zipped by scripts/zip.mjs.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outFile = path.join(root, "dist", "agent-stack-brief-kit.zip");

const INCLUDE_FILES = ["README.md", "SPEC.md", "STATE.md", "LICENSE", "config.json", "package.json", "outreach.json"];
const INCLUDE_DIRS = ["src", "scripts", "test", "playbooks", ".github", "out", "assets"];

function walk(rel, acc) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) return acc;
  const st = statSync(abs);
  if (st.isDirectory()) {
    for (const name of readdirSync(abs).sort()) walk(path.posix.join(rel, name), acc);
  } else if (st.isFile()) {
    acc.push(rel);
  }
  return acc;
}

const files = [...INCLUDE_FILES.filter((f) => existsSync(path.join(root, f))), ...INCLUDE_DIRS.flatMap((d) => walk(d, []))].sort();
const entries = files.map((rel) => ({ name: rel, data: readFileSync(path.join(root, rel)), mtime: statSync(path.join(root, rel)).mtime }));

mkdirSync(path.join(root, "dist"), { recursive: true });
writeZip(entries, outFile);
console.log(`[pack] ${entries.length} files -> dist/agent-stack-brief-kit.zip (${statSync(outFile).size} bytes)`);
