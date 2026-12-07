# 智能实验室预约系统（Lab Agent）

一个前后端分离的实验室预约平台：学生可以浏览实验室与设备、提交预约、查看审核结果；管理员负责实验室/设备/用户管理与预约审核。系统还集成了基于 **RAG + LangGraph Agent** 的 AI 助手，能够检索实验室知识库、查询真实数据，并在用户确认后自动创建预约。

## 运行截图

### AI 智能助手（含知识库检索过程与流式回答）

![AI 智能助手运行截图](docs/screenshots/ai-chat-demo.png)

### 实验室列表

![实验室列表运行截图](docs/screenshots/lab-list.png)

## 技术栈

| 层次 | 技术 | 用途 |
| --- | --- | --- |
| 前端 | Vue 3、Vite 8、Vue Router 5 | 单页应用、路由与页面组织 |
| 前端 | Element Plus | 后台管理界面组件 |
| 前端 | Axios、marked、DOMPurify | 接口请求、Markdown 渲染与 XSS 过滤 |
| 后端 | Python 3.11+、FastAPI、Uvicorn | REST API 与 SSE 流式响应 |
| 后端 | SQLAlchemy 2、PyMySQL、MySQL | ORM 与数据持久化 |
| 后端 | Pydantic Settings、PyJWT、bcrypt | 配置管理、JWT 鉴权、密码哈希 |
| AI | LangChain、LangGraph | Agent 工作流与工具调用 |
| AI | OpenAI 兼容接口（示例为 DeepSeek 代理） | 大模型推理 |
| AI | ChromaDB、sentence-transformers（BAAI/bge-small-zh-v1.5） | 知识库向量化与语义检索（RAG） |
| 工程化 | uv、pytest、ruff | 依赖管理、测试与代码检查 |

## 主要功能

- **账号体系**：注册、登录、JWT 鉴权、角色区分（学生 / 管理员）、个人信息与密码修改。
- **实验室与设备管理**：管理员维护实验室、设备信息及图片；学生查看开放实验室与设备。
- **预约管理**：选择实验室或设备、日期与时间段，系统自动校验开放时间、状态与时段冲突；预约提交后进入待审核状态。
- **审核与过期处理**：管理员通过/拒绝预约；学生只能取消待审核预约；后台定时任务每 60 秒将过期的待审核预约自动置为已取消。
- **AI 智能助手**：
  - 使用 `search_lab_docs` 从知识库检索预约规则、开放时间、安全规范；
  - 使用 `list_open_labs`、`list_lab_equipments` 查询数据库中的真实实验室与设备；
  - 使用 `get_today` 处理“今天 / 明天”等相对日期；
  - 创建预约前向用户复述实验室、日期和时段，**得到明确确认后**才调用 `create_lab_reservation` 落库；
  - 通过 SSE 将“正在检索 / 工具调用过程 / 回答文本”实时推送到前端。

## 项目流程

### 业务主流程

```mermaid
flowchart TD
    A[注册 / 登录] --> B{用户角色}
    B -->|学生| C[浏览实验室与设备]
    B -->|管理员| D[管理实验室 / 设备 / 用户]
    C --> E[提交预约]
    E --> F[校验时间 / 状态 / 时段冲突]
    F -->|校验失败| C
    F -->|校验通过| G[待审核 status=0]
    D --> H[审核预约]
    G --> H
    H -->|通过| I[已通过 status=1]
    H -->|拒绝| J[已拒绝 status=2]
    G -->|本人取消 / 定时过期| K[已取消 status=3]
```

### AI 助手对话流程

```mermaid
flowchart LR
    A[用户输入问题] --> B[POST /api/ai/chat/stream]
    B --> C[LangGraph Agent]
    C --> D{需要工具?}
    D -->|是| E[检索知识库 / 查询数据库 / 获取日期]
    E --> C
    D -->|否| F[SSE 流式输出回答]
    C -->|预约意图| G[复述预约信息并等待确认]
    G -->|用户确认| H[create_lab_reservation 写入数据库]
    H --> F
```

