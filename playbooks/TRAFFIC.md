# 运营与引流方案（A 线 · Agent Stack Brief）

> 2026-12-29 用户把 A 线的运营与引流全权交给 AI（「怎么样运营、怎么样引流由你自行决定」）。
> 本文件是 A 线运营的唯一执行口径。停损与闸门见 `STATE.md`「自治权与停损」/ `SPEC.md` §5；需用户本人操作的细则见 `docs/authorizations.md`。
> 每周一复盘时更新本文件 §2 现状、§7 本周执行与 §5 的判定结果。

## 1. 目标与约束

- 唯一成功判据：任一 A 线付费 SKU（primary `6b330eb67c1bf84834553233`、archive `6b3317e07c1bf84834583f3a`、deploy `6b35a1620cf00ed072a15c34`）出现 ≥1 笔 `paid` 订单；免费 SKU（sample / deploy_free）不计收入。
- 零预算：不买广告、流量、工具或账号；不刷量、不群发、不拉票。
- 外发只走已授权渠道：**自主可运营**的 GitHub、dev.to、站内、IndexNow，以及任何无需用户账号且规则明确接受的目录/清单/开源平台（先读规则、每渠道只提交 1 次）；**需用户账号或凭据**的平台（npm、Bluesky、Hashnode、daily.dev、Reddit、HN、Product Hunt、掘金、V2EX、X 等）由用户授权后接入（清单见 §6 与 `channels.json`）；HN / Reddit 原则上由用户本人写、本人发。
- 只运营 A 线；不读、不写、不统计 C 线及其它项目。**唯一例外（2026-12-30 用户指示）**：每次巡检用 `node scripts/benchmark.mjs` 只读对比 C 线在 dev.to 的公开文章指标（阅读/反应/评论/标签/外链/UTM/主页门面）以找出 A 线引流差距；不查、不计 C 线订单与收入，不改动 C 线任何内容。

## 2. 现状（2026-12-29 01:05 UTC 实测）

| 指标 | 数值 |
|---|---|
| paid 订单 | 0（首单计时第 2 天，T0 = 2026-12-28 02:30 UTC） |
| dev.to | 故事文 26 阅读 / 4 评论；周报 10 阅读；选题文 0 阅读；outreach 评论 1 条（registry 帖，本周配额 1/3） |
| GitHub | 2 star / 0 fork / 0 Release |
| 搜索与统计 | IndexNow 已提交（Bing 系自动）；**GoatCounter 已上线**（无 Cookie、第一方脚本，2026-12-29 起可归因来源）；GSC/GA4 取消（Google 在本网络不可达，HTTP 000） |

诊断：页面、CTA 与结账链路已实测走通，瓶颈是「被发现」；同时缺少测量，无法判断哪种动作有效。顺序是先装仪表，再按引擎投放，每周按数据加/减。

### 2.1 A/C 线引流对比（2026-12-30 15:21 CST 首次，此后每次巡检）

口径：`node scripts/benchmark.mjs`（配置 `config.json → devtoCompare.aLine / cLine`，公开 API 只读，C 线订单/收入不查）。两组均为同一 `ai-era` 账号下的文章；「阅读」来自 `/api/articles/me/published`。

