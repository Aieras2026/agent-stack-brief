// Submit the pages that change with each issue to IndexNow (Bing, Yandex, Seznam, Naver).
// The key is public by design: build.mjs also writes it to out/<key>.txt, served from the site root.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENDPOINT = "https://api.indexnow.org/indexnow";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function indexNowUrls(cfg, history, recent = 3) {
  const base = String(cfg.siteUrl || "").replace(/\/+$/, "");
  const dates = (history || []).slice(0, recent).map((h) => h.date).filter(Boolean);
  const month = dates[0] ? dates[0].slice(0, 7) : null;
  return [
    `${base}/`,
    `${base}/archive/`,
    ...dates.map((d) => `${base}/archive/${d}.html`),
    ...(month ? [`${base}/monthly/`, `${base}/monthly/${month}.html`] : []),
    `${base}/signals.html`,
    `${base}/deploy-kit.html`,
  ];
}

export function indexNowPayload(cfg, urls) {
  const base = String(cfg.siteUrl || "").replace(/\/+$/, "");
  return {
    host: new URL(cfg.siteUrl).host,
    key: cfg.indexNowKey,
    keyLocation: `${base}/${cfg.indexNowKey}.txt`,
    urlList: urls,
  };
}

async function main() {
  const cfg = JSON.parse(readFileSync(path.join(root, "config.json"), "utf8"));
  if (!cfg.indexNowKey) {
    console.log("[indexnow] indexNowKey not set in config.json - nothing submitted");
    return;
  }
  const history = JSON.parse(readFileSync(path.join(root, "out", "history.json"), "utf8"));
  const payload = indexNowPayload(cfg, indexNowUrls(cfg, history));
  if (process.argv.includes("--dry-run")) {
    console.log("[indexnow] dry run:", JSON.stringify(payload, null, 2));
    return;
  }

  // Pages deploy asynchronously; wait until the key file is actually served before submitting.
  let keyOk = false;
  for (let i = 0; i < 10 && !keyOk; i++) {
    try {
      const r = await fetch(payload.keyLocation, { signal: AbortSignal.timeout(10000) });
      keyOk = r.ok && (await r.text()).trim() === payload.key;
      if (!keyOk) console.log("[indexnow] key file not live yet:", r.status, payload.keyLocation);
    } catch (e) {
      console.log("[indexnow] key file check error:", e.message);
    }
    if (!keyOk) await sleep(6000);
  }
  if (!keyOk) {
    console.error("[indexnow] key file unreachable, skip submission:", payload.keyLocation);
    process.exit(1);
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text().catch(() => "");
  console.log(`[indexnow] ${res.status} submitted=${payload.urlList.length} ${text.slice(0, 200)}`.trim());
  if (res.status !== 200 && res.status !== 202) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
