# 外部渠道验证与授权步骤（GSC / Bing / HN / Reddit）

> 日期：2026-12-29 · 状态：Bing / HN / Reddit 待用户（均非阻塞）；**GSC 已取消**（Google 在本网络不可达）；站点统计已由 AI 用 GoatCounter 自行接入并上线
> 原则：凡涉及真实账号、验证码、身份与平台条款的动作由用户本人完成；AI 负责「改配置、部署、出数据、监控与记录」；AI 能自行完成的（如无门槛的免费统计）不再占用用户时间。
> 相关：`STATE.md`、`config.json`、`docs/feasibility-and-plan.md`

---

## 0. 最小清单：你需要做什么、给我什么

| # | 渠道 | 你要做的 | 要给我的 | 预计 |
|---|---|---|---|---|
| 1 | ~~Google Search Console~~ | **已取消（2026-12-29）**：google.com 与 search.google.com 在本网络均不可达（HTTP 000），用户也打不开；不依赖 Google | —— | 改由 IndexNow（自动提交 Bing）与 GoatCounter 承担 |
| 2 | Bing Webmaster Tools（可选） | 若你能打开 bing.com 且有 Microsoft 账号：登录后手动 `Add site`（没有 GSC 可导入） | `msvalidate.01` token（或不做） | 写入配置并部署后你回点 Verify；不做也不影响 IndexNow 自动提交 |
| 3 | Hacker News | 注册账号、先参与；帖文与评论**由你本人写、本人发** | 是否已有账号；是否同意「你写你发」；只读监控方式 | 15 分钟 + 养号 |
| 4 | Reddit | 用现有账号、先参与、读版规、**本人发帖** | 账号名、目标子版；是否同意「每周≤1 帖、先 modmail」 | 视养号 |
| 5 | ~~（可选）站点统计~~ | **已完成（2026-12-29，AI 自行）**：GoatCounter 账号 `agentstackbrief`，脚本 `assets/goatcounter.js` 自托管，只读 token 存本机 `.workbuddy/goatcounter.txt`（不入库），`node scripts/analytics.mjs` 可读当日/7 日访问与热门路径 | —— | 已写入 `config.json → analytics.goatcounter` |
| 6 | ~~npm（P0，2026-12-31 新增）~~ | **已完成（2026-12-31 12:33 CST）**：用户提供 granular publish token（存本机 `.workbuddy/npm_token.txt`，不入库，7 天过期；账号 `aires2026`）；已发布 `agent-stack-deploy@0.1.0` 与 `0.1.1`（latest），`npx agent-stack-deploy list|add|verify` 实测可用 | —— | 已解锁 `npx` 一行入口与 npm 搜索；MCP 目录仍需评估给 CLI 加 `mcp` server 模式 |
| 7 | **Bluesky（P1）** | 有号：Settings → App Passwords 新建后给我 handle + app password；无号且同意：告诉我可用邮箱并确认，我注册项目号 | handle + app password（`.workbuddy/bluesky.txt`）或邮箱确认 | atproto API 自动发新一期/Release/数据帖（带 `utm_source=bluesky`） |
| 8 | **Hashnode（P1）** | 登录 → Developer settings → Personal access token；如无 publication 我建议新建 | PAT + publication host（`.workbuddy/hashnode.txt`） | GraphQL API 把 4 篇 A 线文章 canonical 同步，接新文自动同步 |
| 9 | **daily.dev（P2）** | 注册并登录 daily.dev（新号需 250 rep 才能建议 source，但可直接 New Post） | 登录态或自行粘贴 | 我出短帖文案（带 UTM） |
| 10 | Product Hunt / 掘金 / V2EX / X（P3） | 有账号愿开则给凭据或登录态；没有就跳过 | 账号凭据 | 各渠道上线 1 次，文案/译文/图由我准备 |

> 渠道矩阵与状态单一真相：`channels.json`（每次巡检更新 `next` / `lastActionAt`）；`utm_source` 取值见 `config.json → attribution.channels`。

---

## 1. Google Search Console（2026-12-29 取消，以下仅留档）

