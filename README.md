# OurYearbook — Classmate Memory Lane

一本由真实同学共同书写、可以长期增补的班级纪念册：班级主页按年份成册，每个回忆由不同同学署名补充各自视角，未来信件到指定日期才解锁。

- **线上地址**：https://ouryearbook.pagecleans.com （自定义域名；`https://ouryearbook.ariflim813.workers.dev` 仍然可用）
- **健康检查**：https://ouryearbook.pagecleans.com/api/health（返回 D1 与 R2 的连通状态）
- **需求文档**：`海外电子同学录_Novable_UI生成需求_MVP.md`
- **技术栈**：TanStack Start (SSR) + React 19 + Tailwind CSS 4 + Radix UI，运行在 Cloudflare Workers 上，数据落 **D1**，照片落 **R2**

## 页面清单与路由

| 路由 | 页面 | 关键交互 |
|---|---|---|
| `/` | 营销欢迎页 | 建班、凭邀请加入、预览示例班级 |
| `/auth` | 登录/注册 | 邮箱 + 密码（≥10 位，PBKDF2 存哈希）、切换登录/注册、登录后回到原页面 |
| `/classes` | 我的班级 | 班级封面卡、本月周年回顾、最近新增、邀请码加入弹窗 |
| `/classes/new` | 创建班级 | 学校/年份/书名/封面（含上传到 R2）/隐私，成功后生成可复制邀请链接 |
| `/join/:token` | 邀请加入 | 校验 token、确认昵称、加入班级 |
| `/classes/:classId` | **班级纪念册主页** | 封面、最近新增、值得重访、纵向年度目录、同学预览、信件入口、邀请弹窗 |
| `/classes/:classId/years/:year` | 年份章节 | 按事件时间排序、标签筛选、上下年份切换 |
| `/classes/:classId/memories/:memoryId` | **回忆详情** | 署名故事段落、照片灯箱、同学列表、评论（回复/举报/删除自己的）、相关回忆、创建者/管理员可改事件详情 |
| `/classes/:classId/memories/new` | 创建回忆 | 标题/日期/照片上传（进度+重试）、参与者、标签、重复事件提示 |
| `/classes/:classId/classmates` | 同学名录 | 肖像网格、只显示已加入且同意展示的人、邀请入口 |
| `/members/:memberId` | 个人档案 | 简介、所属班级、参与回忆、本人可编辑、可关闭名录展示 |
| `/letters` | 未来信箱 | 已封/已开、解锁前可编辑/撤回自己写的信、屏蔽/举报 |
| `/letters/new` | 写未来信 | 选班级/收件人/开启日期（含 1·3·5·10 年快捷）、信封预览 |
| `/settings` | 设置与通知 | 周年邮件、信件邮件（默认关闭）、频率、名录可见性、导出 JSON |
| `/forgot-password` | 忘记密码 | 输入邮箱，响应不区分账号是否存在；未配邮件时明确说明「邮件还没开」 |
| `/reset-password?token=` | 设置新密码 | 链接一次性、1 小时过期；改密后**清空该账号所有会话** |
| `/privacy` | 隐私说明 | 存了什么、放在哪、谁能看、留多久、怎么删 |
| `/terms` | 使用条款 | 16+、班级所有者权限、可发布内容、举报与审核、免责 |
| `/api/health` | 部署自检 | 报告 D1 表数量、R2 put/head 是否可用 |
| `/api/maintenance` | 每日维护（带密钥） | D1 快照进 R2、清理过期会话/重置令牌/限流行、解锁信与周年提醒、发件箱 |
| `/media/*` | 媒体出口 | 从 R2 流式返回用户上传的照片（ETag + 304）；`backups/`、`health/` 前缀一律 404 |

## 架构

```
浏览器 ──server fn (RPC)──► src/lib/api.ts ──► src/server/{ctx,repo,auth,media,schema}.ts
                                   │                        │
                                   │                        ├─► D1  (users/classes/memories/…)
                                   └─► 根路由 loader 预取     └─► R2  (uploads/{userId}/{id}.jpg)
```

