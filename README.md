# 星屿 Aster Isle · 把记忆写成星空

> SE3306《Web 前端框架技术》课程设计 · 单人项目
> 24 软件 1 班 · 2024034743020 · 周依洋
> 公开仓库：https://github.com/passive08/se3306-course-design
> 线上地址：http://150.230.11.247/

「星屿」不是一个日记本，而是一片属于你的私人星图。你把某一天写下来，它就会成为一颗星：**情绪决定它的色温与亮度，时间决定它在旋臂上的位置**。你可以拖拽旋转、滚轮缩放、点击星点阅读记忆；系统会把你的记忆统计翻译成一份「今月星象报告」；任意一颗星都能生成公开分享链接，让朋友只读地看一眼你的星空。

---

## 一、项目亮点

| 亮点 | 说明 |
| --- | --- |
| 三维记忆星图 | 纯 Canvas 手写 3D 投影引擎：黄金角旋臂布局、透视缩放、景深呼吸、星座连线、指针拾取、惯性拖拽 |
| 情绪 → 视觉映射 | 五档情绪（沉静 / 平和 / 温暖 / 雀跃 / 炽热）分别映射到色温、星点半径与纵向高度，数据可视化即产品本身 |
| 跨框架微组件 | Vue 3 宿主在**运行时**通过 Module Federation 加载一个独立构建的 React 18 星图引擎，宿主本身**零 React 依赖** |
| 框架无关适配层 | 远程模块只导出 `mount / update / unmount` 三个语义，宿主不需要知道内部是 React，未来可整体替换为 WebGL/原生实现 |
| 优雅降级 | 远程组件加载失败时自动降级为可点击的记忆列表，功能不中断；空星图、未登录、分享失效均有独立文案 |
| 今月星象报告 | 后端纯函数统计（连续天数、六个月趋势、主导情绪），前端把数字翻译成可读的「星象解读」 |
| 只读分享 | 单颗星可生成随机 token 的公开链接 `/s/:token`，无需登录即可阅读，不暴露其他数据 |
| 全栈 TypeScript | 前端、微组件、后端、共享类型包统一 TS，`npm run typecheck` 三个 workspace 全绿 |
| 可长期演进 | 引擎与渲染解耦、类型与接口共享、部署脚本化，为季节星图 / 多人共观 / 多端复用留好接口 |

---

## 二、技术架构

```
┌──────────────────────── 浏览器 ────────────────────────┐
│  Vue 3 + TS 宿主（Vite，端口 5180）                     │
│  vue-router · Pinia · 自研 CSS 设计令牌                 │
│        │  loadRemote('star-remote/mount')               │
│        ▼                                                │
│  Module Federation 远程入口 /mfe/remoteEntry.js         │
│  React 18 + TS 星图引擎（Vite，端口 5181）              │
│  engine.ts 纯计算 · StarMap.tsx Canvas 渲染             │
└───────────────┬─────────────────────────────────────────┘
                │ fetch /api/*
                ▼
        Nginx（80）── /api/ 反向代理 ──► Node 22 + Hono（127.0.0.1:8787）
                                          │
                                          ▼
                                    SQLite（node:sqlite，WAL）
```

- **前端宿主**：Vue 3.5 + TypeScript + Vite 5，路由懒加载，Pinia 管理登录态与记忆列表。
- **微组件**：React 18 + TypeScript，`@module-federation/vite` 以 `exposes['./mount']` 暴露框架无关适配层；`shared: []` 让 React 自包含，实现运行时隔离。
- **后端**：Node 22 + Hono + `node:sqlite`，JWT（jose，HS256，7 天）+ scrypt 口令摘要，统一 `{ code, message, data }` 响应信封。
- **共享包** `@aster/shared`：情绪枚举、实体类型、接口信封、长度上限，前后端同一份源码。
- **部署**：Nginx 托管 `host` 静态资源、`/mfe/` 指向远程组件、`/api/` 反代 Node；Node 由 systemd 托管。

### 目录结构

