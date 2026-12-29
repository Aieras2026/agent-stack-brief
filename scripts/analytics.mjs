// GoatCounter traffic for the A line (cookie-less analytics).
// Token comes from GOATCOUNTER_TOKEN or the local, never-committed .workbuddy/goatcounter.txt.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
const code = String(cfg.analytics?.goatcounter || "").trim();
if (!/^[a-z0-9][a-z0-9-]*$/.test(code)) {
  console.error("[analytics] config.analytics.goatcounter is not set");
  process.exit(1);
}

function readToken() {
  if (process.env.GOATCOUNTER_TOKEN) return process.env.GOATCOUNTER_TOKEN.trim();
  const f = path.join(root, ".workbuddy", "goatcounter.txt");
  if (!existsSync(f)) return "";
  const m = readFileSync(f, "utf8").match(/^token=(\S+)/m);
  return m ? m[1] : "";
}
const token = readToken();
if (!token) {
  console.error("[analytics] no GoatCounter token (set GOATCOUNTER_TOKEN or .workbuddy/goatcounter.txt)");
  process.exit(1);
}

const host = `https://${code}.goatcounter.com`;
const ymd = (d) => d.toISOString().slice(0, 10);
const now = new Date();
const start7 = new Date(now.getTime() - 6 * 86400000);
const tomorrow = new Date(now.getTime() + 86400000);

async function get(p) {
  const r = await fetch(host + p, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!r.ok) throw new Error(`${p} -> HTTP ${r.status}`);
  return r.json();
}

const [tot7, totToday, hits] = await Promise.all([
  get(`/api/v0/stats/total?start=${ymd(start7)}&end=${ymd(tomorrow)}`),
  get(`/api/v0/stats/total?start=${ymd(now)}&end=${ymd(tomorrow)}`),
  get("/api/v0/stats/hits?limit=10"),
]);

const out = {
  checkedAt: new Date().toISOString(),
  provider: "goatcounter",
  site: `${host}/`,
  today: totToday.total,
  last7Days: tot7.total,
  daily: (tot7.stats || []).map((s) => ({ day: s.day, visits: s.daily ?? 0 })).filter((d) => d.visits > 0),
  topPaths: (hits.hits || []).slice(0, 10).map((h) => ({ path: h.path, hits: h.count, title: h.title || "" })),
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`[analytics] goatcounter=${code} today=${out.today} last7d=${out.last7Days}`);
  for (const d of out.daily) console.log(`  ${d.day}: ${d.visits}`);
  for (const p of out.topPaths) console.log(`  ${String(p.hits).padStart(4)}  ${p.path}  ${p.title}`);
}