| 指标（2026-12-30 15:21 CST） | A 线（3 篇） | C 线（4 篇） | 判读 |
|---|---|---|---|
| 总阅读 / 篇均 | 69 / **23.0** | 11 / 2.75 | A 线是 C 线的 8.2 倍/篇，说明 `mcp+ai+devtools` 选题 + 故事/数据钩子 + outreach 评论有效 |
| 反应 / 评论 | 1 / 6（其中我方回复 3） | 1 / 0 | A 线有真实外部互动（3 条外部评论）；C 线无讨论 |
| 阅读时长中位 | 3 min | 8 min | C 线偏长文档（4–19 min），A 线偏短资讯；长文没换来阅读，说明「长度」不是流量来源 |
| 发布节奏 | 1 篇/天（3 篇/3 天） | 1 篇/天（4 篇/4 天） | 节奏相同，C 线多 1 篇；A 线胜在单篇命中率 |
| 外链 UTM | **17/17 自有链接（3/3 篇）**（2026-12-30 18:40 CST 补齐） | 7/7 自有链接（4/4 篇） | ✓ 差距 1 已关闭：中性 schema `utm_source`=渠道 / `utm_campaign`=agent-stack-brief / `utm_content`=位置（`config.attribution`） |
| 外链密度（个/篇） | 7（仅 2 篇有站内/产品链接；故事文仅 2 链） | 15（每篇固定 2 个产品链：免费工具 + 付费包） | **差距 2：A 线文内转化入口不固定，部分文章缺「免费钩子 + 付费」双链** |
| canonical | 2/3 自指 dev.to，5400264 指站内归档页 | 4/4 自指 dev.to（不回站内） | A 线在站内 SEO 权重回流上反而优于 C 线（保留） |
| GitHub / 目录分发 | GitHub 仓库 + Release | GitHub + npm 包 + 官方 MCP Registry 条目 + mcprush 目录（4 层） | **差距 3：A 线分发面单一，只有 dev.to + GitHub + 站内** |
| 账号主页门面 | 主页 bio 写的是 C 线「Offline format preflight…」 | 同（bio 属账号级、覆盖 C 线） | **差距 4：A 线读者点进主页看不到 Agent Stack Brief**——账号级改动涉及 C 线，需用户拍板，未擅动 |

结论：A 线在 dev.to 的**内容命中率与互动已明显优于 C 线**（不照搬 C 线更长更细的写法），真正要补的引流不足是：① 回站/产品链全部补 UTM（按文章分 campaign）；② 每篇固定「数据/免费样品钩子 + 支持/归档」双链与统一 CTA；③ 在已授权渠道内增加分发面（GitHub topics/README/Release 已有，继续找接受 changelog 的清单）；④ 账号主页门面缺失需用户决定；⑤ 把 5409505 这类一次性数据帖沉淀为 evergreen 故障向长尾帖（借 C 线的搜索意图选题，但不写 19 分钟长文）。

**中性 UTM schema（2026-12-30 18:40 CST 落地，用户批准「UTM 归因一并中性化，做好多方引流」）**：`config.attribution = { medium: referral, campaign: agent-stack-brief, channels: { devto, github, site, store } }`，唯一实现 `src/attribution.mjs`。`utm_source` 只标渠道（devto / github / site）、`utm_campaign` 用项目中性标识（同值用于所有渠道，不含渠道/线路名）、`utm_content` 标位置（`article-<id>` / `archive-<date>` / `signals` / `readme` / 后续 `outreach-<id>`）。存量 A 线 3 篇已改写并追加固定双链 CTA（免费样品 + 支持/归档，全部由 `productLine` 生成）；新发文章自动带；站内与 README、店铺订单侧同步归因。

## 3. 引擎（按预期投产比排序）

1. **搜索复利（慢，2–6 周起效）**：每期页 `Article` JSON-LD、归档/月度 `CollectionPage`、sitemap、RSS、IndexNow 已上线（每次部署自动向 IndexNow 提交，Bing/Yandex/Seznam 消费）；Google 系不可达，不做 GSC 验证与 ping。第 3 周起用 GoatCounter 的来源/落地页 + Bing 收录情况判断哪些主题值得补常青页，不做无需求猜测的页面。
2. **dev.to 参与（快，量小；目前唯一有互动的渠道）**：评论严格走 `config.json → outreach`（滚动 7 天 ≤3、每日 ≤1、间隔 ≥24h、1h–7d 的同类帖、评论数 ≤40、180–1400 字、自链 ≤1），每条必须带独有数据或具体反驳；读者评论 6 小时内回应。原创帖默认每周 ≤1 且须有真实数据钩子（月末聚合、安全公告汇总等），canonical 指站内对应页；**2026-12-30 起（用户指示「现在重点是进行引流」）**：有独立实测数据、且非重复题材的原创数据帖可加发，硬上限每周 2 篇；纯转载/无新数据不在此列。台账 `outreach.json`，不手改、不绕配额。
3. **GitHub 分发（慢，可信）**：README 首屏直达「最新一期 / 归档 / 月度 / RSS / 支持」；每日自动提交保持仓库活跃；Release 提供 kit 快照；只向明确接受 changelog/newsletter 栏目的 awesome 清单提 1–2 个 PR（先读清单贡献规则，被拒即止）。
4. **需用户账号的渠道（HN / Reddit）**：不代写、不代发。用户本人写、本人发；AI 供可核对的数据、链接与回复素材，并用公开接口监控（步骤见 `docs/authorizations.md` §3–4）。

