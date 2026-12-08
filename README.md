# 伴学 · AI Agent

一个面向大学生的 AI Agent：**学习助手 + 生活伴侣**。

当前进度：**V3 前端 MVP（React）+ 扫描版 PDF OCR + 七项学习/生活增强 + 全量课件/数据工具 + 学习首页/课程工作台/番茄钟 + 生活首页/全局模式切换 + 每日费用保护/新手引导/手机底部导航**。
本阶段目标：邀请码注册、JWT 登录、所有接口按用户隔离；React 前端能登录、聊天、按科目/模式看历史、折叠侧边栏、删除历史、管知识库/题库；知识库按科目分组，PDF/配套 PDF 可直接翻页阅读；扫描版 PDF 上传后自动逐页 OCR 入库；错题本、日程提醒、早晚简报、引用预览、用量、费曼、习惯打卡全部可用；学习模式有首页看板、课程/章节工作台、课件页内提问，以及带动专注记录的网页番茄钟；生活模式也有首页，侧边栏可直接切换学习/生活，设置与用量收进左下角账号菜单；默认开启用户级/全站级每日额度，超限后聊天返回 429，设置页可看今日用量。

---

## 已经实现

| 能力 | 说明 |
|---|---|
| `GET /health` | 健康检查，会真的查一次数据库 |
| 注册 / 登录 | `POST /api/auth/register`（必须邀请码）/ `POST /api/auth/login`，bcrypt + JWT 7 天 |
| 用户隔离 | 所有业务接口都从 `Authorization: Bearer <token>` 取当前用户；A 的会话/题目给 B → 404 |
| 邀请码 | `scripts/create_invite.py` 生成一次性/多次邀请码 |
| React 前端 | `web/`：登录/注册、聊天、按科目分组历史、知识库（按科目分组、PDF 翻页预览）、题库；学习/生活双主题；侧边栏可折叠；顶部双段按钮全局切换学习/生活；历史按学习/生活模式隔离、支持删除；设置与用量收进左下角账号菜单；原 Streamlit 保留在 `ui/` 作旧入口 |
| `POST /api/chat` | 对话接口，SSE 返回 |
| 工具循环 | 模型要调工具 → 执行 → 结果回填 → 再问，最多 5 轮 |
| 十一个工具 | 时间、计算器、待办、`search_notes`（课程资料检索）、`web_search`（Tavily 联网检索）、`memory`（长期记忆），以及五个只读数据工具：`calendar`（日程）、`review`（错题本）、`habits`（习惯）、`news`（每日新闻）、`usage`（用量） |
| 课程资料 | 上传 PDF / DOCX / PPTX / MD / TXT，解析后存入 `chunks` 表；扫描版 PDF 自动逐页 OCR |
| 扫描版 PDF OCR | 文字层为空时用 pypdfium2 渲染页面，Qwen-VL 逐页转写；默认最多 80 页、150 DPI |
| 本地检索 | BM25 + 中文二元组分词；个人资料 + 公共课程资料（`user_id=0`）一起检索，按 `course` 过滤，回答带 `[L1]` 出处 |
| 公共课程资料 | 61 个 PPTX 全量入库（ch01–ch10），所有登录用户都能检索；个人上传的资料仍然只给自己看 |
| 科目维度 | 每个会话绑定一个 `course`；检索默认只查这门课，不再把不同科目混在一起 |
| 学习首页 | 学习模式默认页：考试倒计时、今日目标环、到期错题/今日专注/连续天数/资料数、今日建议、本周专注柱状图、课程卡和最近会话 |
| 生活首页 | 生活模式默认页：暖色问候、今日日程时间线、今日待办（可直接完成）、习惯打卡、今日新闻和最近生活对话 |
| 全局模式切换 | 侧边栏顶部「学习 / 生活」双段按钮，任何页面都能切；切换后回对应首页，学习蓝紫、生活暖橙，导航也随模式变化 |
| 课程 / 章节工作台 | 按课程聚合章节；每章能看课件、复习错题、直接问这一章；显示章节掌握度和最近对话 |
| 课件页内提问 | 知识库预览页点「问这一页」，把文档、页码和该页文本一起带进聊天，回答仍带 `[L]` 出处 |
| 网页番茄钟 | 25/45/60 分钟、任务/课程、暂停/继续/放弃/提前完成；用 `endAt` 时间戳计时，刷新可恢复；完成后写入 FocusSession，学习首页显示今日/本周专注 |
| 学习记录 | `GET /api/sessions?course=...&mode=study|life` 按科目/模式列会话，`?q=...` 按关键词搜历史；`DELETE` 删除会话时题目保留在题库 |
| 题目入口 | 粘贴文字、上传 PDF/Word/PPTX、拍照；先存 `draft`，确认/改错后变 `confirmed` |
| 拍照转写 | Qwen-VL 只做「图 → 文字 + LaTeX」，不解答；图片压缩到长边 1600px |
| 题目讲解 | `POST /api/chat` 带 `question_id`；未确认的题接口层直接 409 |
| 解题节奏 | 默认只给提示；说「继续」给下一步；说「直接看答案」才给完整解答 |
| 生活模式 | 情绪标签 + 温和人格；先接住情绪，不诊断、不说教 |
| 生活待办卡 | 生活模式侧栏显示「今日待办」：快速添加（默认今天 23:59 截止）、勾选完成、展开全部未完成 |
| 错题本 / 薄弱点 | 自测答错自动进入；聊天讲解完可点「加入错题本」手动保存（支持选择题和回忆卡，选择题会自动识别 A–D 与答案）；按 3/7/14/30 天间隔复习，连续答对 3 次标记「已掌握」 |
| 课表 / 日程 | 学习/生活都能加日程；支持每周重复、导入 `.ics`、上传课表图片自动识别；开始前 30 分钟通过 PushPlus 提醒 |
| 早晚简报 | 早上推今日日程+到期待办，晚上推完成/未完成复盘；时间可配置；新闻不再随简报推送 |
| 每日新闻 | 生活模式侧栏独立页面：五个方向各 2 条，带出处链接；只保留最近 3 天，过期自动清理 |
| 通知中心 | 简报、待办、日程、习惯、错题、新闻都在站内留通知；顶栏铃铛和侧栏显示未读数，支持标记已读/全部已读，没配 PushPlus 也不会漏 |
| 学习闭环 | 错题本显示「章节掌握度」和到期提醒；填考试日期生成「考前冲刺」每日复习目标 |
| 生活闭环 | 日程冲突检测、习惯每日提醒时间、新闻已读/收藏 |
| 引用预览 | 回答下方显示 `[L1]` / `[W1]` 芯片；点开可看文件名、章节、页码和原文片段，笔记还能打开原文件 |
| 用量面板 | 按天记录轮次、输入/输出 token、估算费用；设置页看近 30 天汇总和最近 10 天明细 |
| 每日额度保护 | 用户级/全站级每日轮次、Token、费用上限；聊天前检查，超限返回 429（带 `Retry-After`），次日 00:00 重置；设置页显示今日额度条 |
| 新手引导 | 每个账号首次登录展示 3 步引导：学习首页、聊天/错题本、生活模式；可关闭，记住已读 |
| 重新生成 | 最后一条回答下方可「重新生成」，沿用同一个问题，不重复插入用户消息 |
| 手机底部导航 | 900px 以下固定底部「首页/聊天/错题/资料」或「首页/聊天/日程/习惯」，聊天输入框不会被遮 |
| 费曼模式 | 学习模式打开「费曼」后，AI 不直接讲，而是要求你用自己的话复述，再逐句挑漏洞 |
| 习惯打卡 | 生活模式加习惯，支持每日打卡、连续天数、本周次数和删除 |
| 长期记忆 | 记住/查看/搜索/删除；「记住…」会兜底落库；按 `user_id` 隔离，不串人 |
| 待办提醒 | 加 `remind_at`，支持今天/本周；后台每 30 秒扫描到点待办 |
| 手机推送 | PushPlus token 配置、测试发送；失败重试 3 次，成功写 `reminded_at` 去重 |
| L3 自测 | 按课程/章节出 1–10 道选择题，提交后判分 + 解析 + `[L]` 出处 |
| 联网检索 | 本地课件没覆盖时调用 `web_search`（Tavily），回答带 `[W1]` 出处；本地优先，冲突以课件为准 |
| 批量导入 | `scripts/ingest_course.py` 导入 ch01–ch10 课件到公共资料库，优先 PPTX；61 个 PPTX 已全部入库 |
| 扩展自检 | `scripts/check_w3_extras.py` 检查拍照/联网 Key，并可真实跑一张图/一次搜索 |
| W3 验收 | `scripts/w3_acceptance.py` 生成 10 张印刷体题目截图、跑 6 个问题，报告写到 `data/acceptance/w3_report.md` |
| 工具 trace | SSE 里会发 `tool_call` / `tool_result` 事件 |
| 会话与消息落库 | `chat_sessions` / `messages`，都带 `user_id` |
| 友好错误 | 没配 Key 返回 503；工具报错转成文本，不崩整个请求 |
| 测试 | 96 个用例：健康检查、流式落库、工具循环、计算器、待办、RAG、上传/删除、学习记录、题目确认、解题阶段、自测判分、联网检索、图片压缩、扫描 PDF OCR、情绪、记忆、推送、提醒、注册登录、邀请码、越权隔离、错题复习、手动错题/回忆卡、周重复日程、ICS、习惯、用量、结构化引用、费曼、过期日程不补发、每日新闻缓存与 3 天清理、公共资料检索、五个只读数据工具、站内通知未读/已读、学习掌握度/考前计划、日程冲突、习惯提醒、新闻已读/收藏、知识库文本/配套 PDF 预览、学习首页/课程工作台、专注记录、课件页上下文、生活首页聚合、每日额度 |

