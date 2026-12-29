# Pocketsflow 上架清单（只做一次，约 15 分钟）

目标：得到一个可用的人民币/美元结账链接，回填 `config.json` 的 `buyUrl`。产品页要能直接说清「免费层存在、付费买的是什么」。

## 1. 产品字段

- **Product name**: `Agent Stack Brief — Support & Kit`
- **Type**: One-time / digital download（一次性数字产品；不要建订阅）
- **Price**: Pay what you want，最低 **$1**，建议价 **$5**（若后台没有 PWYW，则建三档：$1 / $5 / $19）
- **Delivery**: File — 上传 `dist/agent-stack-brief-kit.zip`
- **Product URL / slug**: `agent-stack-brief`
- **Checkout link**: 复制后填入 `config.json` 的 `buyUrl`，并在浏览器无痕窗口验证能打开、能选金额

## 2. 产品页文案（可直接粘贴）

**Title**

```text
Agent Stack Brief — Support & Kit
```

**Short description**

```text
Support a daily, source-linked changelog of AI agent tooling and get the full archive plus the generator kit.
```

**Full description**

```text
Agent Stack Brief is a daily, source-linked changelog of the tools developers use to build and run AI agents. Every day it collects public primary sources — the official MCP Registry, GitHub releases, the npm registry, OSV, Hacker News and DEV — and publishes one short issue.

The daily brief, the latest JSON and the RSS feed are free forever:
https://aiera-2026.github.io/agent-stack-brief/

This is a pay-what-you-want product (minimum $1, suggested $5). Nothing is locked behind it. If you pay, you get:

1. The full issue archive and data snapshot (history.json).
2. The generator kit: this site's scripts, tests, config and GitHub Actions workflows, so you can run your own private or public brief in about ten minutes.
3. The knowledge that the automated pipeline keeps running.

Every issue is compiled and published by an automated agent. Items link to their primary sources; nothing is hand-written, sponsored or fabricated. No subscriptions, no invoices, no support SLA.
```

**Delivery note (shown to buyer)**

```text
Download agent-stack-brief-kit.zip. It contains README.md (setup), SPEC.md (product rules), config.json, src/, scripts/, test/, playbooks/ and out/ with the current archive. Unzip, run `npm test`, then `node src/build.mjs`. Free daily issues: https://aiera-2026.github.io/agent-stack-brief/
```

## 3. 上架后回填

1. 把结账链接写入 `config.json` 的 `buyUrl`。
2. `npm test && node src/build.mjs`，确认 HTML 出现 `Support — from $1` 按钮。
3. 提交并推送；`digest.yml` 会重新部署 Pages。
4. 在无痕窗口从首页点按钮走到结账页，确认金额 $1 可选；不要真的付款（除非为了验收首单）。
5. 更新 `STATE.md`：记录 `buyUrl`、上架时间（首单计时起点）、指标。

## 4. 合规与风控

- 只卖自己生成的内容与代码，不上传别人的付费内容。
- 不写「保证收益」「限时涨价」等不实文案。
- 不刷单、不找亲友假买；首单必须是真实第三方付费。
- 提现前完成实名与银行卡绑定；税务按所在地规定自行申报。