### 3.1 渠道矩阵（单一真相：`channels.json`；每次巡检按状态推进）

| 渠道 | 状态 | 谁运营 | 获客类型 | 当前下一步 |
|---|---|---|---|---|
| 站内站点 + 归档 + RSS + sitemap + IndexNow | active | AI | 复利（2–6 周） | 保持 200；观察 GoatCounter 来源与落地页 |
| dev.to（ai-era，4 篇 A 线） | active | AI | 快、量中 | 观察 5419241；原创 ≤2/周（下次 2027-01-04 月度帖）；outreach 下次 2027-01-04T23:46Z |
| GitHub（agent-stack-brief + agent-stack-deploy） | active | AI | 慢、可信 | README/topics/Release 已就绪；可向明确收录 CLI/部署工具的清单提 1 个 PR（如 Dumbris/awesome-mcp-devtools） |
| **npm（agent-stack-deploy）** | **active（2026-12-31 已发布 0.1.1）** | AI | 高：`npx agent-stack-deploy` 一行安装 + npm 搜索 + 解锁 MCP 目录资格 | 观察 `utm_source=npm` 回站；评估给 CLI 加 `mcp` server 模式以符合只收 MCP server 的目录（不硬凑） |
| **Bluesky** | **needs_user（P1）** | 用户→AI | 中：免费 API，可自动发新文/Release | 用户给 handle + app password（或授权注册） |
| **Hashnode** | **needs_user（P1）** | 用户→AI | 中：开发者博客，canonical 跨站同步 | 用户给 PAT + publication host |
| daily.dev | needs_user（P2） | 用户 | 中：直接发帖（250 rep 才可建议 source） | 用户注册并登录，AI 给文案 |
| Reddit（r/mcp 等） | needs_user（P2） | 用户发 | 高意向 | 用户本人发；AI 给实测数据与草稿 |
| HN（Show HN） | needs_user（P2） | 用户发 | 极高爆发 | 用户本人发；AI 给标题/正文/首评 |
| Product Hunt / 掘金 / V2EX / X | needs_user（P3） | 用户→AI | 中/低 | 等账号授权；零预算不买 PF 付费 X 计划 |
| MCP 目录（官方 Registry / mcp.so / Glama / Smithery / mcpservers.org） | needs_product | AI | 中 | 只收 MCP server 且多数要求 npm 包；先解决 npm，再评估给 CLI 加 `mcp` server 模式后提交 |

规则：每个渠道提交 1 次即止，不重复投递；某渠道连续 3 次动作 0 回站则停；新渠道上线后 `utm_source` 取值以 `config.json → attribution.channels` 为准。

## 4. 节拍

> **开售期每轮巡检的固定顺序（S1–S11）、验收基线、异常处置与上架后时间表，唯一口径见 `playbooks/PATROL.md`。** 本节只保留节拍与反自欺原则；两者冲突时以 `PATROL.md` + `config.json` 为准。

