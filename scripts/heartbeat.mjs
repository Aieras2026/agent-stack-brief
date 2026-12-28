import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));

const targets = [
  ["site", cfg.siteUrl],
  ["buy", cfg.buyUrl],
].filter(([, url]) => url && !/YOUR-|REPLACE_ME/.test(url));

if (!targets.length) {
  console.log("[heartbeat] config still has placeholders - nothing to check");
  process.exit(0);
}

let failed = 0;
for (const [name, url] of targets) {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(12000) });
    console.log(`[heartbeat] ${name} ${res.status} ${url}`);
    if (res.status >= 400) failed += 1;
  } catch (e) {
    console.error(`[heartbeat] ${name} ERROR ${e.message} ${url}`);
    failed += 1;
  }
}

if (failed) {
  console.error(`[heartbeat] ${failed} endpoint(s) down`);
  process.exit(1);
}
console.log("[heartbeat] ok");
