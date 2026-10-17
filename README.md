# HKUer Frontend

校园社区前端，基于 **Vue 3 + TypeScript + Vite**，包含社区前台与管理后台。问答、课程评价、求职、生活、二手交易、租房和站内消息共用一套账号与交互体验。

**配套后端：[hkuer-backend](https://github.com/jerry021211/hkuer-backend)**。两个仓库可以分别克隆，不要求放在同一父目录。

![课程库：筛选与课程卡片](docs/images/community-preview.png)

## 功能

| 模块 | 能力 |
|---|---|
| 问答 | 提问、回答、采纳、同问、点赞、收藏、评论与本人编辑 |
| 课程 | 课程筛选、评价、投票、分享图、资料与学习小组 |
| 求职与生活 | 分类和地区筛选、多图内容、详情弹窗与互动 |
| 二手与租房 | 商品状态、多件发布、房源、求租和室友匹配 |
| 个人与消息 | 个人资料、徽章、邮箱认证、通知和私信 |
| 管理后台 | 保留原后台，增加社区内容、课程与公告管理 |

## 本地启动

需要 Node.js 20.19+ 或 22.12+。先按后端仓库说明配置并启动后端，再运行：

```sh
git clone https://github.com/jerry021211/hkuer-frontend.git
cd hkuer-frontend
npm ci
npm run dev:mesh
```

- 社区：<http://127.0.0.1:5174/home>
- 管理后台：<http://127.0.0.1:5174/admin>
- 默认后端：<http://127.0.0.1:9091>
- 管理员账号为 `mesh_admin` 或 `admin@mesh.local`；随机密码在**后端仓库**的 `.local/mesh/secrets.json` 中。

默认的 `.env.mesh` 将 `/java` 请求代理到 9091。需要修改后端地址时，在前端根目录创建被忽略的 `.env.mesh.local`：

```dotenv
VITE_API_PROXY=http://127.0.0.1:9091
```

修改后重启 Vite。`VITE_*` 是浏览器公开配置，不能存放服务器密码或云服务密钥。前后端访问时保持使用同一主机名，以免登录 Cookie 在 localhost 与 127.0.0.1 间不一致。

## 常用命令

| 命令 | 用途 |
|---|---|
| `npm run dev:mesh` | 在 5174 启动社区开发环境 |
| `npm run dev` | mesh 模式，默认端口 5173 |
| `npm run type-check` | Vue / TypeScript 类型检查 |
| `npm run build:mesh` | 类型检查并输出到 dist |
| `npm run preview` | 预览构建产物，接口转发需另外配置 |

Windows 可选用 `.\scripts\start-mesh-frontend.ps1` 在后台运行；日志写入本仓库 `.local/mesh/`。先执行 `npm ci`。

## 目录

```text
src/mesh/             社区页面、弹窗、会话与领域 API
src/router/mesh.ts    社区路由
src/views/admin/      管理后台
src/views/user/       仍被使用的兼容页面
src/api/、src/utils/  原请求与认证封装
public/              静态资源
scripts/             可选启动脚本
docs/                接口说明与页面预览
```

## 联调与部署

接口分组见 [接口说明](docs/api-overview.md)。登录、点赞、收藏等继续调用配套后端的原业务服务。数据库初始化、演示数据和业务冒烟脚本统一在后端仓库维护。

开发代理由 Vite 提供；部署 dist 时需要配置 SPA 路由回退，并把 /java 转发到后端、移除该前缀。静态预览服务器不能替代接口服务。

项目当前用于开发与演示，真实课程数据及全部页面状态仍需单独验收；构建有已有的大分包提示。页面组织与交互参考 HKUmesh，资源来源见 [资源说明](docs/assets.md)。不宣称全站逐像素一致，尚未额外声明开源许可证。

只提交源码、静态资源和依赖锁文件；node_modules、dist、本地配置、日志及 IDE 文件均忽略。原有管理后台和兼容页面完整保留。
