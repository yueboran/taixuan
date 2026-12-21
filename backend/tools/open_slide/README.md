# Open Slide HTML / 中文原生工程独立模块

当前默认输出可编辑的 Open Slide TSX 工程，并在独立端口 5181 的中文原生编辑器打开；可切换离线 HTML 编辑。前端 3000 的 /api/html-generation 由 Vite 单独代理至本模块 API 8011，主业务后端 8000 保持原有职责。启动前端时 host.cjs 自动启动 API，生成/打开工程时后端自动启动原生编辑器。

本目录封装 API、OpenCode 任务编排、结构验证、HTML 排版、成熟编辑器和设计资料。对应前端为 frontend/src/features/html-generation。无需宿主数据库、账号、agent.py、原始 html生成skills 目录或 5180 服务。

## 当前实际流程

1. 工作日志、知识收集、商业分析、个人传记，以及知识编辑器和知识草稿入口使用同一 AI 按钮。打开弹窗复制当前正文，过滤附件、头像和 data URI，不解析附件。
2. GET /catalog 读取 OpenCode 已连接模型。用户选择服务、模型、推理档位、主题、演示/解释模式、3–12 页和补充要求。
3. POST /jobs 创建本地任务。每个浏览器身份最多两个任务；BackgroundTasks 执行，前端轮询状态。关闭弹窗不取消生成。
4. 创建禁止所有工具执行的 OpenCode 会话，发送 SKILL.md、references/design-grammar.md、DeckSpec JSON Schema 和正文。指定模型仅返回内容 JSON，不编写 HTML/JS。
5. Pydantic 验证页数、字段、图解端点和图表来源；renderer.py 转义并排版，editable.py 注入成熟编辑器，输出单文件离线 HTML。
6. 保存 job.json、spec.json、result.html；iframe 预览。二次编辑通过编辑器原生导出器得到当前 HTML，PUT 保存；首次保存备份 original.html。下载也读取当前编辑状态。

登录失效、额度不足或非法结构会显示失败，不自动换模型。后台重启后未完成任务标记中断，不自动续跑。ACTIVE/锁在进程内，当前服务按单进程使用，不能直接开启多个 worker。

## 使用了哪些 skill 和能力

| 来源 | 当前作用 | 真实集成方式 |
| --- | --- | --- |
| 本模块 open-slide-html | 内容规划、可信数据、布局选择、禁止代码输出 | 每次请求直接读取 SKILL.md |
| Frontend Slides Editable | 阅读层级、离线交互、Swiss/slot/object 编辑器 | 设计迁移及 editor_runtime 内嵌真实上游运行时 |
| huashu-design | 对比、字体、编辑式构图、主题设计语法 | 迁移至 design-grammar.md 和 renderer.py，不逐次调用完整上游 skill |
| Visual Explainer | 流程、架构、比较和带来源数据解释 | 迁移至 schema、SVG 排版及设计资料，不运行完整上游工作流 |
| Open Slide | 增强工具的来源和组织方式 | 通过可信 JSON 生成字面量 TSX，交由项目内独立原生 React/Vite 编辑器和 inspector 编辑 |

references 其他指南是开发资料；实际模型请求直接读取 SKILL.md 和 design-grammar.md。上游许可证在 licenses；编辑器来源及本地补丁在 editor_runtime/SOURCE.md。

布局：cover/content/comparison/process/architecture/chart/quote。主题：noir-signal、cobalt-editorial、paper-narrative。图解支持真实关系连线和节点高亮；图表支持正负值和来源备注。

## 二次编辑与边界

支持文字/格式修改、撤销重做、解锁文字块拖动缩放、新增文本/图片/视频、页面复制/删除/排序和离线 HTML 导出。旧生成稿加载时自动补编辑器，不必重新调用模型。

SVG 内部节点、图表数字没有专用数据编辑面板。手工修改写回 HTML，不反向同步 spec.json 或原始知识库正文。首次原稿备份没有恢复按钮。浏览器 UUID 只是本地任务归属，不是账号认证；清除存储或更换 localhost/127.0.0.1 会让历史不可见。保存检查 HTML 标记，不是通用消毒器，必须维持沙箱预览。

## 模块结构与修改入口

- api.py：模型连接、请求、目录、任务存储、取消、保存和 create_router。
- renderer.py：DeckSpec 契约、校验、主题、布局、SVG。
- editable.py：生成页和成熟编辑器 DOM 适配。
- editor_runtime/：成熟编辑器；修改上游代码时同步 SOURCE.md 补丁记录。
- app.py：独立 ASGI 应用，不导入宿主 main.py。
- pyproject.toml：独立包及运行时资源清单。
- tests/：可迁移的模块回归测试。

提升内容质量改 SKILL.md/design-grammar.md；调整排版改 renderer.py；调整编辑映射改 editable.py。增加布局需同步 schema、renderer 和测试；增加主题需同步 THEMES、GenerateRequest.theme 和前端默认值。

## 接入和独立运行

宿主 main.py 通过旧 html_generation.create_router 挂载，旧文件仅作模块别名；前端旧文件也只作兼容导出。现有六处接入无需重写，默认历史仍在 backend/.generated/html。

在 backend 目录使用已有环境：

```powershell
.venv/Scripts/python.exe -m uvicorn tools.open_slide.app:app --host 127.0.0.1 --port 8011
.venv/Scripts/python.exe -m unittest tools.open_slide.tests.test_api
```

