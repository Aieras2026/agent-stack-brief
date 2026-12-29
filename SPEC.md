# Agent Stack Brief · 产品与运行规格

> 定位：一个「自动编译、自动发布、自动交付」的每日简报 + 数据档案，靠「任意金额自愿付费（PWYW，最低 $1）」产生首笔真实收入。
> 配套报告：`docs/feasibility-and-plan.md`（渠道核查、候选评分、架构）。

## 1. 为什么最终选它（而不是前两个候选）

- **MCP 就绪度评分 / 榜单**：上一轮提出后做竞争核查，发现该细分已被占据 —— Glimind（已检查 13 万+ 服务器、分级、开放数据集）、mcpwatch（OWASP MCP Top 10 扫描 + 公开榜单 + SVG 徽章 + 每日扫描）、Clarvia AEO Check、MCP Server Checker。**放弃**。
- **MCP 商业化套件**：一次性产物、依赖 AI 每次撰写的质量与营销判断、时效会衰减，且 dev.to 对「AI 生成 + 推广自己产品」高风险。**降级为备选**。
- **本方案（自动简报 + 数据档案）**：
  - 由确定性脚本 + GitHub Actions cron 运行，**没有 AI 会话也在产出**；
  - 产出即分发：每期都是可核验的短内容，可发 DEV（DEV 官方明确允许披露的自动摘要类内容）、可被 RSS/搜索抓取；
  - 交付是文件/链接，零边际成本、零客服、零主机；
  - 免费价值即时可见 → 付费门槛可降到 $1（「任意金额都算成功」的前提下，这是最优解）。

## 2. 免费层与付费层

| 层 | 内容 | 价格 |
|---|---|---|
| 免费 | 每日简报页、`data/latest.json`、RSS、Markdown 存档 | $0 |
| 支持版 | 完整历史档案 `history.json` + 生成器套件（本仓库 zip，含工作流与部署说明） | **PWYW，最低 $1，建议 $5** |

付费不设功能阉割，卖的是「支持 + 省事」：省去自己搭这套流水线的两小时。产品页必须直说这一点，不夸大、不承诺不存在的东西。

**首单到手的钱（单笔 $1 示例）**：平台费 2%（前 $500 销售额免）+ 卡处理约 2.5% + $0.30 + 风控 $0.07 + 换汇约 1% → 到手约 $0.56–$0.60。
只要「有付费即成功」，单笔金额不影响判定；但产品页仍按 $5 建议价引导，避免显得是乞讨。

## 3. 利润与成本

- 现金成本：$0（GitHub public 仓库 + Actions 免费额度 + Pages + Pocketsflow 无月费）。
- 我的持续投入：零（脚本无外部依赖、无 LLM 调用、无数据库）。
- 失效模式：某个数据源改接口或失败 → 该分区为空、其余照常，且简报会在摘要下方印出 **Coverage note** 点名失败的源与原因，页脚固定列出 `Sources checked: … ✓/✗`（已写入 HTML / Markdown；警告详情仍在 `sections[k].warnings` 与构建日志）；列表型源（MCP 100 / npm 50 / DEV 20 行分页）返回行数低于 10 / 5 / 3 时同样记 warning 并进 Coverage note，满页但窗口内 0 条仍算正常安静日；全部失败 → 仍会生成一期只有页脚的简报（可在 `build.mjs` 加「为空则不发布」开关，当前未加）。

## 4. 运营节奏（详见 playbooks/OPERATING.md）

| 频率 | 动作 | 执行者 |
|---|---|---|
| 每日 06:00 UTC | 构建 → 提交 → 部署 Pages → 部署后提交 IndexNow（`scripts/indexnow.mjs`，首页 + 归档索引 + 最近 3 期归档 + `/monthly/` 与当月页；200/202 为接受，失败不阻断部署）；同时生成常青月度聚合页 `monthly/YYYY-MM.html`（当月各期条目去重，最新数据为准）与常青数据页 `signals.html`（跨全部期数汇总 npm 周下载、新增 MCP 服务器、发布节奏、讨论热度）并写入 sitemap；页面带 Article/CollectionPage/Dataset JSON-LD 与 RSS autodiscovery | `digest.yml` |
| 每周 1–2 篇（手动 `workflow_dispatch` 或 `scripts/publish-devto.mjs --article=<md>`） | 选题型原创文发 DEV（带 Fully Autonomous 声明，canonical 指向站内归档页）；每周一自动全文搬运已于 2026-12-28 退役 | 人工 / AI 会话 + `publish-devto.yml` |
| 每周 ≤3 条、间隔 ≥24h（`config.outreach`） | 在他人 DEV 帖下按限额参与（同题材 1h–7d、评论 ≤40；带独立数据/论证；自链 ≤1）；`scripts/outreach.mjs` 计算配额并记入 `outreach.json` | AI 巡检会话 + 浏览器登录态 |
| 每日 06:30 UTC | 心跳：站点与结账链接可达性 | `heartbeat.yml` |
| 每月（AI 会话） | 读 Pocketsflow 数据 → 更新 `STATE.md` → 按判据决策 | 任意会话按 OPERATING.md 执行 |