后端启动时会自动创建数据表，并预热向量库模型（首次加载约十几秒）；同时启动预约过期扫描的异步任务。

## 目录结构

```text
lab-agent/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI 路由（认证、用户、实验室、设备、预约、文件、AI）
│   │   ├── common/         # 统一响应与异常处理
│   │   ├── dependencies/   # 鉴权依赖
│   │   ├── models/         # SQLAlchemy 数据模型
│   │   ├── schemas/        # Pydantic 请求/响应模型
│   │   ├── services/       # 业务逻辑（agent_service、kb_service 等）
│   │   └── utils/          # JWT、密码工具
│   └── data/kb/            # RAG 知识库 Markdown 文件
├── frontend/
│   └── src/
│       ├── api/            # 前端接口封装
│       ├── layouts/        # 后台整体布局
│       ├── views/          # 页面
│       ├── components/     # 公共组件
│       ├── router/         # 路由与登录守卫
│       └── utils/          # token、请求拦截、用户信息
├── docs/screenshots/       # README 中的运行截图
├── .env.example            # 后端环境变量示例
└── frontend/.env.example   # 前端环境变量示例
```

## 本地运行

### 环境要求

- Python ≥ 3.11（推荐 3.13，见 `.python-version`）
- Node.js `^22.18.0` 或 `>=24.12.0`
- MySQL 8+
- [uv](https://docs.astral.sh/uv/)（推荐，也可使用 pip）

### 1. 创建数据库

```sql
CREATE DATABASE lab_agent DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

数据表会在后端启动时由 SQLAlchemy 自动创建，无需手动执行迁移脚本。

### 2. 配置环境变量

将示例文件复制为真实配置文件，并按自己的环境填写：

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env.development
```

Windows 用户可直接复制文件并重命名。主要配置项：

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | MySQL 连接地址，如 `mysql+pymysql://root:密码@127.0.0.1:3306/lab_agent` |
| `JWT_SECRET_KEY` | JWT 签名密钥，请换成随机长字符串 |
| `JWT_ALGORITHM` / `JWT_EXPIRE_HOURS` | JWT 算法与有效期（默认 HS256 / 24 小时） |
| `LLM_API_KEY` | 大模型 API Key |
| `LLM_BASE_URL` | OpenAI 兼容接口地址 |
| `LLM_MODEL` | 模型名称，示例使用 `deepseek-v4.1-flash` |
| `VITE_API_BASE_URL` | 前端接口前缀；留空时走 Vite 的 `/api` 代理 |

> **安全提示**：`.env` 中含数据库密码和 API Key，已加入 `.gitignore`，切勿提交到仓库。

### 3. 启动后端

```bash
uv sync
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

或使用 pip：

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cd backend
uvicorn app.main:app --reload --port 8000
```

启动后：

- 接口文档：<http://127.0.0.1:8000/docs>
- 健康检查：<http://127.0.0.1:8000/>

首次启动会下载 `BAAI/bge-small-zh-v1.5` 嵌入模型，请耐心等待。

### 4. 启动前端

```bash
cd frontend
npm install
npm run dev
```

打开 <http://localhost:5173>。Vite 开发服务器会将 `/api` 和 `/uploads` 代理到 `http://127.0.0.1:8000`，因此本地开发时 `VITE_API_BASE_URL` 留空即可。

### 5. 角色说明

- 通过注册页面创建的用户默认为 `student`。
- 管理员账号可以注册后在数据库中将其 `users.role` 改为 `admin`，或由现有管理员在「用户管理」中创建。

## 更新 AI 知识库

规则文档位于 `backend/data/kb/*.md`（预约规则、开放时间、设备使用、安全规范）。修改 Markdown 后，删除 `backend/data/chroma/` 目录，重启后端即可重新向量化入库。

## 许可证

本项目使用 [MIT License](LICENSE)。如需更换开源协议，直接修改 `LICENSE` 文件即可。