> 已在 Python 3.14 + FastAPI 0.162 下验证：96 个测试全过；ch01–ch10 共 61 个 PPTX（62 份文档，含 1 份 PDF）已入公共资料库，共 1329 个 chunk；`lmj7878`、`reactdemo` 等普通用户都能检索到公共课件，真实提问「0-1 背包的状态转移方程」会先调 `search_notes`，回答带 `[L3]` 引用；真实 DeepSeek 已能按 ch03 出 2 道自测题。
>
> V3 前端已用 React + Vite 重写；扫描版 PDF 已用 PIL 生成的图片型 PDF 跑通真实 OCR（1 页入库）。W5 的邀请码、JWT、用户隔离；W3 的拍照与联网验收仍有效：10 张印刷体截图 **10/10 可读**，6 个问题 **6/6 通过**，本地 `[L]` 引用 **4/4**。W6 新增的错题本、日程、简报、引用、用量、费曼、习惯已接前后端，真实引用/费曼链路跑通；课表图片识别和 PushPlus 设置入口已补齐；每日新闻改为站内页（5 个方向 × 2 条，保留 3 天，不再推送）；新增公共课程资料和五个只读数据工具（日程/错题本/习惯/新闻/用量），以及站内通知中心、学习/生活闭环；新增学习首页、课程/章节工作台、课件页内提问和带动专注记录的网页番茄钟；生活模式新增首页和全局模式切换；新增每日额度保护、首次登录新手引导、回答重新生成和手机底部导航；`pytest` **96 passed**。

**已知限制**：
- 早晚简报、日程提醒依赖 PushPlus 通道；没配 token 时只生成内容，不会真的推送。
- 扫描版 PDF 默认最多 80 页、150 DPI；超限会提示拆小，手写/复杂排版 OCR 不保证。
- 构建有单个 JS chunk > 500 KB 的警告，不影响运行；后续可做路由懒加载。
- 每日额度是「请求前检查」的软限额：最后一次请求可能略超，多人同时请求也可能短暂并发超出；要硬限额需要队列/预扣费。
- `calculator` 仍靠模型主动调用，不能保证每道计算题都复核。

---

> 要部署到云服务器给同学用，直接看 **[docs/上线部署指引.md](docs/上线部署指引.md)**：服务器选型、Nginx、HTTPS、数据迁移、课件路径修复、备份和验收清单都在里面。
>
> **第一次买服务器、不知道控制台怎么点？** 先看 **[docs/服务器购买与登录保姆级指引.md](docs/服务器购买与登录保姆级指引.md)**：从注册、选配置、找公网 IP，到打开网页终端/SSH 登录，一步一步写清楚了。

## 快速开始

### 0. 准备

- Python 3.11+（3.14 也可以）
- Git（提交代码用；没装也能先跑，安装方法见文末「附录：安装 Git」）

### 1. 创建虚拟环境并安装依赖

> 下面的命令都在 **Windows PowerShell** 里执行（不是 cmd，也不是 Git Bash）。

```powershell
# 先进入项目目录（requirements-dev.txt 在这里）
cd "C:\Users\梁明健\Desktop\deepseek harness 工作区\ai-agent开发工作区\ai-agent"

python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
```

> 这里**不用** `pip install -e .`。项目直接在当前目录运行，不需要安装成包；
> 用 `requirements-dev.txt` 还能避开 setuptools 构建依赖的问题。

激活成功后，提示符前面会多出 `(.venv)`。如果没看到，就说明没激活成功。

如果 PowerShell 提示「禁止运行脚本」：

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

然后再执行一次 `.\.venv\Scripts\Activate.ps1`。