> **反自欺闸门（2027-01-01 16:22 CST 用户「你自己找问题并修正问题」后立为铁律）**
> 前 4 天 16 轮巡检 / 148 commit / 0 单 / 0 UTM 点击的根因：把「可控动作」当「有效动作」，用 A/C 对比（两个失败比大小）当成绩，在 0 流量的漏斗底部反复改文案。因此：
> 1. **动作必须带可证伪假设 + 市场指标**：台账写「假设：若做 X，则 [回站 / 结账 / 付费订单 / peer gap] 在 [窗口] 内达到 N」；只认 GoatCounter、Pocketsflow、watch-orders、benchmark `peer gap` 四个数，禁止用「自查通过 / 文档上线 / 元数据补齐」当预期指标。
> 2. **零访客动作不算动作**：README / llms.txt / CTA 措辞 / 修自查脚本 / 补审计项，只在有阻塞证据（如外发闸门被拦）时做，记「维护」，不占配额，不得用来填「本轮动作」。
> 3. **无可证伪假设 → 记「本轮无动作：无新假设」**，不硬凑。
> 4. **A/C 对比不作成绩**：先看 `benchmark.mjs` 的 `peer gap`（A 线中位反应 vs 同标签 top-7d 中位）；A/C 比仅诊断（输出已标 diagnostic only）。连续 7 天 peer gap 无改善 → 换渠道或换选题，不改文案 / 标签。
> 5. **选题只从需求侧来**：先有真实提问 / 报错 / 搜索词（dev.to 评论、GitHub issue、tag 榜），再写文章；不再写「我统计了 X」式自供帖。
> 6. **单渠道在场优先于多平台各发一次**：渠道动作前先看该渠道最近一次是否带来 ≥1 回站，没有就换场，不叠加新平台。

- **每 6 小时巡检 = 监控 + 诊断 + 1 个动作**（2026-12-31 用户指示「每次轮巡不仅仅统计数据，还要根据数据和差距做出相应动作」；2027-01-01 起受上方反自欺闸门约束）：
  - 每次先复检上一次动作的指标（有效 / 无效 / 待观察）；无效就换方向，不重复无效动作。
  - 差距诊断顺序：① 回站访问（GoatCounter 当日/7 日与来源、落地页）→ ② 产品点击（`outbound/product-*`）→ ③ 付费订单（watch-orders）→ ④ A/C 线 dev.to 对比（benchmark）→ ⑤ 渠道状态（`channels.json`）。
  - 按差距选 **1 个**动作，优先级：a) 新评论即回；b) 有访问无产品点击 → 改首屏/文内 CTA/置顶产品链接/落地页文案（先改最弱一环，A/B 留痕）；c) 有点击无订单 → 查定价/信任/结账与产品页文案，不盲目加量；d) 某文阅读高但 UTM 点击低 → 改该文标题/摘要/标签；e) 渠道单一或某渠道 3 次无回站 → 推进 `channels.json` 下一个 pending 渠道的一步（清单 PR / 目录提交 / 凭据就绪则发布）；f) outreach（配额开放时）；g) 站内/README/仓库小优化（结构化数据、内链、topics、README 入口）。
  - 配额：**外发类动作**（发新原创帖、outreach、新平台/清单/目录提交）每日合计 ≤1 且只在 12:00–23:59 CST 做；**A 线 dev.to 原创帖滚动 7 天 ≤3 篇（每周 2–3 篇）、相邻两篇 ≥72h、连续两篇不得同模板**（2027-01-01 22:20 CST 用户指令：平台审核对密集自动发布敏感、同模板易被识别；模板池 T1 故障排障 / T2 实测数据 / T3 故事复盘 / T4 上手教程 / T5 问答回应 / T6 对比评测，每篇在台账记 template）；outreach 按 `config.outreach`；同一渠道提交 1 次即止。**低风险站内/仓库优化** 00:00–11:59 也可做，但同一改动不重复。每次动作都必须记入 `STATE.md`「动作台账」（gap 证据 → 动作 → 预期指标 → 复检日）；当天确实没有合格动作时写「无合格动作 + 原因」，不硬凑、不刷。
  - **评论与私信转化（2027-01-01 22:20 CST 用户指令）**：每轮必查 A 线 dev.to 评论；外部评论当轮回复（≤24h、不重复）；评论中的真实需求 24h 内记入 STATE「需求台账」并映射到产品/文档/回复；dev.to 无私信 API，daily.dev / Hashnode 帖的评论与私信同轮只读复核。