- **`src/lib/api.ts`**：所有 `createServerFn` 都在这里，客户端只 import 这一层。真正的服务端代码（`src/server/**`）在 handler 内部用动态 `import()` 引入，因此不会进客户端包，也绕开了 TanStack Start 对 `**/server/**` 的客户端导入保护。
- **`src/server/schema.ts`**：**不再在运行时建表或灌数据**。表结构由 `migrations/*.sql` 管理，`assertSchema()` 只做一次廉价的「迁移是否已应用」检查，缺表时抛出可读错误。
- **`src/server/auth.ts`**：`oy_session` 会话 cookie（HttpOnly / Secure / SameSite=Lax，30 天滑动 + 180 天绝对上限）。**未登录就是未登录**——不会替访客创建任何账号。另有基于 D1 的固定窗口限流（注册 20/时/IP、登录 10/15 分/账号 + 40/15 分/IP）。
- **`src/server/repo.ts`**：所有读写与鉴权。`bootstrap()` 返回整份快照；未解锁的信件在服务端就把 `body` 摘掉，前端拿不到正文。
- **`src/server/media.ts`**：`storePhoto()` 校验 `data:image/*`、≤5MB、并**按魔数校验真实文件头**（JPEG/PNG/WebP/AVIF）后写 R2；`reserveUploadQuota()` 限制每人每天 40 张 / 40MB；`serveMedia()` 负责 ETag/304、immutable 缓存与路径穿越防护。
- **`src/server/email.ts`**：邮件是**可选基础设施**。没有 `EMAIL_API_KEY` 时 `emailConfigured()` 为 false，注册/写信一切照旧，只是不排队、不发信，页面如实写「邮件还没开」。有 key 时走 Resend，先写 `email_outbox` 再异步发——发信失败不会让用户的动作失败（最多重试 3 次，错误记在 `last_error`）。
- **`src/server/ops.ts`**：密码重置 + 每日维护。重置令牌只存 SHA-256 哈希、1 小时过期、一次性；改密后 `endAllSessions()`。`runMaintenance()` 幂等：备份每天只做一次（`system_state` 占位）、通知逐条 `INSERT OR IGNORE` 认领，所以调用几次结果都一样。
- **静态资源 vs R2**：示例照片随应用发布在 `public/media/demo/*`，由 Cloudflare 静态资源层直接返回；只有用户上传的 `/media/uploads/*` 会进 Worker 再到 R2。

## 组件结构

```
src/
  lib/
    yearbook-data.ts   # 类型 + 虚构种子数据（8 位同学 / 7 个事件 / 3 个年份 / 4 封信）
    store.tsx          # StoreProvider：服务端快照 + 乐观更新 + 变更后重新拉取
    api.ts             # 所有 server function（读写 D1 / R2，客户端唯一入口）
    api-types.ts       # 前后端共用的输入/输出类型
    reveal.ts          # 滚动揭示（IntersectionObserver + 滚动兜底）
    format.ts          # 事件日期区间、倒计时、单复数等格式化
    image.ts           # 浏览器端图片压缩（上传前降采样）
  server/
    env.ts             # D1/R2 绑定的最小类型与读取
    schema.ts          # 迁移就绪检查（不再运行时建表）
    password.ts        # PBKDF2 哈希 / 校验（WebCrypto）
    auth.ts            # 会话 cookie、滑动续期、限流
    repo.ts            # 查询与写操作、成员鉴权、示例班级只读、举报
    media.ts           # R2 读写
    email.ts           # Resend 传输、发件箱排队与冲刷、三种邮件模板
    ops.ts             # 密码重置、每日维护（备份/清理/通知）
    ctx.ts             # serverCtx / writeCtx
  components/yearbook/
    site-nav.tsx       # 顶部导航 + 账户菜单 + 页脚
    search-dialog.tsx  # ⌘K 搜索回忆/同学
    avatar.tsx         # 头像与头像堆叠
    ui.tsx             # PageShell / PageHead / SectionHead / Photo / MemoryCard / 空状态
    photo-uploader.tsx # 多图上传：压缩 → 传 R2，进度条与失败重试
    lightbox.tsx       # 照片灯箱（键盘左右/ESC）
    legal.tsx          # 隐私/条款的共用版式（纯文档，不套卡片）
    require-account.tsx # 登录墙：未登录时给出 h1 + 去登录/看示例的出口
  routes/              # 文件路由，见上表
```

## 动效

只做了两组「不改变布局」的动作，全部是 CSS + 一个 IntersectionObserver，没有引入动画库。

| 名称 | 触发 | 起始态 | 结束态 | 时长 / 缓动 | 减少动效 |
|---|---|---|---|---|---|
| 滚动揭示 | 元素进入视口 12% | `opacity 0` + `translateY(18px)` | `opacity 1` + 位移 0 | 560ms `cubic-bezier(.16,1,.3,1)`，一次性 | 不隐藏，直接呈现 |
| 交错揭示 | 同上，同组第 n 个 | 同上 | 同上 | 同左，`--reveal-delay: min(n,6)×70ms` | 无延迟，直接呈现 |
| 封面漂移 | 页面加载，常驻 | `scale(1)` | `scale(1.06)` | 26s `ease-in-out` 无限往返 | 无动画，静态 `scale(1)` |
| 照片悬停 | hover / focus | `scale(1)` | `scale(1.02)` | 620ms `cubic-bezier(.2,.8,.2,1)` | 不缩放 |

实现要点：