**不想激活也可以**，直接调用 venv 里的 Python，效果一样：

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
```

后面所有 `python`、`pip`、`uvicorn` 命令，都可以用
`.\.venv\Scripts\python.exe -m ...` 代替，例如：

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

macOS / Linux 才用下面这段（Windows 不要用）：

```bash
source .venv/bin/activate
pip install -r requirements-dev.txt
```

### 2. 配置密钥

```powershell
copy .env.example .env
```

打开 `.env`，把 `DEEPSEEK_API_KEY` 换成真实 Key。没有 Key 时服务也能启动，只是 `/api/chat` 会返回 503。

> 注意：Key 必须是 **DeepSeek 开放平台**（platform.deepseek.com）创建的，不是阿里云百炼/Qwen 的 Key。
> 本地开发时项目会优先读 `.env`，即使系统里还残留旧的 `DEEPSEEK_API_KEY` 也不会覆盖它。

拍照讲题另外需要 `VISION_API_KEY`（阿里云百炼 Qwen-VL）。不填也能启动，只是上传图片会返回 503；文字/PDF/PPTX 正常。

联网检索需要 `TAVILY_API_KEY`（<https://app.tavily.com> 注册后创建，免费额度够用）。不填也能启动，只是模型调用 `web_search` 时会收到「未配置」提示，本地 `search_notes` 照常工作。

### 3. 启动

```powershell
uvicorn app.main:app --reload
```

> 这个窗口会一直被服务占用，**不要关，也不要在里面按 Ctrl+C**。
> 看到 `Uvicorn running on http://127.0.0.1:8000` 就说明启动成功。
> 下面的第 4 步请**另开一个 PowerShell 窗口**执行。

打开：

- 接口文档：<http://127.0.0.1:8000/docs>
- 健康检查：<http://127.0.0.1:8000/health>

### 3.5 注册、登录与 React 前端

**先生成一个邀请码**（另开一个窗口，在 `ai-agent` 目录下）：

```powershell
.\.venv\Scripts\python.exe scripts\create_invite.py --uses 1 --days 30 --note "算法班同学"
```

把输出的 `AI-XXXXXXXX` 填进注册表单。用 PowerShell 注册并拿到 token：

```powershell
$body = @{
  username = "yourname"
  password = "password123"
  display_name = "你的昵称"
  invite_code = "AI-XXXXXXXX"
} | ConvertTo-Json -Compress
$login = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/auth/register" `
  -Method Post -ContentType "application/json; charset=utf-8" -Body $body
