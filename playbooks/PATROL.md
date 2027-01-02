# 上架后巡检流程（OPEN 阶段）— Agent Stack Brief（A 线）

- 生效：2027-01-02 09:35 CST（v0.6.0 复上架）。本文件是开售期每轮巡检的**唯一口径**；与自动化提示词、skill、STATE 冲突时以本文件 + `config.json` 为准，并在 STATE 记录差异。
- 适用阶段：`config.json → storeStatus.open === true`。下架打磨期（`open === false`）按 `STATE.md`「下架打磨阶段」与四段门禁执行，不适用本流程。
- 相关单一真相：`config.json`（storeStatus / productLine / terms / attribution / outreach / deploy）· `channels.json` · `STATE.md`（动作台账 / 首单计时 / 需求台账）· `metrics.json` · `playbooks/TRAFFIC.md` §4 · skill `agent-stack-patrol`（8 阶段）。

## 1. 阶段判定与基线

| 项 | 开售期（OPEN）基线 | 下架打磨期（POLISHING）基线 |
|---|---|---|
| `storeStatus.open` | `true` | `false` |
| 5 个 SKU `published` | 全部 `true` | 全部 `false` |
| `check-product --live` | **96 pass · 0 warn · 0 skip · 0 fail** | 53 pass · 6 skip · 0 fail（5 个 `live.paused` PASS） |
| 站点 | 购买链接 + `Tip — from $1` CTA | 全页 paused 提示，无购买链接 / offers |
| 外发 | 按配额（每日 ≤1 且 12:00–23:59 CST） | 全部冻结（0） |

- 开售期 `--live` 校验面：5 SKU 价格 / 名称 / 附件 sha256 == `dist/` / 文案逐字段 == `src/storecopy.mjs`（`live.copy-current`）/ 页面 200 / 11 个配方 npm pin 与 engines / `live.paused` 为「全部已上架」。
- 两个状态都成立的不变量：交付物与仓库不一致（任何 FAIL）即事故，先修再谈外发；商品文案只来自 `src/storecopy.mjs`（config + updates），禁止手改 Pocketsflow 后台文案。
- 门禁计数（v0.6.0）：`npm run gate` = brief 78 测试 + `pack:all` + 本地 `check:product` 44 pass + `test:kit` 12；`npm run test:newuser` 8/8 步（约 70s，需网络，已含在 `gate:live`）。

## 2. 每轮固定顺序（S1–S11）

### S1 读状态与闸门（只读）

```bash
date -u; date
```

- 读 `STATE.md`：阶段判定、最近 3 条动作台账与复检日、首单计时、需求台账；`config.json`（storeStatus / productLine / outreach）；`channels.json`；`metrics.json`。
- 核对日期闸门（UTC）：D14 **2027-01-11 02:30 UTC**（无阅读增长 → 改标题/标签）；D30 **2027-01-27 02:30 UTC**（仍零首单 → 收缩期：每日 1 次、停 outreach 与增量发文）；硬截止 **2027-02-26 02:30 UTC**（仍零单 → 2027-02-27 00:00 UTC 前自行废止：自动化 PAUSED、`digest.yml` 去掉 cron、停外发、仓库/站点/产品保留、STATE 写结案）。已到闸门就本轮执行。
- 窗口：外发类动作仅 CST 12:00–23:59；低风险站内 / 仓库维护任意时段可做。

### S2 开售态复核（先于任何外发）

```bash
PF_API_KEY=$(cat .workbuddy/pf_key.txt | tr -d '\r\n') node scripts/check-product.mjs --live
```

- 期望 **96 pass · 0 warn · 0 skip · 0 fail**。任何 FAIL 先按 §5 修，复跑全绿前**禁止外发**、不得把该轮动作记完成。
- 可用雷达一条命令汇总：`node E:/WebCode/.workbuddy/skills/agent-stack-patrol/scripts/radar.mjs`（orders / analytics / events / comments / benchmark / github / npm / registry / outreach / site）。

### S3 CI / Actions