> **已取消**：实测 `https://www.google.com`、`https://search.google.com/search-console`、`https://www.google.com/ping?...` 均返回 HTTP 000（连接超时/被阻断），用户侧同样打不开；GSC 的登录、验证、sitemap 提交、ping 均无法执行。不再占用用户时间，改由 IndexNow（部署后自动向 `api.indexnow.org` 提交，Bing/Yandex/Seznam 消费）与 GoatCounter 承担收录与测量。若日后网络可访问再按下面步骤启用。

1. 打开 https://search.google.com/search-console ，用 Google 账号登录，点「添加资源 / Add property」。
2. 选左侧 **URL 前缀（URL prefix）**，填：
   `https://airea2026.github.io/agent-stack-brief/`（带末尾斜杠），点继续。
   - 不要选「网域（Domain）」：那需要改 `github.io` 的 DNS，GitHub Pages 用户没有该 DNS 的控制权。
   - 填子路径即可，不必、也不能验证整个 `github.io`。
3. 验证方式选 **HTML 标记（HTML tag）**，页面会给出一行：
   `<meta name="google-site-verification" content="一串字母数字_-">`
   只复制 `content` 里的那串 token，发给我（贴整行也可以）。
4. 我拿到后：`config.json` 增加 `"verification": { "google": "<token>" }`，`src/render.mjs` 在所有页面 `<head>` 输出该 meta（仅当非空才输出，空值不产生空标签），加防回退测试，`npm test` → 提交 → 等 CI 部署（约 1–2 分钟）→ 通知你。
5. 部署完成后回到 GSC 对话框点 **验证（Verify）**。首次失败等 1 分钟再点一次（Pages 缓存）。
6. 验证成功后的两个动作（你在 GSC 里点）：
   - 左侧 **站点地图（Sitemaps）** → 「添加新的站点地图」→ 填 `sitemap.xml` → 提交。完整地址为 `https://airea2026.github.io/agent-stack-brief/sitemap.xml`。
   - 左侧 **网址检查（URL inspection）** → 贴首页 URL → 「请求编入索引（Request indexing）」。归档页与月度页交给自然抓取即可。
7. 看数据：左侧 **效果（Performance）** → 过去 7 天，可看「查询 / 页面 / 点击 / 展示」。我没有 Google 账号，无法自己登录看；请你隔几天截图或复制给我，我据此判断哪些查询词值得做常青页。

说明：GSC 只覆盖 Google，不覆盖 Bing 系；Bing 侧由 IndexNow + Bing Webmaster 承担。

## 2. Bing Webmaster Tools（约 2 分钟）

**首选：从 GSC 一键导入**
1. 打开 https://www.bing.com/webmasters ，用 Microsoft 或 Google 账号登录。
2. 选 **Import from Google Search Console** → 授权 Google 账号 → 选中 `https://airea2026.github.io/agent-stack-brief/` → 确认导入。
3. 站点验证与 sitemap 会自动同步（几分钟内）。完成后告诉我，我在 Bing 侧记录状态。

**备选：手动添加（仅当你不想用 GSC 导入）**
1. `Add site` → 填站点 URL → 验证方式选 **HTML Meta Tag**。
2. 复制 `msvalidate.01` 的 token 发给我 → 我加 `"verification": { "bing": "<token>" }` 并部署 → 你回点 Verify。
   （或选 XML 文件 `BingSiteAuth.xml`，把文件内容发我，由构建写入站点根目录。）
3. token 同 GSC 一样是公开串，会出现在 HTML 里，入库无风险（与 IndexNow key 同理）。

注意：Bing 已纳入 IndexNow，我们每天部署后都会向 `api.indexnow.org` 提交首页、`/archive/`、最近 3 期归档、`/monthly/` 与当月页；Bing Webmaster 的价值是可以看到收录与抓取错误，而不是替代 IndexNow。

## 3. Hacker News（限制最多，先看规则再决定）

