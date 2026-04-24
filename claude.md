# Roo Code - Claude.md

## 项目概述

Roo Code 是一个 AI 驱动的开发助手，作为 VS Code 扩展运行，提供智能代码生成、重构、调试和问答功能。项目采用 Monorepo 架构，使用 pnpm workspaces 和 Turbo 进行构建管理。

- **仓库**: https://github.com/RooCodeInc/Roo-Code
- **文档**: https://docs.roocode.com
- **许可证**: Apache 2.0

## 技术栈

| 类别         | 技术                 |
| ------------ | -------------------- |
| **语言**     | TypeScript 5.8.3     |
| **运行时**   | Node.js 20.19.2      |
| **包管理**   | pnpm 10.8.1          |
| **构建**     | Turbo, esbuild, tsup |
| **前端**     | React 18             |
| **UI 组件**  | Radix UI             |
| **状态管理** | Zustand              |
| **测试**     | Vitest               |
| **容器**     | Docker               |
| **数据库**   | PostgreSQL (Evals)   |
| **缓存**     | Redis (Evals)        |

## 项目结构

```
Roo-Code/
├── apps/                          # 应用程序
│   ├── cli/                       # 命令行工具
│   ├── vscode-e2e/               # 端到端测试
│   ├── vscode-nightly/           # 每日构建
│   ├── web-evals/                # Web 评估平台
│   └── web-roo-code/             # Roo Code 网站
├── packages/                      # 共享包
│   ├── build/                    # 构建工具
│   ├── cloud/                    # 云服务集成
│   ├── config-eslint/            # ESLint 配置
│   ├── config-typescript/        # TypeScript 配置
│   ├── core/                     # 核心逻辑 (平台无关)
│   ├── evals/                    # 评估系统
│   ├── ipc/                      # 进程间通信
│   ├── telemetry/                # 遥测服务
│   ├── types/                    # 类型定义
│   └── vscode-shim/              # VS Code API 兼容层
├── src/                          # VS Code 扩展主代码 (平台相关)
│   ├── activate/                 # 扩展激活逻辑
│   ├── api/                      # AI 提供商 API
│   ├── core/                     # 核心功能
│   ├── services/                 # 服务层
│   ├── shared/                   # 共享代码
│   └── utils/                    # 工具函数
├── webview-ui/                   # Webview UI 代码
└── locales/                      # 国际化文件
```

## 常用命令

```bash
# 安装依赖
pnpm install

# 开发模式 (F5 调试)
# 在 VS Code 中按 F5 启动调试

# 构建
pnpm build

# 运行测试
pnpm test

# 代码检查
pnpm lint

# 类型检查
pnpm check-types

# 格式化代码
pnpm format

# 构建 VSIX 包
pnpm vsix

# 安装 VSIX 到 VS Code
pnpm install:vsix

# 清理构建产物
pnpm clean
```

## 架构概述

### 核心设计原则

Roo Code 采用**分层 + 模块化**架构，关键设计原则：

1. **平台无关层** (packages/\*)：可在不同平台复用
2. **平台相关层** (src/\*)：依赖 VS Code API
3. **依赖单向**：外层可依赖内层，内层不依赖外层

### 整体架构

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           Roo Code 系统架构                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        应用层 (Apps)                                 │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │   │
│  │  │  VS Code    │  │    CLI      │  │  Web Evals  │  │ Web Roo Code│ │   │
│  │  │ Extension   │  │  (Terminal) │  │   (Next.js) │  │   (Next.js) │ │   │
│  │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘ │   │
│  └─────────┼────────────────┼────────────────┼────────────────┼────────┘   │
│            │                │                │                │            │
│            └────────────────┴────────────────┴────────────────┘            │
│                                     │                                      │
│                                     ▼                                      │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      核心包 (Packages)                               │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐       │   │
│  │  │  Core   │ │  Types  │ │   IPC   │ │  Cloud  │ │  Evals  │       │   │
│  │  │(核心逻辑)│ │(类型定义)│ │(进程通信)│ │(云服务)  │ │(评估系统)│       │   │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘       │   │
│  │       └───────────┴───────────┴───────────┴───────────┘              │   │
│  │                              │                                        │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐                     │   │
│  │  │ Telemetry│ │  Build  │ │ Config  │ │ VSCode  │                     │   │
│  │  │(遥测)   │ │(构建)   │ │(配置)   │ │  Shim   │                     │   │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────┘                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                     │                                      │
│                                     ▼                                      │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      前端界面 (Webview UI)                           │   │
│  │              React + TypeScript 构建的 VS Code Webview               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 依赖关系

