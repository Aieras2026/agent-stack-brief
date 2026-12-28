# STATE

- 阶段：**L1 已上线，首单计时中** —— 站点、结账、订单监测全部在线
- 最后更新：2026-12-28
- 当前项目：Agent Stack Brief（自动简报 + 数据档案，PWYW 最低 $1）
- 仓库：https://github.com/Aieras2026/agent-stack-brief
- 正式站点：https://aieras2026.github.io/agent-stack-brief/
- 结账页（产品页）：https://aiera.pocketsflow.com/agent-stack-brief
- 后台产品 ID：`6b31d0811a0304738e7c09c2`（slug `agent-stack-brief`，PWYW min $1）

## 首单计时

| 节点 | 时间（UTC） | 说明 |
|---|---|---|
| T0 决定执行 | 2026-12-28 02:30 | 用户拍板「一步步实现」 |
| T1 结账上线 | 2026-12-28 03:01 | Pocketsflow 产品发布；正式站点 CTA 实测可走通到结账页（Pay $1.00） |
| T2 首单 | 待定 | 第一笔真实第三方付款；用时 = T2 − T1；由 `orders.yml` 每 6 小时监测并自动开 Issue |

## 已完成

- 调研与评分：`docs/feasibility-and-plan.md`
- 竞品核查（2026-12-28）：MCP 就绪度评分/榜单赛道已被 Glimind、mcpwatch、Clarvia、MCP Server Checker 占据 → 放弃该方向
- 种子包：`src/`（采集 + 渲染 + 构建，零依赖）、`test/`（5 项单测通过）、`out/`（真实数据已生成）
- GitHub 仓库：https://github.com/Aieras2026/agent-stack-brief
- GitHub Pages 已开启；`digest.yml` 首次部署成功：线上 2026-12-28 期 total=11（mcp 2、gh 2、npm 6、devto 1），自动提交 `aed2d19`
- Pocketsflow 产品已创建并发布（官方 API）：`Agent Stack Brief — Support & Kit`，PWYW 最低 $1，交付文件 `agent-stack-brief-kit.zip`（31 KB，含生成器与当前档案）
- 端到端实测（无痕语境）：站点首页 → 产品页 → 结账页（`/checkout/clientSecret/...`，Pay $1.00，邮箱输入框）
- 订单监测：`scripts/watch-orders.mjs` + `.github/workflows/orders.yml`（每 6 小时）：只写聚合指标到 `metrics.json`（不写买家信息）；首单自动开 Issue；密钥存于 Actions Secret `PF_API_KEY`，不入库
- 店铺站点地图已收录：`https://aiera.pocketsflow.com/sitemap.xml`（lastmod 2026-12-28）
- `config.json`：`siteUrl`、`buyUrl`、`productId` 已填；`buyUrl` 为空时自动隐藏 CTA
- 测试修正：隐藏 CTA 的用例改用显式空 `buyUrl` 配置，不依赖线上配置
- 文案与步骤：`playbooks/POCKETSFLOW.md`

## 待办

- [ ] 绑定 `DEVTO_API_KEY` 到 GitHub Secrets（发稿前，当前缺省跳过）
- [ ] Pocketsflow 实名 + 国内银行卡（提现前）
- [ ] 第 14 / 30 / 60 天判据复盘（见 `SPEC.md` 第 5 节）

## 指标

| 日期（UTC） | 付费订单 | 收款（USD） | 备注 |
|---|---|---|---|
| 2026-12-28 | 0 | 0 | 监测起点；`metrics.json` 由 `orders.yml` 维护 |

## 决策日志

- 2026-12-28：用户拍板「做可自主运营的，金额不限，有付费即成功」→ 自动简报方案。
- 2026-12-28：用户拍板「按这个一步步实现」，进入 L1 发布。
- 2026-12-28：用户提供 Pocketsflow 实时 API key；通过官方 API 建品、挂交付文件、发布，启用 GitHub Pages，并接入订单监测。
