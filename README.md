# OurYearbook — Classmate Memory Lane

一本由真实同学共同书写、可以长期增补的班级纪念册：班级主页按年份成册，每个回忆由不同同学署名补充各自视角，未来信件到指定日期才解锁。

- **线上地址**：https://ouryearbook.ariflim813.workers.dev
- **健康检查**：https://ouryearbook.ariflim813.workers.dev/api/health（返回 D1 与 R2 的连通状态）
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
| `/api/health` | 部署自检 | 报告 D1 表数量、R2 put/head 是否可用 |
| `/media/*` | 媒体出口 | 从 R2 流式返回用户上传的照片（ETag + 304） |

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
- **静态资源 vs R2**：示例照片随应用发布在 `public/media/demo/*`，由 Cloudflare 静态资源层直接返回；只有用户上传的 `/media/uploads/*` 会进 Worker 再到 R2。

## 组件结构

```
src/
  lib/
    yearbook-data.ts   # 类型 + 虚构种子数据（8 位同学 / 7 个事件 / 3 个年份 / 4 封信）
    store.tsx          # StoreProvider：服务端快照 + 乐观更新 + 变更后重新拉取
    api.ts             # 25 个 server function（读写 D1 / R2）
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
    ctx.ts             # serverCtx / writeCtx
  components/yearbook/
    site-nav.tsx       # 顶部导航 + 账户菜单 + 页脚
    search-dialog.tsx  # ⌘K 搜索回忆/同学
    avatar.tsx         # 头像与头像堆叠
    ui.tsx             # PageShell / PageHead / SectionHead / Photo / MemoryCard / 空状态
    photo-uploader.tsx # 多图上传：压缩 → 传 R2，进度条与失败重试
    lightbox.tsx       # 照片灯箱（键盘左右/ESC）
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

## 仍未做（需要外部账号或人工决策）

- **邮件投递**：周年提醒、信件解锁通知、退订、发信日志。开关已落库、默认关闭，但一封邮件都不会发——需要先有 Resend/Postmark 账号与 SPF/DKIM/DMARC。
- **密码重置**：没有邮件通道就没有重置链接，忘记密码的账号目前无法找回。
- **账号删除**：导出 JSON 已可用，删除还没做。
- **举报审核台**：三条举报会自动隐藏内容，但没有给班级所有者看的审核页面（数据在 `reports` 表里）。
- **自定义域名、监控告警、D1 定时备份**：都在 Cloudflare 侧操作。

## 开发与部署

```sh
bun install
bun run dev                              # 纯前端开发（无绑定，自动回落到内置种子数据）
bunx tsc --noEmit                        # 类型检查
bun run build                            # 产出 Cloudflare Worker 到 .output/
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0001_init.sql                 # 建表
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0002_accounts_and_invites.sql # 账号 / 邀请
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0003_launch_hardening.sql     # 限流 / 配额 / 举报
bunx wrangler deploy --config .output/server/wrangler.json                          # 部署
```

`wrangler.jsonc` 声明 `DB`（D1）与 `MEDIA`（R2）两个绑定；`bun run build` 时 nitro 会把它们合并进 `.output/server/wrangler.json`，部署请以该文件为准。想本地连真实绑定，用 `bun run build && bunx wrangler dev --config .output/server/wrangler.json`。

回归脚本（需要 Playwright，`/opt/homebrew/opt/python@3.14/bin/python3.14`）：

```sh
python3.14 scripts/smoke-live.py     # 14 条路由 × 1440/390：状态码、h1、溢出、坏图、运行时错误
python3.14 scripts/e2e-auth.py       # 注册/登录/退出、匿名与跨账号隔离、邀请轮换、示例书只读（21 项）
python3.14 scripts/e2e-d1.py         # 评论+故事+照片换一个浏览器档案（同账号）仍可见 → 证明落的是 D1/R2
python3.14 scripts/e2e-journey.py    # 建班→回忆+照片→改→邀请第二人加入→写信→改偏好→刷新全在
python3.14 scripts/qa-motion.py      # 揭示是否真的播放、是否卡住、减少动效是否降级、390 是否溢出
```

脚本会在线上创建带 `@example.com` 的测试账号和班级，跑完清理：

```sh
bunx wrangler d1 execute ouryearbook-db --remote --file=scripts/cleanup-qa.sql
```

## 关于 Lovable

This project was built with [Lovable](https://lovable.dev) and can still be continued in the [Lovable editor](https://lovable.dev/projects/11751111-9c1f-4c27-bb99-5097d8f47652). Commits pushed to `main` sync back into the editor — avoid force pushes or history rewrites.