```
apps/cli ──────────────────────────────┐
    │                                   │
    │ 依赖                                │ 依赖
    ▼                                   ▼
packages/core ─────────────────────► packages/types
    │                              (无内部依赖)
    │ 依赖
    ▼
packages/cloud, @roo-code/telemetry

src/core (VS Code 扩展)
    │
    ├── 依赖 packages/core, packages/types, packages/cloud
    └── 依赖 @roo-code/vscode-shim
```

## 核心包详解

### @roo-code/core (平台无关)

核心业务逻辑模块，包含以下子模块：

```
packages/core/src/
├── custom-tools/          # 自定义工具系统
│   ├── custom-tool-registry.ts   # 动态 TypeScript 工具加载
│   ├── esbuild-runner.ts        # esbuild 打包运行器
│   ├── serialize.ts             # 工具序列化
│   └── format-native.ts         # Native 格式转换
├── debug-log/             # 调试日志
├── message-utils/         # 消息处理
│   ├── consolidateApiRequests.ts
│   ├── consolidateCommands.ts
│   └── consolidateTokenUsage.ts
├── task-history/          # 任务历史
└── worktree/              # Git Worktree 服务
    ├── worktree-service.ts     # 核心服务类
    ├── worktree-include.ts      # 文件包含判断
    └── types.ts
```

**设计模式**：

- **CustomToolRegistry**: 插件化架构，esbuild 动态编译
- **WorktreeService**: 平台无关服务，纯异步 API

### @roo-code/types

全面的类型定义系统，包含 30+ 个类型模块：

```
packages/types/src/
├── api.ts, cli.ts, cloud.ts, mcp.ts, message.ts
├── mode.ts, model.ts, task.ts, tool.ts, worktree.ts
└── providers/         # 20+ AI 提供商类型
```

**设计特点**：

- Zod schema 集成：运行时类型验证
- Provider 模式：统一 AI 提供商接口

### @roo-code/ipc

进程间通信模块，用于 Evals 系统的分布式执行：

```
├── ipc-client.ts   # 客户端（Evals Runner）
└── ipc-server.ts   # 服务端（Evals Controller）
```

**通信机制**：

- 传输层：Unix Socket / Windows Named Pipe
- 协议：JSON + Zod Schema 验证
- 消息类型：Connect, Ack, TaskEvent, TaskCommand

## 核心模块

### 1. VS Code 扩展 (src/)

扩展的核心代码，负责与 VS Code 集成。

#### 1.1 激活层 (activate/)

- **index.ts**: 扩展入口点
- **registerCommands.ts**: 注册命令
- **registerCodeActions.ts**: 注册代码操作
- **CodeActionProvider.ts**: 代码操作提供器

#### 1.2 API 层 (api/)

AI 提供商的统一接口：

```
api/
├── providers/                    # AI 提供商实现
│   ├── anthropic.ts             # Anthropic Claude
│   ├── openai.ts                # OpenAI
│   ├── gemini.ts                # Google Gemini
│   ├── bedrock.ts               # AWS Bedrock
│   ├── openrouter.ts            # OpenRouter
│   ├── vertex.ts                # Google Vertex AI
│   ├── deepseek.ts              # DeepSeek
│   └── ...                      # 其他提供商
├── transform/                    # 数据转换
│   ├── anthropic-filter.ts
│   ├── gemini-format.ts
│   ├── openai-format.ts
│   └── ...
└── index.ts
```

支持的 AI 提供商：

- Anthropic (Claude)
- OpenAI (GPT-4, Codex, GPT-5.4, GPT-5.3)
- Google (Gemini, Vertex AI)
- AWS (Bedrock)
- OpenRouter
- DeepSeek
- Mistral
- Moonshot
- 以及更多...

#### 1.3 核心层 (core/)

```
core/
├── task/                    # 核心任务系统
│   ├── Task.ts             # Task 类 (~4000 行，核心 Agent)
│   ├── build-tools.ts      # 工具工厂
│   └── ...
├── tools/                   # 内置工具实现 (20+)
│   ├── ReadFileTool.ts
│   ├── WriteToFileTool.ts
│   ├── ExecuteCommandTool.ts
│   └── ...
├── webview/                 # Webview 通信
│   ├── ClineProvider.ts     # VS Code 提供者
│   └── webviewMessageHandler.ts
├── prompts/                 # 提示词系统
│   ├── system.ts           # 系统提示词
│   ├── sections/          # 提示词片段
│   └── tools/             # 工具提示词
├── config/                  # 配置管理
│   ├── ContextProxy.ts    # 状态代理
│   └── CustomModesManager.ts
├── context-management/      # 上下文管理
├── assistant-message/      # AI 消息处理
├── auto-approval/          # 自动批准
├── checkpoints/            # 检查点/快照
├── condense/              # 上下文压缩
├── ignore/                # 文件忽略
├── protect/              # 保护机制
└── task-persistence/      # 任务持久化
```