- **每周一复盘**：订单、GoatCounter 访问/来源（`node scripts/analytics.mjs`）、dev.to 阅读/反应、star/Release 下载 → 写入 `STATE.md`「指标」，按 §5 决定加/减/停；同步更新 `channels.json` 状态。

## 5. 判定规则（先定规则，后执行）

- 任一动作连续 3 次尝试带来 0 次回站访问 → 停掉该动作，把配额与精力移到下一引擎。
- 回站访问 ≥30 但产品页点击 0 → 问题在转化：改文案/CTA，不再加量。
- 回站访问中产品页点击率 ≥10% 且仍 0 单 → 问题在定价或信任：检查产品页与结账。
- 首单出现 → 停损作废；复盘来源，把有效渠道加倍。
- 闸门沿用 `STATE.md`：D14（2027-01-11）改标题/标签；D30（2027-01-27）零单且无结账访问进收缩期；硬截止 2027-02-26 02:30 UTC。

### 5.1 产品线：三 SKU 价格阶梯（2026-12-29 10:05 CST 用户两次指出店铺「太单一」后修订；原「首单前不扩品」决策作废）

- 触发：用户截图店铺页只有 1 张卡片、右侧与下方大片空白 → 优化方向不是换模板，而是把 SKU 补到 3 个，桌面 3 列网格（1040px → 3×336px）刚好排满。
- 现产品线（单一真相：`config.json → productLine`）：

| role | 名称 | 价格 | 交付包 | Pocketsflow id / slug |
|---|---|---|---|---|
| primary | Agent Stack Brief — Support & Kit | PWYW 最低 $1 | kit zip（源码/数据/文档） | `6b330eb67c1bf84834553233` / `agent-stack-brief` |
| sample | Agent Stack Brief — Free Sample | 免费 | 最新一期 md + json 样品（留邮箱） | `6b3317d67c1bf84834583b37` / `agent-stack-brief-sample` |
| archive | Agent Stack Brief — Archive & Data Pack | $5 一口价 | 全部期数 JSON + CSV + Markdown + HTML 归档 | `6b3317e07c1bf84834583f3a` / `agent-stack-brief-archive` |

- 成功判据扩展：A 线任一付费 SKU（primary / archive）出现 ≥1 笔 `paid` 即成功；免费样品不计收入。`scripts/watch-orders.mjs` 已按 `productLine` 过滤 `paid:false` 并输出 `byProduct`。
- 交付包构建：`npm run pack:products`（`scripts/pack-products.mjs`，共用 `scripts/zip.mjs`）产出 sample / archive 两个 zip；kit 仍为 `npm run pack`。
- 已知平台固定项：免费样品在店铺网格显示 `$0.00`（产品页显示 `Free`），标题含 Free Sample 已足够清楚。
- 后续扩品仍需触发：首单后或出现明确需求再做第二付费层（Pro 订阅等），不提前建页。

### 5.2 店铺装修（2026-12-29 修订）

- 平台店铺是固定 SPA 模板（顶栏 + 搜索 + 3 列网格 + `Powered by Pocketsflow`），**没有品类/分区/自定义 CSS**；所以「按品类装修」不可行，改法是把 SKU 补成 3 个 + 三张统一视觉的封面（`assets/cover*.jpg`，构建自动复制到 `out/`，封面图上的 URL 已更新为新域名）。
- 平台固定、零成本改不了的项：店铺页 `<title>` = `agent | Pocketsflow`、产品页通用 `<title>`、页脚 Powered by。不为此付费或买域名。
- Link-in-Bio 创作者页 API 仍未开通（`GET /creator-pages` 404），不擅自创建。
- 后续只做触发式：点击率 ≥10% 仍 0 单或首单后，才改产品页文案顺序/封面。

