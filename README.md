# InspireStudio · 公寓部活动宣传台

从一份活动信息生成群通知、可下载海报、口播稿和三幕竖屏视频。国赛分支 `national/2026` 在本人省赛项目 `09e23ed` 的四工坊基础上扩展。示例活动和地点变更均为演示情境。

## V3 入口

- 仅看效果可直接打开顶层 InspireStudio.html，选择“活动宣传台”。离线文案库不调用大模型。
- 使用本机 Qwen2.5 1.5B 时，完整解压后双击 Start-Local-AI.cmd，访问 [活动宣传台](http://127.0.0.1:17860/#/campaign)。首次准备需联网并确认下载。模型就绪后可断网使用。
- [查看四次迭代和实测对照](docs/evidence.md) · [本机运行说明](docs/local-ai.md) · [演示提纲](docs/recording.md)。实测导出位于 samples 目录。代码版本为 national/2026 分支 7c9bf1b，之后仅整理说明与证据。

## 十分钟复现路线

### 直接体验（约 2 分钟）

解压评审包，使用桌面 Edge 或 Chrome 打开包顶层的 `InspireStudio.html`。无需联网、安装依赖或填写密钥。单独下载的 Git 源码不含 dist，请先按下节构建。

1. 在活动宣传台点击“模拟雨天换场地”，检查群通知变成地点变更通知，海报地点为“学生活动中心”。
2. 切换“口播稿”，确认活动时间未改变。切换“短视频”，拖到 7 秒，确认时间和新地点。录制时保持标签页在前台约 15 秒，下载无声 WebM。
3. 下载宣传包，解压核对 TXT、PNG、SRT、JSON。已下载和已发布的文件不会自动更新。
4. 试着把“参与方式”改为“去凤栖苑广场登记”，应出现旧地点提示并阻止导出。恢复示例，再测试“AI 协作”。
5. 可直接用测试输入 `{"hook":"让旧物走进新的故事"}` 检查采纳流程，再用 `{"hook":"送学分","where":"操场"}` 检查拒绝路径。这两条是测试样例。直接打开 HTML 可使用文案库推荐或手动检查。要使用本机 Qwen，请阅读 [V3 本机模型与验收说明](docs/local-ai.md)，运行 Start-Local-AI.cmd。首次下载需联网。

### 从源码构建（其余时间取决于网络）

Windows、Node.js 26.13.0、npm 11.20.0。建议空目录解压。PowerShell 进入含此文件的源码根目录执行

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run test:campaign
npm.cmd run lint
npm.cmd run portable
Start-Process -FilePath (Resolve-Path .\dist\InspireStudio.html)
```

也可在 frontend 执行 `npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort`，打开 [活动宣传台](http://127.0.0.1:5173/#/campaign)。完整前端测试命令为 `node --test tests/*.test.ts`。前端依赖清单和版本分别在 package.json 与 package-lock.json。环境变量模板为根目录 .env.example，默认没有必填项。计时为复现目标，未在全新联网机器上计时。

### 可选后端

Python 3.12.7。另开终端在源码根目录执行

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

[健康检查](http://127.0.0.1:8000/api/health) 正常时返回 status=ok 和 database=connected。可选 FastAPI + SQLite 服务只负责健康检查。前端使用浏览器本地存储，离线版与开发服务器不共享草稿，清理浏览器数据可能导致丢失。本机试听依赖系统语音，不随视频导出。媒体录制取决于 MediaRecorder 支持。

## 版本与边界

- [省赛基线与国赛开发记录](docs/national-2026.md)。阶段报告为历史资料。现有四工坊保留，新增宣传台统一生成四类结果，不会改写原工坊中的历史作品。
- 原有文案和图片工坊使用本地模板，音频转写为示例。国赛版使用规则组装信息、自绘 Canvas 图形、浏览器录制和结构化回复校验。AI 参与开发，支持手动检查、离线文案检索和可选本机推理，人工负责事实审核。不能从关键词校验推断文本一定准确。
- 评审压缩包不含 .git、模型权重、依赖目录或历史下载缓存。源码构建后，离线入口在 frontend/dist/InspireStudio.html。固定端口的本机服务与直接双击文件的草稿存储相互独立。
