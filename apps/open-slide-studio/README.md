# 太玄 · 中文原生 Open Slide 工作台

启动时会对 core 2.2.0 应用并校验原生文本保存保护；依赖重装后也会重新应用。版本或 bundle 不匹配时会拒绝启动，需审查补丁。若补丁应用时编辑器已经运行，应重启编辑器以加载补丁。该保护拒绝不匹配的旧文本写入，不替代多页保存与重载的实际验收。

独立端口 5181，内置简体中文，核心版本 2.2.0。运行 `pnpm install` 安装依赖，`pnpm dev` 单独启动，`pnpm build` 验证生成工程。

项目启动前端时 host.cjs 自动启动独立生成 API 8011（backend/.venv）；生成原生作品或打开记录时，API 自动启动本工作台。3000 页面内用跨端口 iframe 保留全部原生编辑行为，支持独立窗口。

slides/knowledge-{UUID}/index.tsx 是每个任务的权威工程：文字修改暂存后需点击原生“保存”写回；再次打开不覆盖。导出在原生编辑器“更多操作”内进行。初始离线 HTML 只是快照，不代表后续 TSX 编辑状态。

迁移时复制 slides、backend/.generated/html，并保留浏览器本地任务身份；分发模块源码时不要打包这些私人生成记录。`.generated` 下为日志，不应提交。

环境变量：OPEN_SLIDE_STUDIO_DIR、OPEN_SLIDE_STUDIO_URL（本机地址）、HTML_GENERATION_API_PORT。不要将原生开发服务公开到外网。详细契约及原生布局修改入口见 backend/tools/open_slide/README.md。
