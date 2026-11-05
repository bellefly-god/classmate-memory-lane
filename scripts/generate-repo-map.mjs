import { readdirSync, writeFileSync } from "node:fs";

// Generate the route inventory from filenames without scanning application data.
const routes = readdirSync(new URL("../src/routes/", import.meta.url))
  .filter((name) => /\.tsx?$/.test(name))
  .sort()
  .map((name) => `- src/routes/${name}`);
writeFileSync(
  new URL("../agent_memory/repo_map.md", import.meta.url),
  [
    "# 仓库地图",
    "",
    "由 `node scripts/generate-repo-map.mjs` 生成。",
    "",
    "- src/components/yearbook/：导航、页脚和纪念册组件",
    "- src/lib/：数据接口、状态与示例书配置",
    "- src/server/：D1、R2、鉴权与服务端业务",
    "- src/server.ts：SSR 入口及 Workers 默认域名重定向",
    "- src/test/：测试",
    "- public/：静态资源、robots.txt、sitemap.xml",
    "- scripts/：部署辅助、回归检查与本地图生成器",
    "- agent_memory/：项目上下文、进度和已知限制",
    "",
    "## 路由文件",
    ...routes,
    "",
  ].join("\n"),
);
