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
| `/auth` | 登录/注册 | 邮箱校验、切换登录/注册、建立服务端会话 |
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
- **`src/server/schema.ts`**：建表 + 一次性写入演示数据。D1 的 `exec()` 处理多语句 DDL 会报 `incomplete input`，所以这里按语句拆分逐条执行；同样的语句也导出在 `migrations/0001_init.sql` 供 `wrangler d1 execute` 使用。
- **`src/server/auth.ts`**：`oy_session` 会话 cookie（HttpOnly / Secure / SameSite=Lax）。首次访问自动开一个 demo 会话，登出后写 `oy_guest=1`，避免被立刻重新登入。
- **`src/server/repo.ts`**：所有读写与鉴权。`bootstrap()` 返回整份快照；未解锁的信件在服务端就把 `body` 摘掉，前端拿不到正文。
- **`src/server/media.ts`**：`storePhoto()` 校验 `data:image/*` 且 ≤5MB 后写 R2；`serveMedia()` 负责 ETag/304、immutable 缓存与路径穿越防护。
- **静态资源 vs R2**：示例照片随应用发布在 `public/media/demo/*`，由 Cloudflare 静态资源层直接返回；只有用户上传的 `/media/uploads/*` 会进 Worker 再到 R2。

## 组件结构

```
src/
  lib/
    yearbook-data.ts   # 类型 + 虚构种子数据（8 位同学 / 7 个事件 / 3 个年份 / 4 封信）
    store.tsx          # StoreProvider：服务端快照 + 乐观更新 + 变更后重新拉取
    api.ts             # 18 个 server function（读写 D1 / R2）
    api-types.ts       # 前后端共用的输入/输出类型
    reveal.ts          # 滚动揭示（IntersectionObserver + 滚动兜底）
    format.ts          # 事件日期区间、倒计时、单复数等格式化
    image.ts           # 浏览器端图片压缩（上传前降采样）
  server/
    env.ts             # D1/R2 绑定的最小类型与读取
    schema.ts          # DDL + 演示数据 seed
    auth.ts            # 会话 cookie / viewer 解析
    repo.ts            # 查询与写操作、权限校验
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

## 演示状态怎么切

数据在 D1 里，换浏览器、换设备看到的是同一份。示例班级的 8 位同学、7 个事件、4 封信都是虚构内容。

| 想看的状态 | 怎么触发 |
|---|---|
| 信件未解锁 / 已解锁 | 种子数据自带两种状态：Sophia 的信已解锁，另外两封仍在封存 |
| 空班级 | `/classes/new` 建一个新班，进入后是空状态 |
| 无照片 / 无评论的回忆 | 创建回忆时不选照片 |
| 非成员浏览 | 用 `/join/:token` 前先访问班级页，会显示访客提示条 |
| 重复事件提示 | `/memories/new` 输入接近已有标题时出现 |
| 上传失败重试 | 选择超大（>12MB）或非图片文件 |
| 删除自己的内容 | 评论区自己的评论显示 Delete |
| 隐私：隐藏名录 | `/settings` 关闭「Show me in the class directory」后看名录页 |
| 减少动效 | 系统开启「减少动态效果」后刷新，页面无位移、无缩放 |

## 仍未做（P1）

- 密码 / 邮箱验证码登录、多账号切换（当前用邮箱标识账号，首次访问自动进入 demo 会话）
- 邮件投递：周年提醒、信件解锁任务、退订与授权日志（开关已落库，默认关闭，只是不发信）
- 邀请 token 的有效期与撤销、班级管理员审核
- 屏蔽 / 举报的服务端审核流
- 账号删除（导出已可用）

## 开发与部署

```sh
bun install
bun run dev                              # 纯前端开发（无绑定，自动回落到内置种子数据）
bunx tsc --noEmit                        # 类型检查
bun run build                            # 产出 Cloudflare Worker 到 .output/
bunx wrangler d1 execute ouryearbook-db --remote --file=migrations/0001_init.sql   # 建表
bunx wrangler deploy --config .output/server/wrangler.json                          # 部署
```

`wrangler.jsonc` 声明 `DB`（D1）与 `MEDIA`（R2）两个绑定；`bun run build` 时 nitro 会把它们合并进 `.output/server/wrangler.json`，部署请以该文件为准。想本地连真实绑定，用 `bun run build && bunx wrangler dev --config .output/server/wrangler.json`。

回归脚本（需要 Playwright）：

```sh
python3.14 scripts/smoke-live.py    # 15 条路由 × 1440/390：状态码、溢出、坏图、运行时错误
python3.14 scripts/e2e-d1.py        # 评论写 D1 + 照片写 R2，换全新浏览器上下文仍可见
python3.14 scripts/qa-motion.py     # 揭示是否真的播放、是否卡住、减少动效是否降级
```

## 关于 Lovable

This project was built with [Lovable](https://lovable.dev) and can still be continued in the [Lovable editor](https://lovable.dev/projects/11751111-9c1f-4c27-bb99-5097d8f47652). Commits pushed to `main` sync back into the editor — avoid force pushes or history rewrites.