**Task 类关键特性**：

- EventEmitter 模式：事件驱动通信
- 异步初始化：模式、API 配置异步加载
- 嵌套任务：支持子任务创建
- 检查点：任务快照与恢复
- 自动批准：智能安全策略

### 2. 共享包 (packages/)

#### 2.1 @roo-code/core

核心共享逻辑：

- 自定义工具注册表
- 消息工具函数
- 任务历史管理
- Worktree 服务

#### 2.2 @roo-code/types

类型定义包：

- API 类型
- CLI 类型
- 云服务类型
- 消息类型
- 模式类型
- 模型类型
- 工具类型

#### 2.3 @roo-code/ipc

进程间通信：

- IPC 客户端
- IPC 服务端
- Unix Socket 通信

#### 2.4 @roo-code/cloud

云服务集成：

- 认证服务
- 设置同步
- 分享功能
- 遥测客户端

#### 2.5 @roo-code/evals

评估系统：

- 分布式评估平台
- Docker 容器化执行
- 多语言支持 (Go, Java, JS, Python, Rust)
- 自动化测试验证

### 3. CLI 应用 (apps/cli/)

命令行版本的 Roo Code：

```
cli/src/
├── agent/                   # Agent 状态机
│   ├── agent-state.ts       # 状态管理
│   ├── extension-host.ts    # 扩展主机
│   ├── extension-client.ts  # IPC 客户端
│   ├── message-processor.ts  # 消息处理
│   └── output-manager.ts     # 输出管理
├── commands/                # CLI 命令
│   ├── cli/run.ts           # 运行命令
│   ├── cli/list.ts          # 列出任务
│   ├── cli/cancellation.ts   # 取消任务
│   └── auth/                # 认证命令
├── lib/                     # 库函数
│   ├── sdk/                 # SDK 客户端 (tRPC)
│   ├── storage/            # 存储 (credentials, settings, history)
│   └── utils/              # 工具函数
└── ui/                      # TUI 界面 (Ink/React)
    ├── components/         # React 组件
    ├── hooks/              # 自定义 Hooks
    └── stores/             # Zustand 状态
```

**架构特点**：

- 跨平台兼容：通过 `@roo-code/vscode-shim`
- TUI 界面：Ink (React for CLI)
- 状态管理：Zustand
- 流式输出：支持流式消息

### 4. Webview UI (webview-ui/)

React + TypeScript 构建的用户界面：

```
webview-ui/
├── src/
│   ├── components/            # UI 组件
│   ├── contexts/              # React Context
│   ├── hooks/                 # 自定义 Hooks
│   ├── services/              # 服务层
│   ├── stores/                # 状态管理
│   └── utils/                 # 工具函数
```

## 数据流

```
┌─────────────────────────────────────────────────────────────────┐
│                         数据流图                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐                │
│  │   User   │────▶│ Webview  │────▶│ Extension│                │
│  │  Input   │     │   UI     │     │  Host    │                │
│  └──────────┘     └──────────┘     └────┬─────┘                │
│                                         │                       │
│                                         ▼                       │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐                │
│  │  Task.ts │◀───▶│  Tools   │◀───▶│   API    │                │
│  │(Agent核心)│     │(20+ Tools│     │(AI提供商)│                │
│  └────┬─────┘     └──────────┘     └──────────┘                │
│       │                                                         │
│       ▼                                                         │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐                │
│  │  State   │────▶│ Context  │────▶│ Persistence│               │
│  │  Store   │     │ Tracking │     │ (Storage) │                │
│  └──────────┘     └──────────┘     └──────────┘                │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 关键设计模式

| 模式           | 应用位置                  | 说明           |
| -------------- | ------------------------- | -------------- |
| **Observer**   | Task extends EventEmitter | 事件驱动通信   |
| **Registry**   | CustomToolRegistry        | 动态工具注册   |
| **Factory**    | build-tools.ts            | 工具工厂方法   |
| **Proxy**      | ContextProxy              | 状态代理模式   |
| **Repository** | TaskHistoryStore          | 数据持久化抽象 |
| **Strategy**   | DiffStrategy              | 差异化算法     |
| **Adapter**    | API Providers             | 多提供商适配   |
| **Singleton**  | worktreeService           | 全局单例       |

## 核心概念

### 1. 模式 (Modes)

Roo Code 支持多种工作模式：

| 模式          | 用途                         |
| ------------- | ---------------------------- |
| **Code**      | 日常编码、编辑、文件操作     |
| **Architect** | 系统规划、规格说明、迁移设计 |
| **Ask**       | 快速问答、解释、文档         |
| **Debug**     | 问题追踪、日志添加、根因分析 |
| **Custom**    | 自定义模式                   |

### 2. 工具系统 (Tools)

AI Agent 可使用的工具：

```typescript
// 文件操作
read_file // 读取文件
write_to_file // 写入文件
edit_file // 编辑文件
apply_diff // 应用差异
search_files // 搜索文件
list_files // 列出文件