- 两个仓（`Airea2026/agent-stack-brief`、`Airea2026/agent-stack-deploy`）最近 8 次运行；token 用 `printf "protocol=https\nhost=github.com\n\n" | git credential fill`；本机 curl 调 `api.github.com` 必须加 `--ssl-no-revoke`。
- 有 failure → 定位成因（digest 看日志 `[warn]` 行；publish-mcp 看 422 校验）→ 本地复现 → 修（改代码先 `npm test`）→ 提交推送 → 写 STATE。

### S4 订单

```bash
PF_API_KEY=$(cat .workbuddy/pf_key.txt | tr -d '\r\n') node scripts/watch-orders.mjs
```

- 只认付费 SKU（`primary` / `archive` / `deploy`）的 `paid` 订单；`sample` / `deploy_free` 免费单不计收入、不算首单。
- `paid ≥ 1` → 走 §4 首单协议；`0` → 继续。

### S5 流量与归因（只读）

```bash
node scripts/analytics.mjs
node scripts/benchmark.mjs
```

- GoatCounter：`today` / `last7d` / 热门路径 / 事件（`outbound/product-*`、`cta/*`、`cli-*`）；`campaigns` 空 = 所有 UTM 链 0 点击。
- benchmark：先看 `peer gap`（A 线中位反应 vs 同标签 top-7d 中位），A/C 比仅诊断；C 线只读公开指标，不查订单、不动内容。
- Pocketsflow 只读漏斗（`/analytics/advanced/funnel`：visits / productViews / checkouts / paid / bySource）；不查其它项目。

### S6 评论与需求

- A 线 4 篇（5390708 / 5400264 / 5409505 / 5419241）：`GET https://dev.to/api/comments?a_id=<id>`；`NEEDS-REPLY` = 外部评论或新回复（非 `ai-era` 且我方未回）。
- 回复：`cd .workbuddy/pw && node comment-reply.mjs --url=<文章url> --needle=<评论片段> --body-file=<草稿>` 先预演再 `--apply`；针对技术点、简短、诚实；回站链接 `utm_source=devto`、`utm_content=reply-<文章id>`；不写披露套话；不重复回复；当轮回复（≤24h）。
- 评论里的真实需求 24h 内写入 STATE「需求台账」，能落地的映射到文档 / 配方 / 功能。
- 新发 A 线文 → 更新 `config.devtoCompare.aLine`；账号未映射 id 先判归属；C 线文章与评论不评、不回、不改。

### S7 渠道与配额

- 读 `channels.json`；`node scripts/outreach.mjs status`。
- 外发（新原创帖 / outreach / 新目录 / 清单 PR）每日合计 ≤1，且仅 12:00–23:59 CST。
- A 线 dev.to 原创帖：滚动 7 天 ≤3 篇、相邻 ≥72h、连续两篇不同模板（T1 故障排障 / T2 实测数据 / T3 故事复盘 / T4 上手教程 / T5 问答回应 / T6 对比评测），台账记 `template`；解冻后最早 **2027-01-05 12:00 CST**；发后 24h 内同步 Hashnode（`hashnode-publish` → `hashnode-series-attach` → `hashnode-widget-embed`）。
- outreach：按 `config.outreach`（滚动 7 天 ≤3、每日 ≤1、间隔 ≥24h、自链 ≤1）；下次额度 2027-01-04T23:46Z。
- 每渠道只投 1 次；`needs_user` 渠道无凭据跳过，阻塞项每周最多提醒 1 次。

### S8 本轮 1 个动作（反自欺闸门）

- 三条全满足才记动作：① 可证伪假设（若做 X，则 [回站 / 结账 / 付费单 / peer gap] 在窗口 W 内 ≥ N）；② 指标取自 GoatCounter / Pocketsflow / watch-orders / benchmark；③ 说清怎么把人带到站点或产品页。
- 零访客动作（README / llms.txt / CTA 措辞 / 修自查脚本 / 补审计项 / 文档）只在有阻塞证据时做，记「维护」，不占配额，不算本轮动作。
- 无合格动作 → 台账写「无合格动作（原因）」，不硬凑。
- **上架后 7 天内必办（至 2027-01-09）**：收集真实外部反馈，存 `.workbuddy/feedback-2027-01/`，每条记来源 / 按文档哪一步 / 卡在哪 / 耗时；外部测试者按文档跑不通 = 未成熟 → 先修再外发。

