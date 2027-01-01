import { readFileSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeZip } from "./zip.mjs";
import { kitFiles } from "../src/kitfiles.mjs";

// Builds dist/agent-stack-brief-kit.zip: the buyer-facing convenience bundle.
// Zero dependencies: the included files come from src/kitfiles.mjs (shared with check-product.mjs),
// zipped by scripts/zip.mjs.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outFile = path.join(root, "dist", "agent-stack-brief-kit.zip");

const files = kitFiles(root);
const entries = files.map((rel) => ({ name: rel, data: readFileSync(path.join(root, rel)), mtime: statSync(path.join(root, rel)).mtime }));

mkdirSync(path.join(root, "dist"), { recursive: true });
writeZip(entries, outFile);
console.log(`[pack] ${entries.length} files -> dist/agent-stack-brief-kit.zip (${statSync(outFile).size} bytes)`);