// 命令执行
execute_command // 执行终端命令
read_command_output // 读取命令输出

// 代码搜索
codebase_search // 代码库搜索

// 任务管理
new_task // 创建新任务
attempt_completion // 完成任务
ask_followup_question // 询问问题

// 其他
use_mcp_tool // 使用 MCP 工具
switch_mode // 切换模式
update_todo_list // 更新待办列表
```

### 3. 消息系统

```typescript
interface ClineMessage {
	ts: number // 时间戳
	type: "ask" | "say" // 消息类型
	ask?: ClineAsk // 询问类型
	say?: ClineSay // 通知类型
	text?: string // 内容
	partial?: boolean // 是否流式传输中
}
```

### 4. 状态管理

- **ContextProxy**: VS Code 状态代理
- **StateStore**: CLI 状态存储
- **cachedState**: 本地编辑缓冲区（SettingsView 模式）

## 开发指南

### 本地开发设置

1. **Clone** the repo:

```sh
git clone https://github.com/RooCodeInc/Roo-Code.git
```

2. **Install dependencies**:

```sh
pnpm install
```

3. **Run the extension**:

Press `F5` (or go to **Run** → **Start Debugging**) in VSCode.

### 扩展点

#### 1. 添加新的 AI 提供商

在 `src/api/providers/` 创建新的提供商类，继承 `BaseProvider`。

#### 2. 添加新的工具

在 `src/core/tools/` 创建工具类，继承 `BaseTool`。

#### 3. 添加新的模式

通过 `CustomModesManager` 创建自定义模式配置。

#### 4. 添加自定义技能

在 `.roo/skills/` 目录创建 `SKILL.md` 文件。

## 关键代码位置

| 功能             | 文件路径                                                 |
| ---------------- | -------------------------------------------------------- |
| 扩展入口         | `src/activate/index.ts`                                  |
| 任务核心类       | `src/core/task/Task.ts`                                  |
| Webview 消息处理 | `src/core/webview/webviewMessageHandler.ts`              |
| AI 提供商基类    | `src/api/providers/base-provider.ts`                     |
| 上下文代理       | `src/core/config/ContextProxy.ts`                        |
| 自动批准处理     | `src/core/auto-approval/AutoApprovalHandler.ts`          |
| 工具执行         | `src/core/tools/`                                        |
| 提示词管理       | `src/core/prompts/`                                      |
| 类型定义         | `packages/types/src/`                                    |
| 自定义工具注册   | `packages/core/src/custom-tools/custom-tool-registry.ts` |
| Worktree 服务    | `packages/core/src/worktree/worktree-service.ts`         |
| IPC 通信         | `packages/ipc/src/`                                      |

## 重要开发规则

### Settings View Pattern

When working on `SettingsView`, inputs must bind to the local `cachedState`, NOT the live `useExtensionState()`. The `cachedState` acts as a buffer for user edits, isolating them from the `ContextProxy` source-of-truth until the user explicitly clicks "Save". Wiring inputs directly to the live state causes race conditions.

### 架构原则

1. **平台无关优先**：将业务逻辑放在 `packages/core` 而非 `src/core`
2. **依赖单向**：内层包不依赖外层包
3. **类型驱动**：先定义类型，再实现逻辑

## 文档

- [ARCHITECTURE.md](doc/ARCHITECTURE.md) - 系统架构详细说明
- [task_context_handling.md](doc/cli/task_context_handling.md) - Task 上下文处理逻辑
- [task_run_logic.md](doc/cli/task_run_logic.md) - Task 执行逻辑
- [CLI_EXECUTION_FLOW.md](doc/cli/CLI_EXECUTION_FLOW.md) - CLI 执行流程

## 资源

- **[Documentation](https://docs.roocode.com):** 官方安装、配置和使用指南
- **[YouTube Channel](https://youtube.com/@roocodeyt?feature=shared):** 教程视频
- **[Discord Server](https://discord.gg/roocode):** 社区实时帮助
- **[Reddit Community](https://www.reddit.com/r/RooCode):** 经验分享
- **[GitHub Issues](https://github.com/RooCodeInc/Roo-Code/issues):** Bug 报告
- **[Feature Requests](https://github.com/RooCodeInc/Roo-Code/discussions/categories/feature-requests):** 功能建议

## 贡献

我们欢迎社区贡献！请阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 开始贡献。

## 许可证

[Apache 2.0 © 2025 Roo Code, Inc.](./LICENSE)