```
se3306-course-design/
├─ apps/
│  ├─ host/          Vue 3 宿主（视图、组件、store、路由、API 封装）
│  ├─ remote/        React 星图引擎（engine.ts 纯计算 + StarMap.tsx 渲染 + mount.tsx 适配层）
│  └─ server/        Hono API（db.ts / auth.ts / app.ts / index.ts）
├─ packages/shared/  跨端共享类型与常量
├─ deploy/           nginx 配置、systemd 单元、一键安装脚本
├─ docs/             课程设计报告
└─ README.md
```

---

## 三、本地运行

要求：**Node ≥ 22.5**（后端使用内置 `node:sqlite`）、npm ≥ 10。

```bash
npm install

# 三个终端分别启动
npm run dev:server   # API      http://127.0.0.1:8787
npm run dev:remote   # 微组件   http://localhost:5181
npm run dev:host     # 宿主     http://localhost:5180
```

打开 http://localhost:5180 即可。未登录时会展示本地演示星图，注册后即可写入自己的记忆。

其他命令：

```bash
npm run typecheck    # 三个 workspace 类型检查
npm test             # 单元测试（115 个用例）
npm run coverage     # 覆盖率报告 + 阈值门禁
npm run build        # 依次构建 remote / host / server
```

---

## 四、测试与覆盖率（实测）

测试策略：后端用 Vitest + Hono 的 `app.request()` 做接口级测试（内存 SQLite）；微组件对 `engine.ts` 纯函数做表驱动测试，对 `StarMap` / `mount` 用 jsdom + React Testing Library 测挂载与更新；宿主用 Vue Test Utils 覆盖 8 个视图、5 个组件、3 个 store 与工具函数。

| 模块 | 用例数 | Statements | Branch | Functions | Lines |
| --- | ---: | ---: | ---: | ---: | ---: |
| `apps/server` | 32 | 98.57% | 81.96% | 100% | 98.57% |
| `apps/remote` | 24 | 65.30% | 75.38% | 78.57% | 65.30% |
| `apps/host` | 59 | 92.00% | 90.50% | 90.27% | 92.00% |
| **合计** | **115** | — | — | — | — |

各 workspace 的 `vitest.config.ts` 均设置覆盖率门禁 **60 / 50 / 60 / 60**（语句 / 分支 / 函数 / 行），高于课程要求的「组件为单位测试率 ≥ 50%」。

此外做了两层运行验证：

1. **API 全流程**（本地起服务 + curl）：注册 / 重复注册 409 / 登录 / 建 2 条 / 列表 / 修改 / 分享 / 匿名读取分享 / 统计 / 未授权 401 / 删除 / 越权删除 404，全部符合预期。
2. **浏览器级 E2E**（无头 Chrome + CDP 脚本）：注册 → 新建记忆 → 跳转星图（canvas=1、远程组件 `is-ready`、选中标题正确）→ 星象报告（1 颗 / 1 天 / 雀跃 / 日期）→ 档案列表 → 生成分享链接，页面零报错。

---

## 五、构建与部署

```bash
# 生产构建：远程入口走同源 /mfe/，避免跨域
VITE_REMOTE_ENTRY=/mfe/remoteEntry.js npm run build
```

产物：`apps/remote/dist`（含 `remoteEntry.js`）、`apps/host/dist`、`apps/server/dist/server.mjs`。

服务器目录约定与一键脚本见 [`deploy/`](deploy/)：

| 文件 | 作用 |
| --- | --- |
| `deploy/remote-install.sh` | root 执行：检查 Node ≥ 22、创建 `aster` 系统用户、拷贝产物、安装 systemd 与 Nginx、生成 `/etc/aster/aster.env`、健康检查 |
| `deploy/nginx-aster.conf` | 80 端口站点：`/` 托管宿主、`/mfe/` 远程组件、`/api/` 反代 8787、SPA fallback、静态资源长缓存 |
| `deploy/aster-api.service` | systemd 单元：`/opt/aster/server.mjs`，环境变量 `HOST/PORT/ASTER_DB/ASTER_SECRET`，异常自动重启 |

部署步骤（在本地构建后，产物按脚本约定的目录组织）：