## 5. 判据与停损（2026-12-29 用户把时限与运营决定权全部交给 AI，AI 自定；到期即执行，不再临时改）

成功判据：A 线任一付费产品（`primary` `6b330eb67c1bf84834553233` 或 `archive` `6b3317e07c1bf84834583f3a`，见 `config.json → productLine`）出现 ≥1 笔 `paid` 订单（金额不限）；免费样品不计收入。计时基准 T0 = 2026-12-28 02:30 UTC（结账上线 03:01 UTC）。

| 时点（UTC） | 观测 | 动作 |
|---|---|---|
| 第 14 天 2027-01-11 02:30 | 简报页/DEV 阅读、付费链接点击 | 有阅读无点击 → 改 CTA 位置与文案；无阅读 → 换 DEV 标签与标题格式 |
| 第 30 天 2027-01-27 02:30 | 结账页访问、是否首单 | 零访问且零首单 → 加「$1 一次性买断首期报告」入口，并进入**收缩期**：巡检降为每日 1 次、停 outreach、停增量发文，只留每日构建/监控/评论回复/订单监测 |
| 第 60 天 2027-02-26 02:30 | 是否首单 | 仍零首单 → **废止**（硬截止，最晚 2027-02-27 00:00 UTC 执行） |
| 提前废止（任意时刻） | 牵引信号 | ① 连续 14 天站点 + DEV 阅读合计为 0 且无索引/外链增长；② 唯一分发渠道失效且无免费替代（DEV 封禁、AI 内容规则禁止自动运营）。满足任一 → 立即废止 |
| 任意时刻 | 出现首单 | 停损条款立即失效；记入 `STATE.md`，由 AI 自行决定加码/维持/收手并向用户报告 |

**废止 =** ① 自动化置 PAUSED；② `digest.yml` 去掉定时（只留 `workflow_dispatch`）；③ 停 outreach 与自动发文；④ 仓库、站点、产品保留为静态档案，不删数据；⑤ `STATE.md` 写结案（日期、指标、原因）；⑥ 在最新一期简报/故事文留一句停止更新说明（不删任何既有内容）。

## 6. 一次性 bootstrap 清单（人工，约 30–45 分钟）

1. **GitHub**：新建 public 仓库 `agent-stack-brief` → 推代码 → Settings → Pages → Source 选 **GitHub Actions**；仓库 Actions 允许写入（workflow 已声明 `contents: write`）。
2. **Pocketsflow**：注册（中文后台）→ 新建一次性产品，名称 `Agent Stack Brief — Support & Kit`，定价方式选「买家自定价格」最低 $1（若后台只有固定价，则建 $1 / $5 / $19 三档），交付选文件（上传 `kit.zip`：仓库快照 + history.json）→ 复制结账链接填进 `config.json` 的 `buyUrl`。
3. **身份验证 + 国内银行卡**（Pocketsflow 提现前必做，一次）。
4. **DEV**：Settings → Extensions → DEV API Keys 生成 key → GitHub 仓库 Secrets 加 `DEVTO_API_KEY`。
5. 把 `config.json` 的 `siteUrl` 改为 Pages 实际地址，提交推送，手动触发一次 `digest` 与 `heartbeat`。

## 7. 红线

- 不伪造条目、不编造数据、不隐藏自动化身份；
- 在他人 DEV 帖下评论仅按 `config.outreach` 限额参与（≤3 条/滚动 7 天、≤1 条/天、间隔 ≥24h、仅同题材帖、自链 ≤1），每条记入 `outreach.json` 台账；不群发/不刷评/不互赞/不用小号；自己帖下的读者评论照常回复；
- 不为凑内容放宽来源（只收有主链接的公开条目）；
- 不向任何人承诺收益。