健康检查 GET /health；OpenAPI 为 /docs。环境变量须在进程启动前提供，独立应用不自动加载宿主 .env。

复用到其他 Python 项目：复制本目录为 open_slide，或用新项目的包管理器安装本目录。独立入口为 open_slide.app:app。pyproject 已声明技能、设计资料、许可和编辑器资源，可构建 wheel，不需要原始项目目录。

```python
from fastapi import FastAPI
from open_slide.api import create_router
from open_slide.renderer import DeckSpec, render
app = FastAPI()
app.include_router(create_router())
# 可传返回 .id 的身份依赖；prefix 参数可改路由前缀，前端须同步。
# 纯排版无需模型：render(DeckSpec.model_validate(data), 'cobalt-editorial')
```

前端复制 features/html-generation 目录，依赖 React 19、React DOM、lucide-react 和 Tailwind CSS 4。业务只提供 label/sourceType/sourceId/title/source；详见该目录 README。默认 /api/html-generation，VITE_API_BASE_URL 改 API 根路径；建议同源反向代理，独立后端默认未开放跨域。

配置：OPENCODE_SERVER_URL 默认 http://127.0.0.1:4096；OPENCODE_HTML_AUTOSTART=1 仅自动启动默认本机地址；OPENCODE_EXECUTABLE 指定程序；可选 OPENCODE_SERVER_USERNAME/PASSWORD。模型密钥由 OpenCode 管理。

HTML_GENERATION_RUNTIME_ROOT 指定运行根目录：源码宿主默认 backend，安装后的包默认当前工作目录，其下保存 .generated/opencode-workspace。HTML_GENERATION_STORE 可单独指定任务目录。迁移需复制整个任务目录并保留浏览器身份，不要公开挂载任务目录。

## API 契约

默认前缀 /api/html-generation。除 catalog 外均带 X-HTML-Client: UUID，自定义身份依赖时服从宿主约定。

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | /catalog | 模型及主题 |
| POST | /jobs | 创建生成任务，202 |
| GET | /jobs?source_type=...&source_id=... | 最近 20 条历史 |
| GET | /jobs/{id} | 状态，隐藏 owner/session_id |
| GET | /jobs/{id}/result | 可编辑 HTML |
| PUT | /jobs/{id}/result | 保存 {"html":"完整导出HTML"} |
| POST | /jobs/{id}/cancel | 取消并尝试中止模型会话 |

生成必填：source_type、source_id、title、content、provider_id、model_id；可选 variant、theme、mode、page_count、instructions。详细约束见 GenerateRequest/OpenAPI。source_type 支持最长 80 字符的业务标识，接入其他页面无需更改枚举。

## 导出可复用模块包

从 backend 目录执行以下命令，可重复生成同时包含前后端的源码包；只打包模块源码、测试、资料和许可证，不含密钥、环境配置、模型或生成记录：

```powershell
.venv/Scripts/python.exe -m tools.open_slide.bundle --frontend ../frontend/src/features/html-generation --output ../outputs/html-generation-module.zip
```

解压后 backend/open_slide 是完整 Python 模块；frontend/html-generation 是完整 React 功能目录，按上面的接入方法使用。前后端框架依赖由接收项目提供。

## 中文原生工程（当前默认）

新请求 editor 默认 native，也可传 html 保留轻量模式。完成任务保留 spec.json、result.html，并在 apps/open-slide-studio/slides/knowledge-{job_id}/index.tsx 保存可编辑工程；所有模型文字以字面量转义写入 JSX，不执行模型代码。原生编辑后的权威结果是 TSX，原 result.html 只是初稿快照；应使用原生“更多操作”导出当前 HTML/PDF/PPTX。

POST /jobs/{id}/editor 先验证本地任务归属和完成状态，再打开/启动编辑器。旧任务没有工程时从 spec.json 转换，已存在 TSX 永不重新生成覆盖，HTML 手工编辑不会反向迁入。纯 HTML 图表仍无数据面板；原生 SVG 的静态文字可用原生文字编辑，图表数字与条形长度不做自动数据联动。

新增文件：native_renderer.py 原生布局和 SVG JSX，native.py 独立进程及项目管理；修改生成样式优先改 native_renderer.py，轻量 HTML 样式仍改 renderer.py。原生连续阅读模式暂不提供，使用 slides 输出。

配置 OPEN_SLIDE_STUDIO_DIR 指定完整工作台目录，OPEN_SLIDE_STUDIO_URL 默认 http://127.0.0.1:5181（只允许本机回环地址）。HTML_GENERATION_API_PORT 默认 8011，由前端开发启动器使用。工作台依赖通过 pnpm install 安装；启动器不会自动联网安装。若迁移安装后的 Python 包，应明确设置 OPEN_SLIDE_STUDIO_DIR。

原生编辑器独立保存数据，不使用离线编辑器 postMessage 保存协议。工程所在目录只供本机服务使用；当前为单机本地工作台，没有跨用户的原生编辑权限系统。

带原生工作台重新导出源码包：

```powershell
.venv/Scripts/python.exe -m tools.open_slide.bundle --frontend ../frontend/src/features/html-generation --studio ../apps/open-slide-studio --output ../outputs/html-generation-module.zip
```

包内工作台只包含启动、配置和依赖锁文件，不包含 slides 私人演示工程、node_modules 或日志。接收项目执行 pnpm install，再接入 Vite 代理及 host.cjs 启动挂钩（参考宿主 frontend/vite.config.ts），或分别启动 API 8011 与原生编辑器 5181。