### S9 改交付物（本轮动了会进包的文件时）

- brief 进包清单 = `src/kitfiles.mjs`：`README.md` `SPEC.md` `STATE.md` `CHANGELOG.md` `LICENSE` `config.json` `package.json` `outreach.json` + `src/` `scripts/` `test/` `playbooks/` `.github/` `out/` `assets/`。
- 顺序（不可跳）：
  1. 改；
  2. `npm run gate`（全绿）；
  3. `node .workbuddy/tmp/upload-060-fix.mjs --apply`（按当前 `dist/` 重传 sha 不一致的附件；不改文案、不改 `published`；先不带 `--apply` 看清单）；
  4. `PF_API_KEY=$(cat .workbuddy/pf_key.txt | tr -d '\r\n') node scripts/check-product.mjs --live` → 96 pass；
  5. `git add <仅仓库文件>` → commit → `git pull --rebase` → push（绝不提交 `.workbuddy/` 或 `dist/`）；
  6. 等 CI digest success，线上页面复核（200 + 关键字）。
- 文案 / 价格变更：改 `config.json` / `updates.json` → `npm run gate` → `node .workbuddy/tmp/store-open-060.mjs --apply`（上传 zip + 生成文案 + `published=true`）→ `--live`。
- 版本变更同步：CLI `package.json` / `src/version.mjs` / `server.json`、`config.deploy.kitVersion`、`.workbuddy/kit-src/kit/VERSION`、三处 CHANGELOG（`CHANGELOG.md`、CLI 仓 `CHANGELOG.md`、`.workbuddy/kit-src/kit/CHANGELOG.md`，写清 Added / Changed / Fixed / Removed / Breaking）、`updates.json` 条目；CLI 改动 → `npm publish`（token 2027-01-07 到期）→ 触发 Registry workflow → `cd .workbuddy/kit-src && node build-kit.mjs` 重建 kit → 重传。
- 已知漂移源：`gate` 的 `pack:all` 会以当前时间戳重写 sample / archive zip，改 `STATE.md` 会改 primary zip → **每次 gate 后必须重传受影响附件再 `--live`**。

### S10 记录与提交

- `STATE.md`：动作台账追加一行（`时间 | gap 证据 | 动作 | 预期指标 | 复检日`）；「首单计时」与「指标」按需更新。
- `.workbuddy/memory/<YYYY-MM-DD>.md` 追加一句；自动化 memory 只写高层摘要。
- 仅状态 / 指标 / 动作有变化才 commit/push；`metrics.json` 冲突保留本地刚生成版；`out/` 冲突按远端 CI。

### S11 汇报（固定项）

1. 开售态复核：`--live` 计数、5 SKU `published`、附件 / 文案一致性；
2. 门禁：`npm run gate` / `--live` / `test:newuser`；
3. 数据：订单（0 / $X）、GoatCounter today / last7d、事件、A 线阅读与评论、A/C 对比（诊断）+ peer gap；
4. 本轮动作或修复：gap → 改动 → 验收证据；
5. 上架后必办进度（外部反馈 / npm token / 原创帖额度 / outreach 配额）；
6. 需用户拍板或配合事项（同一项每周最多 1 次）。

## 3. 上架后时间表（2027-01-02 09:35 CST 起）

| 日期（CST） | 事项 | 状态 |
|---|---|---|
| 2027-01-04 23:46 UTC 后 | outreach 配额恢复（滚动周重置） | 待办 |
| 2027-01-05 12:00 | 最早下一篇 A 线原创帖（T1 故障排障 / T5 问答，须有评论或报错证据） | 待办 |
| 2027-01-07 | npm publish token 到期 → 需用户续期 | 提醒 1 次 |
| 2027-01-09 12:00 前 | 上架后 7 天：外部反馈收集（`.workbuddy/feedback-2027-01/`） | 必办 |
| 2027-01-11 02:30 UTC | D14 闸门：无阅读增长 → 改标题 / 标签 | 闸门 |
| 2027-01-27 02:30 UTC | D30 闸门：仍零首单 → 收缩期 | 闸门 |
| 2027-02-26 02:30 UTC | 硬截止：仍零单 → 废止留档 | 闸门 |
| 每日 12:00–23:59 | 外发窗口（每日 ≤1）；Glama（Q1）→ PulseMCP（Q2）等按 `channels.json` 推进 | 待办 |