## 6. 需用户配合（按优先级）

| 级别 | 事项 | 用户动作（耗时） | 交给我 | 之后我做什么 |
|---|---|---|---|---|
| ~~P0~~ | ~~Google Search Console~~ | **已取消（2026-12-29）**：Google 全系不可达，用户也打不开 | —— | 不依赖 Google；收录靠 IndexNow（Bing），测量靠 GoatCounter |
| ✓ | 站点统计 GoatCounter | **已完成（2026-12-29，AI 自行注册 `agentstackbrief`、改配置、自托管脚本上线、建只读 token）** | —— | 自动巡检用 `node scripts/analytics.mjs` 读当日/7 日访问与热门路径；凭据只存本机 `.workbuddy/goatcounter.txt` |
| ✓ | Pocketsflow 店铺与门面 | **已完成（2026-12-29）**：A 线迁到新业务 `agent.pocketsflow.com`（账户名/品牌 `Agent Stack Brief`、品牌蓝配色、独立产品页、品牌头像已上传、显示模式已切 `branded` 去真名）；旧业务 aiera 的旧 A 产品已下架 | —— | 已复核产品页、结账页、线上 CTA、交付 zip 与前台顶栏 |
| ✓ | **npm 发布 `agent-stack-deploy`** | **已完成（2026-12-31 12:33 CST）**：用户提供 granular publish token（本机 `.workbuddy/npm_token.txt`，不入库，7 天过期）；已发 `0.1.0` 与 `0.1.1`（latest），`npx agent-stack-deploy --help` / `list` 实测可用 | —— | 观察 npm 回站；只收 MCP server 的目录需先给 CLI 加 `mcp` server 模式，另行评估 |
| P1（新增） | **Bluesky 项目号** | 有账号：bsky.app → Settings → App Passwords → 新建并给我 handle + app password（2 分钟）。没账号但同意我运营：告诉我一个可用邮箱并确认，我注册项目号（需你点邮件确认，约 2 分钟） | handle + app password（存 `.workbuddy/bluesky.txt`，不入库） | 我用 atproto API 自动发新一期 / Release / 数据帖（带 `utm_source=bluesky`），观察回站 |
| P1（新增） | **Hashnode 跨站同步** | 登录 hashnode.com → Developer settings → Personal access token（2 分钟）；如无 publication 告诉我，我建议新建 | PAT + publication host（存 `.workbuddy/hashnode.txt`，不入库） | 我用 GraphQL API 把 4 篇 A 线文章 canonical 同步到 Hashnode，接新文自动同步，带 `utm_source=hashnode` |
| P2（新增） | **daily.dev** | 注册并登录 daily.dev（约 3 分钟）；新号需 250 rep 才能建议 source，但可直接 New Post 分享 | 或给登录态（profile），不给也行 | 我起草短帖文案与链接（带 UTM），你粘贴或我操作 |
| P2 | Hacker News / Reddit | 有号才做：先参与 1–2 周；出现强数据期时你写你发（各 10–15 分钟） | 账号名、是否已有号 | 供数据、链接与回复素材，公开接口监控 |
| P3（新增） | Product Hunt / 掘金 / V2EX / X | 有账号愿意开则给账号或 token；没有就跳过 | 账号/凭据或登录态 | 我准备文案/译文/图片；上线各 1 次 |
| P1 | Pocketsflow 收款 | 实名认证 + 绑定国内银行卡（提现前必做，不阻塞运营） | —— | 首单后给提现路径建议 |
| P3 | API key 轮换 | 运营稳定后轮换 DEV / Pocketsflow key | 新 key 存 GitHub Actions Secret | 复测发布与订单监测 |

> 以上需用户配合的项也会记在 `channels.json → channels[].status = needs_user` 与 `docs/authorizations.md`；每项只做 1 次，不做自动重试轰炸。

细则与逐步操作：`docs/authorizations.md`（GSC §1 已取消留档、Bing §2 可选、HN §3、Reddit §4、统计 §5 已由 AI 完成）。