- 首屏内容不参与揭示 —— 初始化时若元素已在视口 92% 以上，直接标记完成，避免「打开页面先白一下」。
- `IntersectionObserver` 之外还有一层滚动兜底扫描：锚点跳转或快速滑动可能让元素整帧跳过视口，兜底保证任何 `will-animate` 元素一旦到达视口上方就立刻显示，不会永久留白。
- 隐藏起始态写在 `@media (prefers-reduced-motion: no-preference)` 内，所以「减少动效」用户拿到的是完整静态页面，而不是空白。

## 账号与可见性

- **未登录访客**：只能看 `/`、`/auth` 和示例班级 `riverside-2023`（`classes.is_sample = 1`）。示例班级对所有人只读——服务端 `classGuard()` 会拒绝任何写入。
- **已登录用户**：看到自己加入的班级 + 示例班级。别人建的班在 bootstrap 里根本不会出现，直接拼 URL 也只会拿到「This yearbook isn't available」。
- **加入班级**：只能用邀请 token（`/join/:token`），不能用班级 id；链接 90 天过期，班级所有者可随时「Issue a new link」或「Cancel this link」。
- **示例数据**：`riverside-2023` 的 8 位同学、7 个事件、4 封信都是虚构内容，永远只读。
- **注册是开放的**，不需要邀请码；防线是限流而不是审核：注册 20/时/IP，登录 10/15 分/账号 + 40/15 分/IP，重置 3/时/邮箱 + 12/时/IP。限流行在每日维护里清掉两天前的记录。
- **年龄门槛 16+**，写在 `/terms` 与注册表单下方；`/privacy` 说明存了什么、放在 Cloudflare 哪里、留多久、怎么删。

| 想看的状态 | 怎么触发 |
|---|---|
| 访客视角 | 无痕窗口打开 `/`，或直接看 `/classes/riverside-2023` |
| 登录墙 | 无痕窗口打开 `/classes`、`/settings`、`/letters` |
| 空班级 | 注册后 `/classes/new` 建一个新班 |
| 邀请过期 / 撤销 | 班级页 → Invite Classmates → Cancel this link，再用旧链接打开 |
| 非成员访问私有班级 | 退出登录后打开别人班级的 URL |
| 信件未解锁 / 已解锁 | 种子数据自带两种状态：Sophia 的信已解锁，另外两封仍封存 |
| 上传被拒 | 选一个改了后缀的非图片文件（魔数校验会拒绝），或当天传满 40 张 |
| 举报自动隐藏 | 三个不同同学举报同一条评论后，该评论从书里消失（`hidden = 1`，数据仍在） |
| 减少动效 | 系统开启「减少动态效果」后刷新，页面无位移、无缩放 |

## 运维：备份、监控、邮件

### 每日备份（已接）

`.github/workflows/nightly.yml` 每天 03:17 UTC 调一次 `/api/maintenance`，它做四件事：把 13 张表（不含会话与重置令牌）导成 JSON 写进 R2 `backups/d1-<日期>.json`，只留最近 14 份；删掉过期会话、过期重置令牌、两天前的限流行；把当天解锁的信与本月周年整理进发件箱；把到期的信发出去。**所有步骤都幂等**，手动多调几次也不会重复备份或重复发信。

`MAINTENANCE_KEY` 存在时，端点要求 `x-maintenance-key` 头，否则 401。密钥已经写进 Worker secret 与 GitHub Actions secret；本地验证：

```sh
curl -sS -H "x-maintenance-key: $KEY" https://ouryearbook.pagecleans.com/api/maintenance | jq
```

恢复一份备份（把 JSON 里的行重新灌回去）目前是手工活：下载 `backups/d1-<日期>.json`，按表 `INSERT` 即可，表结构见 `migrations/`。

### 监控（已接）

`.github/workflows/uptime.yml` 每 30 分钟探一次：首页 200、`/api/health` 的 `ok/db/r2` 全为 true、示例班 200、不存在的班 404。跑红只会给你发 GitHub 通知，不碰站点。Cloudflare 侧的 `observability.enabled` 也开着，Workers 日志在 Dashboard 里看。

> GitHub 的定时工作流在仓库 60 天无提交后会自动暂停，界面上点一下就能恢复。

### 邮件（代码已就绪，等你给 key）

没有 `EMAIL_API_KEY` 时全站照常运行，只是「发信」这条支路关闭：忘记密码页会直说邮件没开，信件与周年提醒只留在站内。接上 Resend 的步骤：

1. 注册 <https://resend.com>（免费额度 3,000 封/月、100 封/天，够用）。
2. **Domains → Add Domain**，填 `pagecleans.com`，区域选离你近的。
3. Resend 会给出一组 DNS 记录，去 Cloudflare DNS 里照抄：
   - `MX` → `feedback-smtp.<region>.amazonses.com`（priority 10），用于退信
   - `TXT` @ → `v=spf1 include:amazonses.com ~all`（已有 SPF 就合并，别再建一条）
   - `TXT` `resend._domainkey` → Resend 给的 DKIM 公钥（长字符串，原样粘贴）
   - 可选 `TXT` `_dmarc` → `v=DMARC1; p=none; rua=mailto:hello@pagecleans.com`，先 `p=none` 观察
   - 这些记录在 Cloudflare 里必须是 **DNS only（灰云）**，不能开代理
