# 项目内浏览器决策服务

`browser_decision_server.py`、`browser_model.py` 是原项目实际使用的浏览器模型适配器，现随项目维护。
`laya/*.py` 来自 Convai Innovations Laya 0.3.11，保留 Apache-2.0 许可证（`laya/LICENSE`）。
源项目：https://github.com/convaiinnovations/laya 。本地导入来源为此前使用的 Laya 工作区，不复制虚拟环境、账号配置或登录凭证。

环境使用本目录 `pyproject.toml`、`uv.lock` 与项目内 `.venv`，不依赖外部磁盘路径。
模型来自 https://huggingface.co/cklxx/laya-browser ，浏览器决策模型与已移除的标签匹配功能独立。
Docker 构建时下载模型并装入镜像，运行时不下载。普通启动首次自动准备，后续直接复用。
模型约需数 GB 磁盘与内存；默认 CPU，可通过 `LAYA_BROWSER_DEVICE` 更改。
模型文件不提交 Git；离线分发使用已构建 Docker 镜像或连同本目录 `models/` 打包。