## 7. 本周执行（2026-12-29 ~ 2027-01-04）

- [x] README 首屏加直达入口（最新一期 / 归档 / 月度 / Signals / RSS / 支持）
- [x] 常青数据页 `signals.html`（跨期汇总，Dataset JSON-LD，sitemap + IndexNow + 归档包）
- [x] GitHub Release v0.1.0（kit zip 资产）
- [ ] 收到 P0 token 后当天完成验证部署
- [x] 评论 #2（2026-12-29T23:52Z，文章 5405118 / id_code `42klj`，带官方 Registry 实测数据）
- [x] 评论 #3（2026-12-31T00:08Z / 08:08 CST，用户指示「今日重点是引流」当日配额：文章 5412496 / `@indexslate` MCP tool schema overhead，id_code `432kl`，用 12-29 Registry 全量统计为其 11 个 stdio server 采样定标；自链 5409505 带 `utm_content=outreach-5412496`；滚动周 3/3，下次 2027-01-04T23:46Z）
- [x] 原创数据帖 5409505（2026-12-29T23:54Z / 12-30 07:54 CST）：官方 MCP Registry 全量统计（6,813 active / 91% remote / 32% 本地包需必填值），tags mcp/ai/devtools/opensource，DEV 原创、canonical 自指
- [ ] 12 月月度聚合帖 1 篇（因 12-31 已发 Deploy Kit 发布文用掉本周第 2 篇原创额度，顺延到 2027-01-04 周一起，canonical 指 `/monthly/2026-12.html`）
- [x] 2026-12-31 Deploy Kit 产品线 + 免费引流项目：免费开源 `Airea2026/agent-stack-deploy`（MIT，6 免费配方，Release v0.1.0）+ 免费 Starter SKU +  Deploy Kit SKU；站点 `/deploy-kit.html`、5 SKU CTA、GoatCounter 产品点击事件；dev.to 发布文 5419241（canonical `/deploy-kit.html`，纳入 aLine）；存量 3 篇 CTA 刷新为 5 SKU
- [ ] GitHub：awesome-list 已核查——awesome-newsletters 只收有邮件订阅的 newsletter、两大 MCP awesome 清单只收 server/client/framework，均不符「明确接受 changelog/newsletter 栏目」的原则 → 本周不提 PR，不硬凑
- [ ] 2027-01-04 周复盘写入 `STATE.md`
- [x] 2026-12-30 A/C 线 dev.to 对比机制上线（`scripts/benchmark.mjs` + `config.devtoCompare`），每次巡检执行；首轮差距见 §2.1
- [x] 2026-12-30 18:31 CST 账号主页 bio 已由用户批准改为两条线并列中性简介（Agent Stack Brief + Cross-Border Rulebook，188 字符；`.workbuddy/pw/bio-update.mjs` 改 `/settings` 的 `profile[summary]`，线上复核一致）
- [x] 2026-12-30 18:40 CST 中性 UTM 归因 + 多渠道入口 + 固定双链 CTA 上线（`config.attribution` + `src/attribution.mjs`；存量 3 篇用 `scripts/apply-utm.mjs --apply` 改写，新发文章由 `publish-devto.mjs` 自动带；站内 CTA source=site、README source=github；A 线自有链接 UTM 17/17）
- [x] 2026-12-31 08:55 CST 用户指示「每次轮巡不仅统计数据，还要根据数据和差距做出相应动作；阵地不只 dev，找其它 AI / 可自主运营平台；需要配合的说明白」→ 新增 `channels.json` 渠道矩阵（site/devto/github 自主 active；npm P0、Bluesky P1、Hashnode P1、daily.dev P2、Reddit/HN P2、PH/掘金/V2EX/X P3 待用户；MCP 目录待产品形态）；§4 节拍改为「每次巡检 = 监控 + 诊断 + 1 个动作」；`config.attribution.channels` 预置新渠道 source；自动化提示词同步更新；STATE 新增「动作台账」。
