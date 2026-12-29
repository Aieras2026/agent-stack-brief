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

// A-line paid products only. Free lead-magnet SKUs (paid: false) never count as revenue.
const products = (Array.isArray(cfg.productLine) && cfg.productLine.length ? cfg.productLine : [{ role: "primary", id: cfg.productId, slug: cfg.slug }])
  .filter((p) => p.id && p.paid !== false)
  .map((p) => ({ id: p.id, slug: p.slug || p.id, role: p.role || "primary" }));
const productIds = [...new Set(products.map((p) => p.id))];

async function getPage(productId, page) {
  const query = `productId=${encodeURIComponent(productId)}&pageSize=100&page=${page}`;
  const res = await fetch(`${api}/orders?${query}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`orders HTTP ${res.status}`);
  return res.json();
}

const orders = [];
for (const p of products) {
  for (let page = 1; ; page += 1) {
    const data = await getPage(p.id, page);
    orders.push(...(data.orders || []).map((o) => ({ ...o, _product: p })));
    if (!data.pagination?.hasMore) break;
  }
}

// Only aggregate numbers land in this public repo: no buyer emails or order ids.
// Status is the documented order enum ("paid" | "refunded" | "disputed" | "failed");
// refunded/disputed orders are deliberately excluded from paidOrders and grossPaid.
const grossOf = (o) => Number(o.gross ?? o.grossAmount) || 0;
const paid = orders.filter((o) => o.status === "paid");
const stamps = paid.map((o) => o.createdAt).filter(Boolean).sort();
const byProduct = Object.fromEntries(
  products.map((p) => {
    const mine = paid.filter((o) => o._product.id === p.id);
    return [p.slug, { paidOrders: mine.length, grossPaid: Number(mine.reduce((s, o) => s + grossOf(o), 0).toFixed(2)) }];
  }),
);
const next = {
  productId: cfg.productId,
  productIds,
  checkedAt: new Date().toISOString(),
  paidOrders: paid.length,
  grossPaid: Number(paid.reduce((sum, o) => sum + grossOf(o), 0).toFixed(2)),
  currency: "USD",
  firstOrderAt: stamps[0] || null,
  lastOrderAt: stamps[stamps.length - 1] || null,
  byProduct,
};
// checkedAt is refreshed on every run so "last checked" is truthful; the repo only commits
// when the numbers themselves move (see the workflow's `changed` gate).
const changed = !prev || ["paidOrders", "grossPaid", "firstOrderAt", "lastOrderAt"].some((k) => prev[k] !== next[k]) || JSON.stringify(prev.productIds) !== JSON.stringify(next.productIds);
writeFileSync(out, JSON.stringify(next, null, 2) + "\n");
console.log(
  `[orders] products=${products.length} paid=${next.paidOrders} gross=$${next.grossPaid} first=${next.firstOrderAt || "none"}${changed ? "" : " (no change)"}`,
);

if (process.env.GITHUB_OUTPUT) {
  const first = !prev?.firstOrderAt && Boolean(next.firstOrderAt);
  writeFileSync(
    process.env.GITHUB_OUTPUT,
    `changed=${changed}\nfirst_order=${first}\nfirst_order_at=${next.firstOrderAt || ""}\npaid_orders=${next.paidOrders}\n`,
    { flag: "a" },
  );
}
