# HTML 生成前端模块

本目录是唯一实现源：AiHtmlGeneratorButton.tsx 管理弹窗、模型设置、历史、轮询、预览、编辑保存和下载；client.ts 管理接口、类型和正文快照；index.ts 是公开入口。

```tsx
import { AiHtmlGeneratorButton } from './features/html-generation';
<AiHtmlGeneratorButton label="生成可视化" sourceType="my-document"
  sourceId={document.id} title={document.title} source={document} />
```

复制本目录到其他 React 工程即可接入，运行依赖 React 19、React DOM、lucide-react；样式依赖 Tailwind CSS 4 扫描本目录。不依赖宿主登录、知识库 Hook 或数据库。sourceType 为最长 80 字符的业务标识，sourceId 最长 160 字符。浏览器身份、来源类型和记录 ID 共同关联历史。

默认请求 /api/html-generation；Vite 环境变量 VITE_API_BASE_URL 指定 API 根路径。建议同源反向代理独立后端，独立服务默认不开放跨域。身份存于 stars:html-client，不是账号认证。

旧路径 components/common/AiHtmlGeneratorButton.tsx 和 services/htmlGeneration.ts 保留兼容导出，新开发使用本目录入口。

iframe 保持 allow-scripts allow-downloads，不添加 allow-same-origin。父窗口以来源窗口和随机 requestId 校验导出响应，通过编辑器获取当前 HTML 后保存/下载。

当前默认原生工程：生成完成后在弹窗内嵌入独立端口 5181 中文工作台，展开“生成设置”可再次调整。原生模式在编辑器内点击“保存”写回 TSX，导出使用内嵌工具栏；原 HTML 下载按钮仅用于离线模式，避免下载过期初稿。旧记录提供“按初稿创建原生工程”，保留原 HTML 修改。
前端 Vite 对 /api/html-generation 单独代理至 8011；apps/open-slide-studio/host.cjs 负责按需启动独立 ASGI，无需重启主业务 8000。