## 4. 首单协议（任一付费 SKU 出现 paid ≥ 1）

1. STATE「首单计时」写：时间（UTC + CST）、金额、SKU、来源（UTM / bySource）；当日 memory 追加。
2. 站点与 README 加「首位支持者」致谢 → `npm run gate` → 重传 → `--live` 96 pass → 推送 → 线上 200 复核。
3. 相关文章用登录态更新一句；开 GitHub Issue 收尾（并关闭 orders.yml 自动开的 Issue）。
4. 停损失效：自定节奏写入 STATE；复盘来源渠道，有效渠道加倍。

## 5. 异常处置

| 现象 | 根因 | 处置 |
|---|---|---|
| `live.file` FAIL | `dist/` 与 CDN 附件 sha256 不一致（gate 重打包 / 改了 STATE → primary zip 变化） | `node .workbuddy/tmp/upload-060-fix.mjs --apply` 重传 → `--live` |
| `live.copy-current` / `live.copy` FAIL | 店铺文案漂移 / 出现过期包名或旧计数 | 改 `config.json` / `updates.json` → `gate` → `store-open-060.mjs --apply` → `--live`；禁止手改后台 |
| `live.paused` / `live.product` FAIL（开售期） | 有 SKU 被改回 `published=false` 或缺失 | 备份后恢复 `published=true`（附件 / 文案漂移一并修）→ `--live`；STATE 记一笔 |
| `live.price` / `live.name` FAIL | SKU 价格 / 名称与 `config.productLine` 不符 | 按 config 改回 → `--live` |
| `live.url` FAIL / 页面非 200 | 部署未完成或页面缺失 | 查 CI digest，等部署或修 `src/render.mjs` → `gate` → push |
| `live.npm-pin` / `live.npm-engines` / `live.npm-deprecated` FAIL | 上游发新版、改 engines 或弃用 | 改配方 pin / `node` 字段 / 替换包 → `gate` → 重传 → `--live` |
| Actions failure | digest 源失败 / publish-mcp 校验 422 / 测试红 | 看日志定位 → 本地复现 → 修 + 测试 → push |
| 评论 429 / dev.to 登录态过期 | 限流 / 会话失效 | 退避重试；仍失败记「需用户重新登录」，跳过回复，不猜密码 |
| PF key 缺失 / 网络失败 | 凭据 / 网络 | 如实记录，下轮重试，不编造数字 |

## 6. 再次下架 → 恢复上架（留档）

- 下架（`storeStatus.open=false`）：先改 config 再重建站点（paused / 无购买链接 / 无 offers）→ 5 SKU `published=false` → `--live` 期望 53 pass / 6 skip / 0 fail（5 个 `live.paused` PASS）→ 外发冻结。
- 恢复上架四段门禁（缺一不可）：① `npm run gate` 全绿；② `--live` 开售态 96 pass 全绿；③ 三处版本记录一致且 Added / Changed / Fixed / Removed / Breaking 写清；④ 用户终审（或按 STATE 决策日志：AI 自主 + `npm run test:newuser` 8/8 + 上架后 7 天外部反馈）。
- 巡检不得在门禁未绿时自行上架，也不得自行恢复外发。

## 7. 禁止事项

- 只统计 A 线付费订单；C 线与旧业务的订单、收入不查不动；C 线文章与评论不改不评不回。
- 不花钱、不买广告、不群发、不刷评；每个渠道只投 1 次；不编造数字、报错原文或外部反馈。
- 密钥 / token / cookie / 浏览器 profile 不入库；不把 `.workbuddy/` 或 `dist/` 提交进仓库。