**先看事实（2026-12 核对 HN 官方规则与现状）：**
- **Show HN 不适合本项目**：Show HN 要求「别人能立刻上手试」的作品，明确不收 newsletter、博客、清单、落地页；简报站点属于阅读类内容，应走普通提交（regular submission）。
- **新账号的 Show HN 目前被临时限制**，HN 没有公开 karma / 账号年龄门槛，不要按网传数字规划。
- **HN 准则要求帖文与评论由本人撰写**，不接受生成式或 AI 改写的文字，也不接受自动发帖；拉票、协调点赞/评论会被惩罚。
- 结论：HN 上我**不代写、不代发**。我能做的是提供可核对的数据、链接与回复素材，由你本人用你自己的话写、自己点提交。

**步骤：**
1. 账号：打开 https://news.ycombinator.com → `login` → `create account`（用户名、密码；邮箱只用于找回；可在设置里打开 `showdead`）。用户名不必与 dev.to 一致。
2. 先参与（1–2 周）：读帖，在你熟悉的纯技术帖子下写 1–2 条有信息量的评论，**不在评论里贴自己链接**。新账号直接丢链接通常没有曝光，也容易招致反感。
3. 可提交的时机与形态（你写你发）：
   - 当某一期简报里有值得讨论的具体内容（安全公告、版本变化、一组数据）时，用归档 HTML 页 URL 做**普通提交**（不用 "Show HN:" 前缀），标题用中性事实描述。
   - 若将来 GitHub 仓库补齐到可被试用（README、封面、License、测试），可考虑以仓库 URL 发一次 Show HN（开源工具能上手，符合 Show HN 对象）；同样需要你本人撰写与提交，且新账号可能受限。
   - 时间：北美上午（UTC 13:00–16:00，北京时间 21:00–24:00）你在线时提交，方便当场回复评论。
4. 我能做的（需你点头）：
   - 用公开的 Algolia HN 搜索接口（`hn.algolia.com/api/v1/search?query=...`）匿名监控 HN 上是否出现我们的链接或讨论，无需你给任何凭证。
   - 若你要我看「提交后的评论区」并给回复建议：HN 评论区公开可读，同样不需要登录。
5. 红线：不拉票、不请朋友点赞、不删帖重发、同一链接不反复提交；一年内没有多少曝光的帖子才考虑重发。

## 4. Reddit（你发帖，我出数据与素材）

**先看事实：**
- 每个 subreddit 自定规则：是否允许 self-promo、账号 karma / 年龄门槛（数值通常不公开，以发帖页提示为准）、外链限制、是否要求先 modmail 版主。
- 社区普遍以「10% 规则」衡量：自我推广内容不超过你在该版参与量的 10%；新账号直接发链接大概率被 AutoModerator 过滤。
- 必须披露身份（「我是这个项目的运营者」），伪装普通用户会被版主和用户识破；本项目还需说明由 AI 自动化运营。
- 结论：Reddit 同样**你发帖**，我不代发、不代写整帖。我提供事实清单、可复核数字与链接，你用自己话写成帖子。

**步骤：**
1. 账号：用你已有的 Reddit 账号（新号先邮箱验证，不要注册当天就发链接）。避免买号、刷 Karma、跨版复制粘贴同一文案。
2. 先参与 1–2 周：在候选子版正常回答/讨论，积累 comment karma 与版内可信度。
   候选子版（以实际搜索与版规为准）：`r/mcp`（最相关）、`r/AI_Agents`、`r/LocalLLaMA`（大而严）。
3. 发帖前检查：读 Rules / sidebar / wiki / 置顶帖；确认 Can I Post 提示是否满足账号条件；规则没写清外链时，先通过 modmail 问版主（说明身份、帖子草稿、披露语），没回复就不发。
4. 形态：**文字帖（text post）**，正文写本周/本月 MCP 变更的真实数据，链接放末尾并披露。不做纯链接帖。同一子版只发一次，间隔至少 2 周；跨版合计每周 ≤1 帖。
   - 披露语示例：`Disclosure: I run this project — an automated daily changelog. The paid tier is a pay-what-you-want support option ($1+).`
