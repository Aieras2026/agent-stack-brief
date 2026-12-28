import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
const out = path.join(root, "metrics.json");
const api = "https://api.pocketsflow.com";

const key = process.env.PF_API_KEY;
if (!key || !cfg.productId) {
  console.log("[orders] PF_API_KEY or config.productId missing - skipping");
  process.exit(0);
}

const prev = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null;

async function getPage(page) {
  const query = `productId=${encodeURIComponent(cfg.productId)}&pageSize=100&page=${page}`;
  const res = await fetch(`${api}/orders?${query}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`orders HTTP ${res.status}`);
  return res.json();
}

const orders = [];
for (let page = 1; ; page += 1) {
  const data = await getPage(page);
  orders.push(...(data.orders || []));
  if (!data.pagination?.hasMore) break;
}

// Only aggregate numbers land in this public repo: no buyer emails or order ids.
// Status is the documented order enum ("paid" | "refunded" | "disputed" | "failed");
// refunded/disputed orders are deliberately excluded from paidOrders and grossPaid.
const paid = orders.filter((o) => o.status === "paid");
const stamps = paid.map((o) => o.createdAt).filter(Boolean).sort();
const next = {
  productId: cfg.productId,
  checkedAt: new Date().toISOString(),
  paidOrders: paid.length,
  grossPaid: Number(paid.reduce((sum, o) => sum + (Number(o.gross ?? o.grossAmount) || 0), 0).toFixed(2)),
  currency: "USD",
  firstOrderAt: stamps[0] || null,
  lastOrderAt: stamps[stamps.length - 1] || null,
};
// checkedAt is refreshed on every run so "last checked" is truthful; the repo only commits
// when the numbers themselves move (see the workflow's `changed` gate).
const changed = !prev || ["paidOrders", "grossPaid", "firstOrderAt", "lastOrderAt"].some((k) => prev[k] !== next[k]);
writeFileSync(out, JSON.stringify(next, null, 2) + "\n");
console.log(
  `[orders] paid=${next.paidOrders} gross=$${next.grossPaid} first=${next.firstOrderAt || "none"}${changed ? "" : " (no change)"}`,
);

if (process.env.GITHUB_OUTPUT) {
  const first = !prev?.firstOrderAt && Boolean(next.firstOrderAt);
  writeFileSync(
    process.env.GITHUB_OUTPUT,
    `changed=${changed}\nfirst_order=${first}\nfirst_order_at=${next.firstOrderAt || ""}\npaid_orders=${next.paidOrders}\n`,
    { flag: "a" },
  );
}
