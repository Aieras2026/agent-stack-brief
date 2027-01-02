import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

// Single source for what the buyer-facing "Support & Kit" bundle (dist/agent-stack-brief-kit.zip)
// contains. scripts/pack-kit.mjs packs exactly this list and scripts/check-product.mjs verifies
// the shipped zip against the same list, so the pack and its audit cannot drift apart.
export const KIT_INCLUDE_FILES = ["README.md", "SPEC.md", "STATE.md", "CHANGELOG.md", "LICENSE", "config.json", "package.json", "outreach.json"];
export const KIT_INCLUDE_DIRS = ["src", "scripts", "test", "playbooks", ".github", "out", "assets"];

function walk(root, rel, acc) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) return acc;
  const st = statSync(abs);
  if (st.isDirectory()) {
    for (const name of readdirSync(abs).sort()) walk(root, path.posix.join(rel, name), acc);
  } else if (st.isFile()) {
    acc.push(rel);
  }
  return acc;
}

// Files the CI digest job regenerates from live data on every push (timestamps, weekly counts,
// rendered pages). The bundle still ships them, but byte-equality cannot be demanded across a
// digest refresh; out/updates.html is excluded because it is editorial (built from updates.json).
export function isGeneratedKitFile(rel) {
  return rel.startsWith("out/") && rel !== "out/updates.html";
}

// Relative posix paths of every project file that belongs in the bundle, sorted.
export function kitFiles(root) {
  return [
    ...KIT_INCLUDE_FILES.filter((f) => existsSync(path.join(root, f))),
    ...KIT_INCLUDE_DIRS.flatMap((d) => walk(root, d, [])),
  ].sort();
}