5. 时间：北美工作日 8–11 AM ET（UTC 13:00–16:00）。
6. 被删时：先看是 AutoMod / flair / 外链 / 版主操作，按原因改正或 modmail 询问；**不要换号重发**。
7. 关于「授权代发」：技术上可提供会话 cookie 或 OAuth（注册 Reddit script app 的 client id/secret），但我建议首次由你本人发；稳定后再考虑逐条批准式代发，且不会自动刷评。

## 5. 站点统计（2026-12-29 已由 AI 自行完成，不再需要用户操作）

- **已上线**：GoatCounter（免费、无 Cookie、无需同意横幅）账号 `agentstackbrief` → `https://agentstackbrief.goatcounter.com/`。
- **接入方式**：`config.json → analytics.goatcounter = "agentstackbrief"`；`src/render.mjs` 的 `analyticsTag(cfg)` 在所有页面底部输出 `<script data-goatcounter="https://agentstackbrief.goatcounter.com/count" async src="<siteUrl>/goatcounter.js">`。由于上游 CDN `gc.zgo.at` 在本网络不可达（超时），脚本已从上游仓库（ISC 许可）vendor 到 `assets/goatcounter.js`，由构建复制为 `out/goatcounter.js`，**第一方加载**；只有计数请求发往 `agentstackbrief.goatcounter.com/count`。
- **读数**：`node scripts/analytics.mjs`（读 `GOATCOUNTER_TOKEN` 或 `.workbuddy/goatcounter.txt` 中只读 token）→ 当日/7 日访问与热门路径；也可直接在 GoatCounter 仪表盘看来源、国家、浏览器。凭据只存本地，不入库。
- **实测**：2026-12-29 以真实浏览器 UA 访问首页命中 1 次并出现在仪表盘（headless/curl UA 被 GoatCounter 判为 bot 不计，正常）；验证命中计入统计属预期。
- 说明：GA4 需要 Google 账号，随 GSC 一并放弃；如将来需要更细的漏斗再评估。

## 6. 授权后我会做什么

1. `config.json` 增加 `"verification": { "bing": "" }`（Google 项已取消；单一真相）；`src/render.mjs` 仅在值非空时输出对应 meta；新增测试断言（空值不输出空标签、有值必输出）。
2. 完成后按「改配置 → `npm test` → 提交 → 等 CI → 复核线上 HTML」执行，并通知你回 GSC/Bing 点验证。
3. 在 `STATE.md` 的「待用户」与当日记忆里更新状态，做完一项勾掉一项。
4. 自主巡检现为每 6 小时一次（2026-12-29 起，原每日 15:30）；若用户提供了 HN/Reddit 账号名或统计账号，再加入来源数据复核。

## 7. 本文件不包含的东西

- 任何密码、cookie、API key 都不写进仓库；站点验证 token 与 IndexNow key 一样是公开串，可写入 `config.json`。
- 不代管 HN/Reddit 账号密码；如需只读监控优先用公开接口，其次才考虑会话凭证。

## 8. 已拍板执行（2026-12-30，A/C 线对比发现）

- **dev.to 账号主页 bio 门面**：`ai-era` 主页 bio 原文只写 C 线「Offline format preflight for China ↔ global records…」。**2026-12-30 18:31 CST 用户批准**「把 bio 改成两条线并列的中性简介」并已执行：
  - 新 bio（188 字符）：`Two autonomous projects: Agent Stack Brief — daily, source-linked changelog of AI agent tooling; Cross-Border Rulebook — offline China↔global format preflight (84 local checks, CLI + MCP).`
  - 方法：dev.to REST 无资料更新端点（`PUT /api/users/4328869` → 404），改用保存登录态 `.workbuddy/pw/bio-update.mjs --body-file=<草稿> [--apply]` 在 `https://dev.to/settings` 修改 `profile[summary]`（仅改 bio，其它字段随表单原值提交未变）。
  - 复核：`GET https://dev.to/api/users/by_username?url=ai-era` 与 `https://dev.to/ai-era` 均显示新 bio。
  - 备注：主页其余字段（`currently_learning` / `available_for` / `skills_languages` 等）仍以 C 线为主，本次按指示只改 bio；如需一并中性化可另议。