4. 回 Resend 点 **Verify**，等状态变绿（通常几分钟，最长 72 小时）。
5. **API Keys → Create**，权限选 `Sending access`，复制 `re_` 开头的 key。
6. 写进 Worker 并重新部署：

```sh
printf '%s' 're_xxxxxxxx' | bunx wrangler secret put EMAIL_API_KEY --config .output/server/wrangler.json
bunx wrangler deploy --config .output/server/wrangler.json   # 让新版本带上 secret
```

7. 验证：`/forgot-password` 提交自己的邮箱 → 收信 → 点链接 → 改密。发不出去时看 `email_outbox.last_error`：

```sh
bunx wrangler d1 execute ouryearbook-db --remote --command \
  "SELECT kind, to_email, attempts, last_error FROM email_outbox ORDER BY created_at DESC LIMIT 5"
```

发件人默认 `OurYearbook <hello@pagecleans.com>`；想换地址就设 `EMAIL_FROM`（必须属于已验证域名）。`hello@pagecleans.com` 这个信箱本身建议在 Cloudflare Email Routing 里建一条转发到你的常用邮箱，否则用户回信会掉进虚空。

## 仍未做（需要外部账号或人工决策）

- **账号删除**：导出 JSON 已可用，删除仍靠人工（收到请求后手动删 D1 行与 R2 对象）。
- **举报审核台**：三条举报自动隐藏内容，但没有给班级所有者看的审核页面（数据在 `reports` 表里）。
- **按班级鉴权的媒体**：`/media/uploads/*` 靠 UUID 不可猜，没有校验「你是不是这个班的人」。
- **Cloudflare 侧的告警**：Workers 错误率、D1 容量告警需要在 Dashboard 里配通知渠道。

## 开发与部署

```sh
bun install
bun run dev                              # 纯前端开发（无绑定，自动回落到内置种子数据）
bunx tsc --noEmit                        # 类型检查
bun run build                            # 产出 Cloudflare Worker 到 .output/
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0001_init.sql                 # 建表
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0002_accounts_and_invites.sql # 账号 / 邀请
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0003_launch_hardening.sql     # 限流 / 配额 / 举报
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0004_email_and_ops.sql        # 发件箱 / 重置 / 系统状态
bunx wrangler deploy --config .output/server/wrangler.json                          # 部署
```

`wrangler.jsonc` 声明 `DB`（D1）、`MEDIA`（R2）两个绑定和 `PUBLIC_ORIGIN` 变量；`bun run build` 时 nitro 会把它们合并进 `.output/server/wrangler.json`，部署请以该文件为准。想本地连真实绑定，用 `bun run build && bunx wrangler dev --config .output/server/wrangler.json`。

三个可选 secret（不设也能跑）：`EMAIL_API_KEY`（开邮件）、`EMAIL_FROM`（换发件人）、`MAINTENANCE_KEY`（给 `/api/maintenance` 上锁，已设）。

回归脚本（需要 Playwright，`/opt/homebrew/opt/python@3.14/bin/python3.14`）：

```sh
python3.14 scripts/smoke-live.py     # 18 条路由 × 1440/390：状态码、h1、溢出、坏图、运行时错误
python3.14 scripts/e2e-auth.py       # 注册/登录/退出、匿名与跨账号隔离、邀请轮换、示例书只读（21 项）
python3.14 scripts/e2e-d1.py         # 评论+故事+照片换一个浏览器档案（同账号）仍可见 → 证明落的是 D1/R2
python3.14 scripts/e2e-journey.py    # 建班→回忆+照片→改→邀请第二人加入→写信→改偏好→刷新全在
python3.14 scripts/e2e-reset.py      # 重置链接：改密成功、旧会话全失效、旧密码被拒、已用/过期/缺 token 各有说法（9 项）
python3.14 scripts/qa-motion.py      # 揭示是否真的播放、是否卡住、减少动效是否降级、390 是否溢出
```

脚本会在线上创建带 `@example.com` 的测试账号和班级，跑完清理：

```sh
bunx wrangler d1 execute ouryearbook-db --remote --file=scripts/cleanup-qa.sql
```

## 关于 Lovable

This project was built with [Lovable](https://lovable.dev) and can still be continued in the [Lovable editor](https://lovable.dev/projects/11751111-9c1f-4c27-bb99-5097d8f47652). Commits pushed to `main` sync back into the editor — avoid force pushes or history rewrites.