```bash
# 1. 组织发布包（host/ remote/ server/ deploy/）
mkdir -p /tmp/aster-rel/server
cp -r apps/host/dist /tmp/aster-rel/host
cp -r apps/remote/dist /tmp/aster-rel/remote
cp apps/server/dist/server.mjs /tmp/aster-rel/server/
cp -r deploy /tmp/aster-rel/deploy
tar -czf aster-release.tar.gz -C /tmp/aster-rel .

# 2. 上传并解压到服务器
scp -i <私钥> aster-release.tar.gz ubuntu@150.230.11.247:/tmp/aster-release.tar.gz
ssh -i <私钥> ubuntu@150.230.11.247 "rm -rf /tmp/aster-release && mkdir -p /tmp/aster-release && tar -xzf /tmp/aster-release.tar.gz -C /tmp/aster-release"

# 3. 一键安装（需要 root 或 sudo；首次需 Node ≥ 22）
ssh -i <私钥> ubuntu@150.230.11.247 "sudo bash /tmp/aster-release/deploy/remote-install.sh /tmp/aster-release"
```

> **已上线**：<http://150.230.11.247/>
> 服务器环境：Oracle Cloud 甲骨文云 · Ubuntu 24.04 · Node.js 22.24.0 · Nginx（宝塔面板内置 `/www/server/nginx/sbin/nginx`，站点配置位于 `/www/server/panel/vhost/nginx/aster.conf`）· systemd 托管 `aster-api` · UFW 已放行 80/443。
> `remote-install.sh` 会自动识别标准 Nginx 与宝塔 Nginx 两种环境；部署完成后已在公网完成接口、远程入口与无头 Chrome 全流程验证。

---

## 六、课程要求对照

| 要求 | 落实 |
| --- | --- |
| 前后端分离 | Vue 3 宿主 / React 微组件 / Hono API 三层独立构建、独立运行 |
| 前端框架 + 跨框架微组件集成 | Vue 3 宿主通过 Module Federation 在运行时嵌入独立构建的 React 18 组件，宿主零 React 依赖 |
| 全项目 TypeScript | 三个 workspace + 共享包全部 TS，`npm run typecheck` 通过 |
| 组件为单位测试率 ≥ 50% | 115 个用例，三模块语句覆盖率 98.57% / 65.30% / 92.00%，门禁 60/50/60/60 |
| 带数据库 | SQLite（`node:sqlite`），WAL、外键、`CHECK` 约束、复合索引 |
| 部署运行 | 已部署上线：<http://150.230.11.247/>（Ubuntu 24.04 + Node 22 + Nginx + systemd，公网验证通过） |
| 设计文档 ≥ 15 页 | [`docs/课程设计报告.md`](docs/课程设计报告.md) |
| 公开 Git 仓库 | 仓库根目录即本项目，含源码、文档与部署脚本 |
| 2 分钟演示视频 | 由作者本人录制，随提交一并提供 |

---

## 七、后续演进路线

1. **季节星图**：按季度聚合为星座，年末生成「年度星空」长图。
2. **多人共观**：好友共享星图，只读浏览与评论，形成轻社交。
3. **情绪趋势**：以星图叠加时间轴，观察情绪的季节性变化。
4. **多端复用引擎**：`engine.ts` 与渲染无关，可复用到小程序 Canvas 或桌面端。
5. **工程化**：HTTPS + 域名、SQLite 定时备份、GitHub Actions 自动构建与部署。
6. **可访问性**：完善键盘导航与读屏播报，已预留 `aria-live` 与方向键操作。

---

## 八、交付物

- 源码：[`apps/`](apps/)、[`packages/`](packages/)、[`deploy/`](deploy/)
- 设计文档：[`docs/课程设计报告.md`](docs/课程设计报告.md)
- 演示视频：作者录制（约 2 分钟）
- 演示账号：本地测试环境可使用 `e2e@aster.test / 123456`（仅本地临时库，生产库为空）

> 仓库中不包含任何私钥、访问令牌或生产环境密钥；`ASTER_SECRET` 由部署脚本在服务器上随机生成并写入 `/etc/aster/aster.env`（权限 600）。
