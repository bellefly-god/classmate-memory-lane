# OurYearbook — Classmate Memory Lane

一个面向海外英语用户的「班级电子同学录」前端 MVP。核心不是社交信息流，而是一本由真实同学共同书写、可以长期增补的纪念册：班级主页按年份成册，每个回忆由不同同学署名补充各自视角，未来信件到指定日期才解锁。

- **线上地址**：https://ouryearbook.ariflim813.workers.dev
- **需求文档**：`海外电子同学录_Novable_UI生成需求_MVP.md`
- **技术栈**：TanStack Start (SSR) + React 19 + Tailwind CSS 4 + Radix UI，构建目标 Cloudflare Workers

## 页面清单与路由

| 路由 | 页面 | 关键交互 |
|---|---|---|
| `/` | 营销欢迎页 | 建班、凭邀请加入、预览示例班级 |
| `/auth` | 演示登录/注册 | 邮箱校验、切换登录/注册、写入本地会话 |
| `/classes` | 我的班级 | 班级封面卡、本月周年回顾、最近新增、邀请码加入弹窗 |
| `/classes/new` | 创建班级 | 学校/年份/书名/封面（含上传）/隐私，成功后生成可复制邀请链接 |
| `/join/:token` | 邀请加入 | 校验 token、确认昵称、加入班级 |
| `/classes/:classId` | **班级纪念册主页** | 封面、最近新增、值得重访、纵向年度目录、同学预览、信件入口、邀请弹窗 |
| `/classes/:classId/years/:year` | 年份章节 | 按事件时间排序、标签筛选、上下年份切换 |
| `/classes/:classId/memories/:memoryId` | **回忆详情** | 署名故事段落、照片灯箱、同学列表、评论（回复/举报/删除自己的）、相关回忆、创建者/管理员可改事件详情 |
| `/classes/:classId/memories/new` | 创建回忆 | 标题/日期/照片上传（进度+重试）、参与者、标签、重复事件提示 |
| `/classes/:classId/classmates` | 同学名录 | 肖像网格、只显示已加入且同意展示的人、邀请入口 |
| `/members/:memberId` | 个人档案 | 简介、所属班级、参与回忆、本人可编辑、可关闭名录展示 |
| `/letters` | 未来信箱 | 已封/已开、演示时钟切换解锁、解锁前可编辑/撤回自己写的信、屏蔽/举报 |
| `/letters/new` | 写未来信 | 选班级/收件人/开启日期（含 1·3·5·10 年快捷）、信封预览 |
| `/settings` | 设置与通知 | 周年邮件、信件邮件（默认关闭）、频率、名录可见性、导出 JSON、删除/重置、演示时钟 |

## 组件结构

```
src/
  lib/
    yearbook-data.ts   # 类型 + 虚构种子数据（8 位同学 / 7 个事件 / 3 个年份 / 4 封信）
    store.tsx          # StoreProvider：状态、选择器、14 个动作、localStorage 持久化
    format.ts          # 事件日期区间、倒计时、单复数等格式化
    image.ts           # 浏览器端图片压缩（上传前降采样）
  components/yearbook/
    site-nav.tsx       # 顶部导航 + 账户菜单 + 页脚
    search-dialog.tsx  # ⌘K 搜索回忆/同学
    avatar.tsx         # 头像与头像堆叠
    ui.tsx             # PageShell / PageHead / SectionHead / Photo / MemoryCard / 空状态
    photo-uploader.tsx # 多图上传，进度条与失败重试
    lightbox.tsx       # 照片灯箱（键盘左右/ESC）
  routes/              # 文件路由，见上表
```

## 演示状态怎么切

所有数据都在浏览器里（`localStorage`，key `ouryearbook.state.v3`），刷新不丢，换浏览器即回到种子数据。

| 想看的状态 | 怎么触发 |
|---|---|
| 信件未解锁 / 已解锁 | `/letters` 顶部「Demo clock」改日期 → Move the clock；`Reset` 回到 2026-10-30 |
| 空班级 | `/classes/new` 建一个新班，进入后是空状态 |
| 无照片 / 无评论的回忆 | 创建回忆时不选照片；或看 `Caps in the Air` 的评论前状态 |
| 非成员浏览 | 用 `/join/:token` 前先访问班级页，会显示访客提示条 |
| 重复事件提示 | `/memories/new` 输入接近已有标题时出现 |
| 上传失败重试 | 选择超大（>12MB）或非图片文件 |
| 删除自己的内容 | 评论区自己的评论显示 Delete |
| 隐私：隐藏名录 | `/settings` 关闭「Show me in the class directory」后看名录页 |

## 仍需后端（P1，本轮未做）

- 真实认证与多账号、服务端权限校验（当前是单浏览器演示账号）
- 数据库与对象存储（照片当前是压缩后的 data URL）
- 邀请 token 的有效期/撤销、班级管理员审核
- 定时解锁任务与可重试事务邮件、退订与授权日志
- 分享链接权限校验、举报审核流、数据导出/删除的服务端实现

## 开发与部署

```sh
bun install
bun run dev          # 本地开发
bunx tsc --noEmit    # 类型检查
bun run build        # 产出 Cloudflare Worker（.output/）
wrangler deploy --name ouryearbook   # 部署
```

构建由 nitro 的 `cloudflare-module` preset 完成，产物自带 `wrangler.json`，无需额外配置。

## 关于 Lovable

This project was built with [Lovable](https://lovable.dev) and can still be continued in the [Lovable editor](https://lovable.dev/projects/11751111-9c1f-4c27-bb99-5097d8f47652). Commits pushed to `main` sync back into the editor — avoid force pushes or history rewrites.
