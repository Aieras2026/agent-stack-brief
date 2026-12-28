# 运行手册（写给任何接手本项目的人或 AI 会话）

先说结论：**日常不需要你**。三个工作流在 GitHub 上自己跑。需要人工判断的只有「每月复盘」和「触发判据时的转向」。本文件就是让一个全新会话在不看聊天记录的情况下也能接手。

## 1. 接手第一件事（按顺序读）

1. `STATE.md` —— 现在到哪一步、上次做了什么、指标多少；
2. `SPEC.md` —— 产品定义、判据、bootstrap 清单；
3. `config.json` —— 所有可调项（品牌、链接、价格、来源、每区条数上限）；
4. `out/history.json` —— 已发布期数与每期条数快照。

不要凭聊天记录推断状态；以仓库文件为准。

## 2. 每日（自动，无需干预）

`digest.yml`：`npm test` → `node src/build.mjs` → 提交 `out/` → 部署 Pages。
失败时：看 Actions 日志里 `[warn]` 行定位是哪个源；单源失败不影响出刊。

## 3. DEV 引流（选题文，手动触发）

自动全文周更已于 2026-12-28 退役（阅读低、内容重复）。`publish-devto.yml` 仅保留 `workflow_dispatch`；`scripts/publish-devto.mjs` 支持两种模式：

- `node scripts/publish-devto.mjs --article=<file.md> [--title= --description= --canonical= --tags=]`：发选题文。标题与已发布文章完全相同则跳过（防重）；`canonical` 默认 `siteUrl`，选题文应指向当天的归档页（`<siteUrl>/archive/YYYY-MM-DD.html`）。
- 无参数：7 天合订兜底（标题 `week ending <date>`）。

DEV 规则：AI 披露只用 DEV 原生标签（`ai_disclosure_level: fully_autonomous` → 作者行下的 **Fully Autonomous** 徽章），脚本发布时会带上；**正文里不再手写披露句或 `AI disclosure: fully_autonomous` 这类字段值**（与原生徽章重复，2026-12-28 已从三篇旧文中清除，并加了测试防回退）。不得改成第一人称人类口吻；不得在评论区自动回复（DEV 禁止 AI 自动评论）。

## 4. 每月复盘（AI 会话或人工，15 分钟）

数据来源：Pocketsflow 后台（访问、订单）/ DEV 后台（每篇 views、reactions）/ GitHub Insights（访客、star、Pages 流量）。
把结果写进 `STATE.md`「指标」一节，然后按 SPEC 第 5 节判据决定是否调整；每次调整只动 `config.json` 或文案文件，并在此文件末尾「变更记录」留一行。

## 5. 改动守则

- 改内容口径、来源、上限 → 只改 `config.json`；
- 改渲染 → 改 `src/render.mjs`，同步改 `test/render.test.mjs` 并保持 `npm test` 全绿；
- 新增数据源 → 在 `src/sources.mjs` 加函数并在 `collectAll` 注册，返回 `{ items, warnings }`，不抛异常；
- 提交信息：`chore(digest): YYYY-MM-DD`（自动）之外，一律 `feat|fix|docs: 说明`；
- 不引入依赖、不引入需要密钥的付费 API、不引入数据库。

## 6. 何时必须停下来找人

- 连续 3 天所有源都失败；
- Pocketsflow 提示需要补充身份资料、提现被暂停、出现退款/争议；
- DEV 删帖、限流或发来警告；
- 触发 SPEC 第 5 节的「换题」判据。

## 7. 变更记录

- 2026-12-28：建立本手册与种子包（L0，本地可跑，未发布）。
