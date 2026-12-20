# 项目浏览器运行环境

小红书、GitHub、X、1688、闲鱼和拾卷共用本模块锁定版本的 Chromium。默认路径相对于本目录，自动下载和复用，不依赖系统 Chrome/Edge 或原开发电脑的盘符。

## Docker

Windows 可双击根目录 `启动Docker.cmd`，它会自动选择可用引擎并兼容中文目录。也可在项目根目录运行：

```sh
docker compose up -d --build
```

打开 http://localhost:3001 。进入小红书工作台，点击“授权登录”，再点击“打开浏览器桌面”扫码或处理验证码。其他平台共用同一浏览器桌面：
http://localhost:3001/browser-desktop/vnc.html?autoconnect=1&resize=scale&path=browser-desktop/websockify 。

构建会把 Chromium、Linux 系统依赖、虚拟桌面和 Laya 浏览器模型放入镜像。容器之间通过服务名连接，无需配置 IP、浏览器程序地址或宿主机端口。服务没有公开浏览器调试端口；工作台 API 通过 Nginx 同源转发。

登录数据保存在 `social_browser_data`、`studio_browser_data` Docker 卷中，重建镜像不会删除。换电脑首次仍需登录平台；跨电脑复制整个浏览器用户目录可能受到平台和系统凭证加密限制。账号和用户数据不装入公共镜像。

Docker 仍需安装在目标电脑上。首次构建需要联网下载依赖，模型和镜像需要数 GB 空间。已构建镜像可离线迁移：

```sh
docker save starmap-browser-agent:1.0.0 starmap-browser-decision:1.0.0 -o browser-images.tar
# 目标电脑
docker load -i browser-images.tar
docker compose up -d --no-build
```

主项目的前端、后端镜像也需要在目标机已有或一并构建/导出。简报所用大模型服务及账号配置按原项目配置，不随浏览器镜像导出。

## 普通本地启动

现有 `npm --prefix frontend run dev` 与 `npm --prefix apps/page-studio start` 会先运行本模块的准备程序。需要 Node.js 22+ 与 pnpm；首次自动安装本模块依赖并下载 Chromium 到 `browsers/`，以后直接复用。Laya 服务首次会自动准备项目内 Python 环境、模型与管理工具，不再读取原 Laya 工作区。

Windows/macOS 使用本机可见窗口。Linux 普通桌面模式需要系统图形库；服务器或希望完全免配置时使用 Docker，其镜像已包含所有图形库和桌面。

相同操作系统和架构下，浏览器本体可连同 `browsers/` 与 `node_modules/` 打包。模型与 Python 依赖首次仍需准备；完整离线分发应使用已经构建好的 Docker 镜像。不同操作系统不能共用 Windows 的浏览器二进制，会按目标平台自动准备。

可选高级覆盖：`STARMAP_BROWSER_EXECUTABLE`（兼容旧 `BOOK_BROWSER`）、`PLAYWRIGHT_BROWSERS_PATH`、`BOOK_LAYA_URL`。正常部署无需设置。

## 验证

```sh
node --test apps/browser-runtime/runtime.test.cjs
node apps/browser-runtime/smoke.cjs
uv run --project apps/browser-runtime/laya pytest apps/browser-runtime/laya/tests
docker compose config --quiet
```

浏览器版本与 Playwright 版本必须一同更新，按 [Playwright 浏览器安装说明](https://playwright.dev/docs/browsers) 和 [Docker 说明](https://playwright.dev/docs/docker) 维护。