$token = $login.access_token
$headers = @{ Authorization = "Bearer $token" }
```

之后所有 `/api/*` 业务接口都要带 `-Headers $headers`。没带或 token 过期会返回 **401**。

**启动 React 前端**（再开一个窗口，进入 `web/`）：

```powershell
cd web
pnpm install
pnpm dev
```

浏览器打开 <http://127.0.0.1:5173>。用刚才注册的账号登录；token 存在 localStorage，刷新不会掉登录。
页面：学习首页 / 生活首页、聊天、按科目分组的会话历史、知识库、题库；侧边栏顶部直接切换学习/生活模式。侧栏可折叠；历史只显示当前模式；会话右侧垃圾桶可删除（题目会保留在题库）；设置与用量在左下角账号菜单里。

**手机访问（同一 Wi-Fi）**：

```powershell
# 前端改为监听局域网，然后查电脑 IPv4
pnpm exec vite --host 0.0.0.0
ipconfig
```

手机浏览器打开 `http://电脑IPv4:5173`（例如 `http://192.168.1.23:5173`），不要用 `127.0.0.1`——那指向手机自己。第一次访问如果被拦，允许 Windows 防火墙里的 Node.js 通过“专用网络”。API 仍只监听 `127.0.0.1:8000`，由 Vite 代理转发，手机不需要直接访问 8000。

> `pnpm dev` 会把 `/api` 和 `/health` 代理到 `http://127.0.0.1:8000`，所以先启动后端。
> 生产构建：`pnpm build`，产物在 `web/dist/`。
>
> 旧 Streamlit 入口仍在 `ui/app.py`，命令是
> `.\.venv\Scripts\python.exe -m streamlit run ui/app.py`（8501），仅作兼容保留。

### 4. 试一次对话

> W5 起所有 `/api/*` 都要登录。下面的 `Invoke-RestMethod` 请加上 `-Headers $headers`；
> `curl.exe` 请加 `-H "Authorization: Bearer <token>"`。`$headers` 怎么来见 3.5。

新开一个 PowerShell 窗口（不需要激活 venv）。

Windows PowerShell 5.1 对 JSON 引号非常敏感，先用手头最稳的方式验证接口：

```powershell
$body = @{ message = "用一句话解释什么是递归"; mode = "study" } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/chat" -Method Post -ContentType "application/json; charset=utf-8" -Body $body -Headers $headers
```

> 它会等模型答完一次性返回（不是逐字流式），但能确认整条链路是通的。

想逐字看流式输出，用 `curl.exe`，并在前面加 `--%`，让 PowerShell 原样传参、不要动引号：

```powershell
curl.exe --% -N -X POST http://127.0.0.1:8000/api/chat -H "Content-Type: application/json" -d "{\"message\":\"用一句话解释什么是递归\",\"mode\":\"study\"}"
```

如果还是报 422 或 `URL rejected`，用 JSON 文件（最稳，支持流式）：

```powershell
$json = '{"message":"用一句话解释什么是递归","mode":"study"}'
[IO.File]::WriteAllText("$PWD\body.json", $json, (New-Object Text.UTF8Encoding($false)))
curl.exe -N -X POST http://127.0.0.1:8000/api/chat -H "Content-Type: application/json" --data-binary "@body.json"
```

返回是一行行 SSE：

```
data: {"session_id": 1}

data: {"delta": "递归"}

data: {"delta": "就是"}

...

data: [DONE]
```

第二轮带上 `session_id`，它就能接着上文聊：

```powershell
curl.exe --% -N -X POST http://127.0.0.1:8000/api/chat -H "Content-Type: application/json" -d "{\"message\":\"再举个例子\",\"session_id\":1}"
```

### 5. 试工具

W2 之后，这几句话会真正触发工具：

| 用户说 | 调用的工具 |
|---|---|
| 「现在几点了？」 | `get_current_time` |
| 「2+3*4 等于多少？」 | `calculator` |
| 「帮我记一下周五交实验报告」 | `get_current_time` + `todo(add)` |
| 「我有哪些待办？」 | `todo(list)` |

工具调用时，SSE 会先出现两类事件，再出现 `delta`：

```
data: {"type": "tool_call", "name": "get_current_time", "arguments": "{}"}

data: {"type": "tool_result", "name": "get_current_time", "result": "当前时间：2026-11-02 08:53（UTC+8，星期一）"}

data: {"delta": "现在是 **2026 年 11 月 2 日 星期一 早上 8:53**"}
```

快速验证：

```powershell
$body = @{ message = "现在几点了？"; mode = "study" } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/chat" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

### 6. 上传课件 / 建知识库

单个文件走上传接口：

```powershell
curl.exe --% -X POST http://127.0.0.1:8000/api/documents -F "file=@C:\Users\梁明健\Desktop\deepseek harness 工作区\ai-agent开发工作区\ai-agent\data\course_materials\算法设计与分析\ch01\ch01算法概述.pptx" -F "course=算法设计与分析" -F "chapter=ch01"
```

返回里会有 `chunks` 数量。批量导入 ch01–ch03：

```powershell
.\.venv\Scripts\python.exe scripts\ingest_course.py --chapters ch01,ch02,ch03
```

然后问：

```powershell
$body = @{ message = "0-1背包的状态转移方程是什么？"; mode = "study"; course = "算法设计与分析" } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/chat" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

Agent 会先调 `search_notes`，回答里带 `[L3]` 这样的出处。

知识库页面会按「科目」分组，公共课件和个人资料都能看到。点「打开」：

- PDF：逐页渲染成图片，支持上一页/下一页和缩放；手机也不会被原生 PDF 查看器横向裁切。
- PPTX：同名目录下有配套 PDF 时自动用 PDF 预览；课程资料已经自带。
- MD/TXT：直接按文本阅读。
- DOCX / 没有配套 PDF 的 PPTX：提示下载后用 WPS/Office 打开。

### 7. 按科目找学习记录

传了 `course` 的会话会绑定这门课，检索默认只查这门课：

```powershell
curl.exe --get http://127.0.0.1:8000/api/sessions --data-urlencode "course=算法设计与分析"
```

按关键词搜历史（标题或消息内容）：

```powershell
curl.exe --get http://127.0.0.1:8000/api/sessions --data-urlencode "q=背包"
```

只看学习或生活模式的历史：

```powershell
curl.exe --get http://127.0.0.1:8000/api/sessions --data-urlencode "mode=study"
curl.exe --get http://127.0.0.1:8000/api/sessions --data-urlencode "mode=life"
```

删除一条历史（题目会保留在题库）：

```powershell
curl.exe -X DELETE http://127.0.0.1:8000/api/sessions/15
```

回看某个会话：

```powershell
curl.exe http://127.0.0.1:8000/api/sessions/15/messages
```

> 一个会话只属于一门课和一个模式。带着 `session_id` 换科目或换学习/生活模式，接口都会返回 409，提示新建会话，避免历史记录串在一起。

### 8. 录题：粘贴 / 上传 / 拍照

题目不会直接拿去讲：先存成 `draft`，你确认（可以顺手改错字）之后才变 `confirmed`，接口层会拦住未确认的题。

**粘贴文字：**

```powershell
$body = @{
  text = "0-1 背包问题的状态转移方程是什么？"
  course = "算法设计与分析"
  chapter = "ch03"
} | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/questions/text" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

**上传 PDF / Word / PPTX / 图片：**

```powershell
curl.exe --% -X POST http://127.0.0.1:8000/api/questions/upload -F "file=@C:\path\to\题目.png" -F "course=算法设计与分析" -F "chapter=ch03"
```

图片支持 JPG/PNG/WebP、≤10MB；文档支持 PDF/PPTX/DOCX/MD/TXT、≤20MB。图片会先压缩到长边 1600px，再交给 Qwen-VL 只做转写（文字 + LaTeX），不会解答。

> 没配 `VISION_API_KEY` 时，图片入口返回 503，并提示去 `.env` 配置；文字/文档入口不受影响。

**确认题干（可改错字）：**

```powershell
$body = @{ text = "改好的题干……" } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/questions/1/confirm" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

**带题讲解：**

```powershell
$body = @{ message = "请讲解这道题"; mode = "study"; question_id = 1 } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/chat" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

后端会把已确认的题干拼进这次提问，前端不用重复传题干。题目图存在 `data/uploads/questions/{user_id}/`，**不会进入 chunks**。

**控制解题节奏：**

默认是「先提示」，不会一上来给答案。也可以显式传：

```json
{"message": "请讲解这道题", "mode": "study", "question_id": 1, "teaching_stage": "hint"}
```

- `hint`：最多 3 句话 + 一个问题，只给思路
- `step`：只推进一步，还不给最终答案
- `answer`：完整解答，按「课程 / 题型 / 知识点 / 思路 / 步骤 / 答案 / 依据 / 易错点」输出

不传 `teaching_stage` 时，说「继续 / 下一步 / 然后呢」会自动进 `step`，说「直接看答案 / 给答案」会自动进 `answer`。

### 9. L3 考前自测

按课程/章节从本地课件出选择题（1–10 道），出题前不返回答案：

```powershell
$body = @{
  course = "算法设计与分析"
  chapter = "ch03"
  topic = "0-1背包"
  count = 2
} | ConvertTo-Json -Compress
$quiz = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/quizzes/generate" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
$quiz.items | Format-Table id, question, options
```

提交答案（key 是题目 id，value 是 A/B/C/D）：

```powershell
$answers = @{}
$quiz.items | ForEach-Object { $answers[$_.id] = "A" }
$body = @{ answers = $answers } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/quizzes/$($quiz.id)/submit" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

提交后会返回 `score` / `percent` / 每题 `your_answer`、`correct_answer`、`explanation` 和 `[L]` 出处。`GET /api/quizzes/{id}` 永远不返回答案。

### 10. 联网检索（web_search）

Agent 的默认顺序是：**先查本地课件 `search_notes`，本地不够才联网**。
如果问题涉及最新信息，或者你明确说「联网查一下」，它会调用 `web_search`（Tavily），回答里用 `[W1]`、`[W2]` 标网页出处。

```powershell
$body = @{
  message = "先查本地课件，再用网上资料补充：0-1 背包的状态转移方程怎么推？"
  mode = "study"
  course = "算法设计与分析"
} | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/chat" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

配置真实 Key：

```powershell
# 打开 .env，把下面这行改成自己的 Key
TAVILY_API_KEY=tvly-xxxxxxxx
```

然后重启 uvicorn，先单独跑一次搜索自检（不经过模型，最快确认 Key 和网络都通）：

```powershell
.\.venv\Scripts\python.exe scripts\check_w3_extras.py --web "0-1 背包 动态规划 状态转移方程"
```

看到 `[W1] 标题 / URL / 摘要` 就说明联网通了。拍照也能一起自检：

```powershell
.\.venv\Scripts\python.exe scripts\check_w3_extras.py --image "C:\path\to\题目.jpg" --web "动态规划"
```

> `TAVILY_API_KEY` 没配时，`web_search` 不会让整个请求崩掉，而是返回一句「还没有配置 TAVILY_API_KEY」，模型会据此告诉你先补 Key；本地 `search_notes` 不受影响。
>
> 联网结果可能过时，关键结论仍以课程课件为准；两者冲突时提示词要求「以课件为准，并说明差异」。

### 11. W6 七项增强

React 前端已经接好，登录后按模式看左侧导航：

- **学习模式**：学习首页、课程、聊天、错题本、知识库、题库、通知。
- **生活模式**：生活首页、聊天、每日新闻、日程、习惯、通知；侧栏还有「今日待办」。
- **设置与用量**：不再占生活导航，统一放在左下角账号 →「设置与用量」。
- **切换模式**：侧栏顶部「学习 / 生活」双段按钮，任何页面都能切，切完回对应首页。

四块新页面：

| 页面 | 能做什么 | 主要接口 |
|---|---|---|
| 错题本 | 自测答错自动进来；聊天回答下方可手动「加入错题本」；按今天/全部/已掌握筛选；选择题作答看解析，回忆卡先想再看答案、自评记住/没记住 | `GET/POST /api/review/items`、`POST /api/review/items/{id}/answer`、`POST /api/review/items/{id}/self-check` |
| 日程 | 未来 30 天；加日程、每周重复、导入 `.ics`、上传课表图片识别、删除 | `/api/calendar/events`、`/api/calendar/import`、`/api/calendar/import-image` |
| 习惯 | 加习惯、每日打卡、连续天数/本周次数、删除 | `/api/habits`、`/api/habits/{id}/toggle` |
| 设置与用量 | 早晚简报开关/时间、PushPlus token 配置/测试、近 30 天 token/费用 | `/api/settings`、`/api/push/channel`、`/api/usage/summary` |
| 每日新闻 | 生活模式独立页：五个方向各 2 条，带出处链接；只保留最近 3 天，过期自动清理 | `GET /api/news?days=3`、`POST /api/news/refresh` |

聊天里还能用：

- **引用预览**：回答下方的 `[L1]`/`[W1]` 芯片，点开看文件名、章节、页码、片段；笔记题可打开原文件。
- **费曼模式**：讲题节奏旁的「费曼」；开启后 AI 不直接讲，先让你复述，再逐句挑漏洞。
- **课表图片识别**：日程页右上角「上传课表图片」，模型会识别课程、周几、时间和地点，按每周重复导入；重复课程会跳过。图片要求 JPG/PNG/WebP、≤10MB，清晰度越高越准。
- **早晚简报/日程提醒**：需要先在「设置」里配好 PushPlus；没配 token 时只生成内容，不会推送。
- **手动加入错题本**：学习模式每条回答下方有「加入错题本」；弹窗会自动识别回答里的 A–D 选项和「答案：C」，也可以手动切换「选择题 / 回忆卡」，改题目/选项/答案/解析/科目/章节后保存。AI 本身没有写错题本的工具，不会假装已收录；它只负责讲解，是否保存由你点按钮决定。

接口冒烟（登录后带 Bearer）：

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/review/stats -Headers $headers
Invoke-RestMethod http://127.0.0.1:8000/api/calendar/events -Headers $headers
Invoke-RestMethod http://127.0.0.1:8000/api/habits -Headers $headers
Invoke-RestMethod http://127.0.0.1:8000/api/usage/summary -Headers $headers
Invoke-RestMethod http://127.0.0.1:8000/api/news -Headers $headers
```

### 12. 每日新闻（站内，不推送）

生活模式侧栏 →「每日新闻」：

- 五个方向（科技/AI、国内、国际、财经、体育），每个方向 2 条；
- 每条有标题、摘要、来源域名、发布时间和原文链接；
- 只保留最近 3 天（今天 + 前 2 天），后台提醒循环和页面访问都会清理过期记录；
- 抓取用 Tavily News（`topic=news`、`days=2`），每个用户每天缓存一份；
- 页面右上角「刷新今日新闻」会重建今天的数据；
- 早晚简报不再包含新闻，也不会把新闻推到手机。

### 13. W7 学习首页 / 课程工作台 / 番茄钟

学习模式现在默认进「学习首页」，不再是一打开就是空聊天。

| 功能 | 说明 | 主要接口 |
|---|---|---|
| 学习首页 | 考试倒计时、每日目标环、到期错题/今日专注/连续天数/资料数、今日建议、本周专注柱状图、课程卡、最近会话 | `GET /api/study/overview`、`GET/PUT /api/study/profile` |
| 课程 / 章节工作台 | 按课程聚合章节；每章可看课件、复习错题、直接问这一章；显示章节掌握度 | `GET /api/study/workspace?course=` |
| 课件页内提问 | 知识库 PDF 预览点「问这一页」；聊天带 `document_id`/`page`，后端取该页 chunk 作为上下文 | `POST /api/chat` 的 `document_id`、`page` |
| 网页番茄钟 | 25/45/60 分钟；任务/课程；`endAt` 计时、暂停/继续/放弃/提前完成；刷新恢复；完成后写专注记录 | `POST/PATCH /api/focus/sessions`、`GET /api/focus/stats` |

番茄钟的计时核心不是每秒减一，而是保存结束时间：

```ts
const endAt = Date.now() + minutes * 60_000;
const remaining = Math.max(0, endAt - Date.now());
```

这样切后台、刷新页面、手机锁屏再回来都不会漂。浏览器通知需要用户允许；手机锁屏后网页可能被系统挂起，不能保证一定响铃。

使用顺序：

1. 学习首页看「今天建议」，点「开始专注」或课程卡；
2. 课程工作台按章过课件/错题；
3. 知识库打开课件，点「问这一页」直接问当前页；
4. 番茄钟结束后，学习首页的今日专注、连续天数会更新。

方案和工期估算见 [docs/学习功能优化与番茄钟方案.md](docs/学习功能优化与番茄钟方案.md)。

### 14. 生活首页与全局体验

生活模式现在也有默认首页，和学习的首页对称，但气质是暖色、轻量的。

| 功能 | 说明 | 主要接口 |
|---|---|---|
| 生活首页 | 问候/下一件日程、今日待办、习惯打卡、今日新闻、最近生活对话 | `GET /api/life/overview` |
| 全局模式切换 | 侧边栏顶部双段按钮，任何页面直接切；切换后回对应首页 | 前端状态 |
| 账号菜单 | 设置与用量、退出登录收进左下角头像菜单 | 前端状态 |
| 日程筛选 | 今天 / 本周 / 未来 30 天；今天分组高亮 | `GET /api/calendar/events` |
| 新闻自动抓取 | 登录后后台请求一次今日新闻；生活首页/新闻页直接有内容 | `GET /api/news?days=1` |

几个约定：

- 学习模式是蓝紫，生活模式是暖橙；侧栏导航、首页、按钮都会跟着变。
- 模式切换不会把另一个模式的历史混进来；每个会话仍然只属于一个模式。
- 设置与用量不是生活专属，学习模式也能从账号菜单进入。
- 新闻不再推送；打开 Agent 时自动抓一次，失败就静默，不影响聊天。

### 15. 每日费用保护与体验打磨

#### 每日额度

默认配置在 `.env`（见 `.env.example`）：

| 配置 | 默认 | 说明 |
|---|---|---|
| `QUOTA_ENABLED` | `true` | 总开关 |
| `DAILY_USER_TURNS` | `50` | 每个用户每天最多轮次 |
| `DAILY_USER_TOKENS` | `200000` | 每个用户每天最多 token |
| `DAILY_USER_COST_YUAN` | `1.5` | 每个用户每天最多估算费用 |
| `DAILY_GLOBAL_TURNS` | `500` | 全站每天最多轮次 |
| `DAILY_GLOBAL_TOKENS` | `2000000` | 全站每天最多 token |
| `DAILY_GLOBAL_COST_YUAN` | `6.5` | 全站每天最多估算费用 |
| `QUOTA_WARN_PERCENT` | `80` | 前端提示阈值 |

行为：

- 每次 `/api/chat` 在创建会话、写消息之前检查额度；任一用户级/全站级上限达到，返回 **429**，带 `Retry-After`。
- 提示会说明是轮次、Token 还是费用超限，并说明次日 00:00 自动重置。
- `GET /api/usage/quota` 返回今日个人/全站用量；设置页「今日 AI 额度」显示进度条。
- 额度按上海时区自然日统计，数据来自 `usage_daily`。

按 10 人、每人每天 20 轮估算，成本约 3 元/天；全站 6.5 元/天对应月上限约 195 元。要更保守就调低 `DAILY_GLOBAL_COST_YUAN`。

#### 新手引导 / 重新生成 / 手机导航

- 首次登录弹出 3 步引导，关闭后按 `ai_agent_onboarded_<user_id>` 记住，不再打扰。
- 最后一条回答下方有「重新生成」：复用同一个问题、同一个会话，不重复插入用户消息。
- 900px 以下固定底部导航：学习=首页/聊天/错题/资料，生活=首页/聊天/日程/习惯；聊天输入框不会被遮挡。

---

## 目录结构

```
ai-agent/
├── app/
│   ├── main.py            # FastAPI 入口、/health
│   ├── config.py          # 读 .env，集中配置
│   ├── api/chat.py        # 对话接口 + SSE
│   ├── api/documents.py   # 课件上传/列表/删除
│   ├── api/questions.py   # 题目粘贴/上传/转写/确认
│   ├── api/quizzes.py     # L3 自测出题/判分
│   ├── api/sessions.py    # 学习记录：按科目筛选、回看
│   ├── api/auth.py        # 注册/登录/当前用户
│   ├── api/todos.py       # 待办 CRUD
│   ├── api/courses.py     # 按科目汇总
│   ├── api/study.py       # 学习首页聚合、课程工作台、考试目标
│   ├── api/focus.py       # 番茄钟专注记录与统计
│   ├── api/life.py        # 生活首页聚合：日程/待办/习惯/新闻/会话
│   ├── core/deps.py       # 当前用户（JWT Bearer）
│   ├── agent/
│   │   ├── llm.py         # DeepSeek 客户端
│   │   ├── vision.py      # Qwen-VL 图片转写
│   │   ├── loop.py        # 模型 ↔ 工具循环
│   │   └── prompts.py     # 系统提示词
│   ├── tools/
│   │   ├── base.py        # 工具协议
│   │   ├── time.py        # 当前时间
│   │   ├── calculator.py  # 安全计算器
│   │   ├── todo.py        # 待办 CRUD
│   │   ├── search_notes.py# 课程资料检索（个人 + 公共）
│   │   ├── web_search.py  # Tavily 联网检索
│   │   ├── memory.py      # 长期记忆
│   │   └── data.py        # 五个只读数据工具：日程/错题/习惯/新闻/用量
│   ├── rag/
│   │   ├── parser.py      # PDF/PPTX/DOCX/MD/TXT 解析；扫描 PDF 走 OCR
│   │   ├── tokenizer.py   # 中文二元组分词
│   │   ├── retriever.py   # BM25 检索
│   │   └── ingest.py      # 入库（documents + chunks）
│   └── db/
│       ├── base.py        # 引擎、Session、WAL
│       ├── models.py      # 所有表
│       └── init.py        # 建表 + demo 用户
├── web/                   # React + Vite 前端（V3 主入口）
│   ├── src/components/    # 侧栏、聊天、Markdown
│   ├── src/pages/         # 登录、学习/生活首页、课程工作台、知识库、题库等
│   └── src/lib/api.ts     # Bearer + SSE 封装
├── ui/                    # 旧 Streamlit 入口（兼容保留）
├── scripts/
│   ├── ingest_course.py   # 批量导入课件
│   └── check_w3_extras.py # 拍照/联网 Key 与真实调用自检
├── tests/
├── data/                  # SQLite、课件、chunks（自动生成，已 gitignore）
├── .env.example
└── pyproject.toml
```

## 数据表

| 表 | 用途 | 什么时候用 |
|---|---|---|
| `users` | 用户 | W1 起 |
| `chat_sessions` | 会话，绑定 `course` 科目 | W1 起 |
| `messages` | 消息 | W1 起 |
| `documents` | 课程资料 | W3 |
| `chunks` | 课件切分后的检索单元 | W3 |
| `questions` | 题目草稿/确认后的题干 | W3 |
| `quizzes` | 一套自测 | W3 |
| `quiz_questions` | 自测里的题、选项、答案 | W3 |
| `todos` | 待办 | W2 |
| `memories` | 长期记忆 | W4 |
| `usage_daily` | 每日用量 | W6 |
| `review_items` | 错题本、复习间隔 | W6 |
| `calendar_events` | 日程、课表、每周重复 | W6 |
| `user_settings` | 早晚简报时间/开关 | W6 |
| `habits` / `habit_logs` | 习惯与每日打卡 | W6 |
| `news_items` | 每日新闻缓存（按用户/日期/分类，保留 3 天） | W7 |
| `notifications` | 站内通知（未读/已读、去重键） | W8 |
| `study_profiles` | 考试日期、考试课程、每日专注目标 | W7 |
| `focus_sessions` | 每次番茄钟的任务、课程、计划/实际分钟、完成状态 | W7 |

所有业务表都有 `user_id`，查询时记得带上——这是第 5 周多用户隔离的基础。

---

## 本周验收（W3）

- [x] `pytest -q` 显示 `96 passed`（W8 费用保护后；W3 当时为 32）
- [ ] 启动服务后，`POST /api/documents` 能上传一份 PPTX/MD 并返回 chunk 数
- [ ] `GET /api/documents` 能看到刚上传的资料
- [ ] 带 `course` 提问后，会话绑定这门课；`GET /api/sessions?course=...` 能查到
- [ ] 同一会话换科目返回 409，提示新建会话
- [ ] `GET /api/sessions?q=...` 能按关键词搜到历史消息
- [ ] 问「0-1 背包的状态转移方程是什么？」，Agent 先调 `search_notes`，回答带 `[L]` 引用
- [ ] 问一个资料里没有的问题，回答明确说「资料里没有」，不编造
- [ ] 删除资料后，再问同样的问题检索不到
- [ ] 批量导入 ch01–ch03 后，`data/app.db` 的 `chunks` 表有数据
- [ ] 粘贴一段题 → draft；确认后 `POST /api/chat` 带 `question_id` 能讲解
- [ ] 未确认的题直接带 `question_id` 提问 → 409，接口层拦住
- [ ] 上传 PDF/PPTX/图片 → 返回可编辑题干；题目图不出现在 `chunks`
- [ ] 没配 `VISION_API_KEY` 时图片入口 → 503，文字/文档入口正常
- [ ] 生成一套 2 题自测 → 提交 → 返回分数和解析；`GET` 不泄露答案
- [ ] 本地资料没有时，Agent 调用 `web_search`，回答带 `[W1]` 引用
- [x] 10 张印刷体题目截图，10/10 转写可读；6 个问题 6/6 通过；本地 `[L]` 4/4（报告：`data/acceptance/w3_report.md`）
- [x] `python scripts/w3_acceptance.py` 能复跑整套验收
- [x] `python scripts/check_w3_extras.py --image ... --web ...` 两项都真实跑通
- [x] `.env` 没有被提交（`git status` 里看不到）

> 验收已通过；`w3_acceptance.py` 的 10 张是 PIL 生成的印刷体，真实手机照片用 `check_w3_extras.py --image` 单张验证。复跑整套：

```powershell
python scripts/w3_acceptance.py
```

## 本周验收（W4）

- [x] `python scripts/w4_acceptance.py`：10 道题都走完 hint → step → answer，三阶段 10/10，本地 `[L]` 8/8
- [x] 人工核对 10 道答案 10/10 通过（验收单 `docs/W4-10题验收单.md`；完整对话 `data/acceptance/w4/q01.md` … `q10.md`）
- [x] PushPlus 测试消息能收到
- [x] 连续 10 条待办到点提醒都能收到（10/10）
- [x] `pytest -q` 显示 `96 passed`（W8 费用保护后；W4 当时为 48）

W4 十题报告：`data/acceptance/w4_report.md`；每道题的完整 hint/step/answer 在 `data/acceptance/w4/`；人工核对用 `docs/W4-10题验收单.md`。

```powershell
# 10 道题（会真实调用模型，约 1–2 分钟）
python scripts/w4_acceptance.py

# PushPlus：先设置 token，再配置通道、发测试消息、创建 10 条到点待办
$env:PUSHPLUS_TOKEN = "你的 PushPlus token"
python scripts/w4_push_acceptance.py --count 10 --interval 10 --wait 240
```

> PushPlus token 在 https://www.pushplus.plus/ 微信扫码登录后复制。脚本不会打印 token；token 存在本地数据库 `push_channels` 表里，`.env` 和 `data/` 都被 git 忽略。

---

## 本周验收（W6）

- [x] `pytest -q` → **96 passed**（1 个 Starlette httpx warning）
- [x] `cd web; pnpm build` → 通过（1873 modules，JS 约 739 KB）
- [x] 错题本：自测答错自动入库；聊天回答下方可手动加入（含无选项回忆卡）；按 3/7/14/30 天复习，连续 3 次答对变「已掌握」
- [x] 日程：手动添加、每周重复、`.ics` 导入、删除；未来 30 天按日期分组
- [x] 课表图片：真实上传一张 5 门课的课表图，识别出课程/周几/时间/地点并导入为每周重复日程；重复导入会跳过
- [x] 早晚简报：开关/时间可配；新闻不再随简报推送；无 PushPlus 通道时只生成、不推送
- [x] 每日新闻：生活模式独立页，5 类 × 2 条，带出处链接，保留最近 3 天，过期自动清理
- [x] PushPlus 设置：设置页有 token 输入、保存、状态（已配置/未配置）、发送测试、删除入口
- [x] 引用预览：`[L1]`/`[W1]` 芯片、文件名/章节/页码/片段、原文件打开
- [x] 用量面板：按天记录轮次、input/output token、估算费用
- [x] 费曼模式：开启后先让用户复述，再逐句挑漏洞
- [x] 习惯打卡：添加、打卡/取消、连续天数、本周次数、删除
- [x] 真实链路：DeepSeek 跑通 `feynman=true` + `search_notes` 引用，SSE 有 `citations`，`messages.citations` 已落库
- [x] 通知中心：简报/待办/日程/习惯/错题/新闻落站内通知；顶栏铃铛与侧栏未读数；标记已读/全部已读；没配 PushPlus 也不漏
- [x] 学习闭环：错题到期提醒、章节掌握度、填考试日期生成每日复习计划
- [x] 生活闭环：日程冲突检测、习惯每日提醒时间、新闻已读/收藏
- [x] 无头 Edge 冒烟：通知页、错题本掌握度/计划、日程冲突、习惯提醒、新闻收藏均正常

已知限制见上文「已知限制」。

---

## 常见问题

**Q：`source .venv/bin/activate` 报「无法将 source 项识别为...」**
A：`source` 是 macOS / Linux 的写法，Windows PowerShell 用：

```powershell
.\.venv\Scripts\Activate.ps1
```

或者干脆不激活，直接用 `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt`。

**Q：`ERROR: Could not open requirements file: ... requirements-dev.txt`**
A：终端不在项目目录。`requirements-dev.txt` 在 `ai-agent` 目录下，先 `cd` 过去再执行：

```powershell
cd "C:\Users\梁明健\Desktop\deepseek harness 工作区\ai-agent开发工作区\ai-agent"
```

**Q：`pip install` 提示 `Defaulting to user installation because normal site-packages is not writeable`**
A：说明当前用的是**系统 Python**，不是 venv。先激活，或直接用：

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
```

**Q：`pip install -e ".[dev]"` 报 `Could not find a version that satisfies the requirement setuptools>=68`**
A：这是 pip 在「构建隔离环境」里没拉到 setuptools，常见于镜像或 Python 3.14 的组合。本项目**不需要** editable 安装，直接用：

```powershell
pip install -r requirements-dev.txt
```

如果确实想以可编辑模式安装，先 `pip install setuptools`，再：

```powershell
pip install -e ".[dev]" --no-build-isolation
```

**Q：启动报 `ModuleNotFoundError: No module named 'app'`**
A：确认终端在 `ai-agent` 目录下，且虚拟环境已激活、执行过 `pip install -r requirements-dev.txt`。

**Q：`/api/chat` 返回 503**
A：`.env` 里没填 `DEEPSEEK_API_KEY`，或填的还是 `sk-xxxxxxxx`。改完重启服务。

**Q：401 `Authentication Fails, Your api key ... is invalid`**
A：Key 本身无效，不是网络问题。常见原因：

1. 用了**阿里云百炼/Qwen** 的 Key，不是 DeepSeek 的；
2. Key 被删除/重置过，或复制时漏了字符；
3. Key 是从别的项目/旧账号复制的。

去 <https://platform.deepseek.com> 重新创建一个 Key，更新 `.env` 后**重启 uvicorn**。可以用下面的命令单独验证 Key：

```powershell
Invoke-RestMethod -Uri "https://api.deepseek.com/models" -Headers @{ Authorization = "Bearer sk-你的新Key" }
```

返回模型列表就说明 Key 有效；命令里的 Key 不要发到公开地方。

**Q：`/api/chat` 返回 422，或 curl 报 `URL rejected: Port number was not a decimal number`**
A：Windows PowerShell 5.1 把 JSON 拆成了多个参数。最稳的是 `Invoke-RestMethod`：

```powershell
$body = @{ message = "用一句话解释什么是递归"; mode = "study" } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/chat" -Method Post -ContentType "application/json; charset=utf-8" -Body $body
```

想流式输出，用 `curl.exe --%` 或 JSON 文件，见「试一次对话」。

**Q：curl 报 `Failed to connect to 127.0.0.1:8000`**
A：服务没在运行。如果 uvicorn 窗口里出现 `Shutting down`，说明你按了 Ctrl+C 或关了窗口。重新运行 `uvicorn app.main:app --reload`，保持这个窗口不关，再另开一个 PowerShell 窗口执行 curl。

**Q：端口被占用**
A：换端口：`uvicorn app.main:app --reload --port 8001`。

**Q：`pip install` 很慢或超时**
A：换国内镜像：

```powershell
pip install -r requirements-dev.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
```

如果清华镜像也报找不到包，换阿里云：

```powershell
pip install -r requirements-dev.txt -i https://mirrors.aliyun.com/pypi/simple/
```

**Q：某个依赖装不上、提示要编译**
A：优先用 Python 3.12 / 3.13。本项目在 3.14 上验证过，但个别依赖可能还没发布 3.14 的预编译包。

**Q：数据库锁住（`database is locked`）**
A：确认没有同时开多个写入进程；本项目已开启 WAL。实在不行删掉 `data/app.db` 重启（会丢本地数据）。

**Q：PowerShell 里中文显示乱码**
A：先执行 `chcp 65001`，或用 Windows Terminal。

---

## 附录：安装 Git（Windows）

> 判断有没有装：在 PowerShell 里输入 `git --version`。提示「无法将 git 项识别为 cmdlet」就是没装。
> 装完必须**关掉终端重新打开**，PATH 才会生效。

### 方式一：安装包（推荐）

1. 打开清华镜像（国内下载快）：
   <https://mirrors.tuna.tsinghua.edu.cn/github-release/git-for-windows/git/LatestRelease/>
2. 下载 `Git-2.56.0.4-64-bit.exe`（以页面上的最新版为准，认准 `64-bit.exe`）。
   官网地址：<https://git-scm.com/download/win>
3. 双击安装包，UAC 弹窗点「是」。
4. 一路 Next，基本保持默认。只有两处确认一下：
   - PATH 选项选 **Git from the command line and also from 3rd-party software**
   - 换行符选 **Checkout Windows-style, commit Unix-style**
5. 装完重开 PowerShell，执行：

```powershell
git --version
```

看到 `git version 2.56.0.4` 这类输出就成功了。

### 方式二：便携版（没有管理员权限时）

- 在同一镜像页下载 `MinGit-2.56.0.4-64-bit.zip`，解压到 `C:\Tools\MinGit`
- 把 `C:\Tools\MinGit\cmd` 加入用户环境变量 `Path`
- 重开终端，`git --version` 能输出版本即可
- 说明：MinGit 只有命令行，没有 Git Bash；`init` / `commit` / `push` 完全够用

### 装完后的初始化配置

把名字和邮箱换成你自己的（邮箱建议和 GitHub 一致）：

```powershell
git config --global user.name "梁明健"
git config --global user.email "你的邮箱@example.com"
git config --global init.defaultBranch main
git config --global core.quotepath false
git config --global --list
```

- `init.defaultBranch main`：以后新建仓库默认分支叫 `main`
- `core.quotepath false`：中文文件名不显示成 `\346\226...`

### 提交记录

仓库从 W1 到 W6 的主要提交是：

```text
0cfbcf3 feat: 聊天回答可手动加入错题本，支持回忆卡自评
016858a W6: 错题本、日程简报、引用用量、费曼与习惯打卡
80ad582 feat: 生活模式侧栏今日待办卡
661b04b feat(ui): 侧边栏折叠、学习生活历史隔离与删除
4f50aca docs: 补 V3 提交记录
3a41b09 fix(ui): 桌面端隐藏侧栏关闭按钮
5bf806e V3: React 前端与扫描版 PDF OCR
dbf286b fix(ui): 录题确认后用 pending_nav 跳转
4613ffd W5: 多用户 JWT 鉴权、邀请码与 Streamlit 前端
e7e569f W4: 完成十题与 PushPlus 验收，补验收脚本
6db1956 W4: 生活模式、长期记忆、待办提醒与 PushPlus
4b28486 W4: 解题老师三阶段提示 + W3 复盘
321ecec W3: 完成拍照与问题验收，修复视觉模型名
851dfb3 W2/W3: 工具循环、本地 RAG、题目与联网检索
42cad00 W1: FastAPI 骨架与流式对话
```

查看历史：

```powershell
cd "C:\Users\梁明健\Desktop\deepseek harness 工作区\ai-agent开发工作区\ai-agent"
git --no-pager log --oneline
git status
```

以后每完成一周，再 `git add` + `git commit` 一次即可，不用再 `git init`。`git status` 里应该**看不到 `.env`**（本项目已在 `.gitignore` 里排除）。

### 小技巧：`git log` 卡住不动

如果执行 `git log` 后光标停在 `:`（或左下角显示 `:`），不是卡死，是进了分页器：

- 按 `q` 退出
- 或者以后用 `git --no-pager log --oneline`
- 想让它只有一屏时自动退出：`git config --global core.pager "less -F"`

---

## 接下来

W3 的代码、测试、文档和验收都已完成：`w3_acceptance.py` 的 10 张截图 **10/10 可读**、6 个问题 **6/6 通过**、本地 `[L]` **4/4**，报告在 `data/acceptance/w3_report.md`。真实手机拍照可再用 `check_w3_extras.py --image` 验证单张。

W4 主线：

1. 解题老师：先提示、再分步、最后答案。
2. 生活模式：人格、长期记忆、待办日期。
3. 手机推送：PushPlus 到点提醒。

具体验收标准见工作区上一级的 `AI-Agent开发大纲.md` 第 3、4 周。
