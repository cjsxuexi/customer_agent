# Roo Code 系统架构概述

## 项目简介

Roo Code 是一个 AI 驱动的开发助手，作为 VS Code 扩展运行，提供智能代码生成、重构、调试和问答功能。项目采用 Monorepo 架构，使用 pnpm workspaces 和 Turbo 进行构建管理。

## 整体架构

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

## 目录结构

```
Roo-Code/
├── apps/                          # 应用程序
│   ├── cli/                       # 命令行工具
│   ├── vscode-e2e/               # 端到端测试模块，使用 Mocha 和 VS Code 测试框架验证扩展功能的完整性和稳定性。
│   ├── vscode-nightly/           # 每日构建模块，通过 esbuild 打包生成夜间版本，用于持续集成和预发布测试验证。
│   ├── web-evals/                # Web 评估平台
│   └── web-roo-code/             # Roo Code 网站
├── packages/                      # 共享包
│   ├── build/                    # 构建工具
│   ├── cloud/                    # 云服务集成
│   ├── config-eslint/            # ESLint 配置
│   ├── config-typescript/        # TypeScript 配置
│   ├── core/                     # 核心逻辑
│   ├── evals/                    # 评估系统
│   ├── ipc/                      # 进程间通信
│   ├── telemetry/                # 遥测服务
│   ├── types/                    # 类型定义
│   └── vscode-shim/              # VS Code API 兼容层
├── src/                          # VS Code 扩展主代码
│   ├── activate/                 # 扩展激活逻辑
│   ├── api/                      # AI 提供商 API
│   ├── core/                     # 核心功能
│   ├── services/                 # 服务层
│   ├── shared/                   # 共享代码
│   └── utils/                    # 工具函数
├── webview-ui/                   # Webview UI 代码
└── locales/                      # 国际化文件
```

## 核心模块详解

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
- OpenAI (GPT-4, Codex)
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
├── assistant-message/           # AI 消息处理
├── auto-approval/              # 自动批准逻辑
├── checkpoints/                # 代码检查点
├── condense/                   # 上下文压缩
├── config/                     # 配置管理
│   ├── ContextProxy.ts        # 状态代理
│   ├── CustomModesManager.ts  # 自定义模式管理
│   └── ProviderSettingsManager.ts
├── context-management/         # 上下文管理
├── context-tracking/           # 上下文追踪
├── diff/                       # 代码差异处理
├── environment/                # 环境信息
├── ignore/                     # 文件忽略规则
├── mentions/                   # 提及处理
├── message-manager/            # 消息管理
├── message-queue/              # 消息队列
├── prompts/                    # 提示词管理
│   ├── sections/              # 提示词片段
│   └── tools/                 # 工具提示词
├── protect/                    # 保护机制
├── task/                       # 任务管理
│   └── Task.ts                # 核心任务类
├── task-persistence/           # 任务持久化
├── tools/                      # 工具实现
└── webview/                    # Webview 通信
```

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
cli/
├── src/
│   ├── agent/                 # Agent 状态管理
│   ├── commands/              # CLI 命令
│   ├── lib/                   # 库函数
│   │   ├── auth/             # 认证
│   │   ├── sdk/              # SDK 客户端
│   │   ├── storage/          # 存储
│   │   └── utils/            # 工具
│   ├── types/                 # 类型定义
│   └── ui/                    # TUI 界面
```

CLI 使用 `@roo-code/vscode-shim` 提供 VS Code API 兼容层，使扩展代码能在 Node.js 环境中运行。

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

## 数据流架构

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
│  │(Agent核心)│     │(工具执行) │     │(AI提供商)│                │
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

## 核心概念

### 1. 模式 (Modes)

Roo Code 支持多种工作模式：

| 模式 | 用途 |
|------|------|
| **Code** | 日常编码、编辑、文件操作 |
| **Architect** | 系统规划、规格说明、迁移设计 |
| **Ask** | 快速问答、解释、文档 |
| **Debug** | 问题追踪、日志添加、根因分析 |
| **Custom** | 自定义模式 |

### 2. 工具系统 (Tools)

AI Agent 可使用的工具：

```typescript
// 文件操作
read_file          // 读取文件
write_to_file      // 写入文件
edit_file          // 编辑文件
apply_diff         // 应用差异
search_files       // 搜索文件
list_files         // 列出文件

// 命令执行
execute_command    // 执行终端命令
read_command_output // 读取命令输出

// 代码搜索
codebase_search    // 代码库搜索

// 任务管理
new_task           // 创建新任务
attempt_completion // 完成任务
ask_followup_question // 询问问题

// 其他
use_mcp_tool       // 使用 MCP 工具
switch_mode        // 切换模式
update_todo_list   // 更新待办列表
```

### 3. 消息系统

```typescript
interface ClineMessage {
  ts: number           // 时间戳
  type: "ask" | "say" // 消息类型
  ask?: ClineAsk      // 询问类型
  say?: ClineSay      // 通知类型
  text?: string       // 内容
  partial?: boolean   // 是否流式传输中
}
```

### 4. 状态管理

- **ContextProxy**: VS Code 状态代理
- **StateStore**: CLI 状态存储
- **cachedState**: 本地编辑缓冲区（SettingsView 模式）

## 评估系统架构

```
┌─────────────────────────────────────────────────────────────────┐
│                      Evals 系统架构                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐         ┌─────────────┐         ┌─────────────┐│
│  │   Web App   │◀───────▶│   Redis     │◀───────▶│  PostgreSQL ││
│  │  (Next.js)  │         │  (Pub/Sub)  │         │   (Data)    ││
│  └──────┬──────┘         └─────────────┘         └─────────────┘│
│         │                                                       │
│         ▼                                                       │
│  ┌─────────────┐         ┌─────────────┐         ┌─────────────┐│
│  │  Controller │────────▶│   Runner 1  │         │   Runner N  ││
│  │  (p-queue)  │         │  (Docker)   │         │  (Docker)   ││
│  └─────────────┘         └─────────────┘         └─────────────┘│
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 构建系统

使用 Turbo 管理 Monorepo 构建：

```json
{
  "scripts": {
    "build": "turbo build",
    "test": "turbo test",
    "lint": "turbo lint",
    "check-types": "turbo check-types"
  }
}
```

## 技术栈

| 类别 | 技术 |
|------|------|
| **语言** | TypeScript |
| **运行时** | Node.js 20 |
| **包管理** | pnpm 10 |
| **构建** | Turbo, esbuild |
| **前端** | React 18 |
| **UI 组件** | Radix UI |
| **状态管理** | Zustand |
| **测试** | Vitest |
| **容器** | Docker |
| **数据库** | PostgreSQL (Evals) |
| **缓存** | Redis (Evals) |

## 扩展点

### 1. 添加新的 AI 提供商

在 `src/api/providers/` 创建新的提供商类，继承 `BaseProvider`。

### 2. 添加新的工具

在 `src/core/tools/` 创建工具类，继承 `BaseTool`。

### 3. 添加新的模式

通过 `CustomModesManager` 创建自定义模式配置。

### 4. 添加自定义技能

在 `.roo/skills/` 目录创建 `SKILL.md` 文件。

## 安全考虑

- **RooIgnoreController**: 文件访问控制
- **RooProtectedController**: 保护文件机制
- **AutoApprovalHandler**: 自动批准策略
- **输入验证**: 所有用户输入都经过验证

## 部署架构

```
┌─────────────────────────────────────────────────────────────────┐
│                      部署架构                                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────┐                                            │
│  │  VS Code 市场   │◀────────── VS Code Extension               │
│  │  (Marketplace)  │                                            │
│  └─────────────────┘                                            │
│                                                                 │
│  ┌─────────────────┐                                            │
│  │   npm registry  │◀────────── @roo-code/cli                   │
│  └─────────────────┘                                            │
│                                                                 │
│  ┌─────────────────┐     ┌─────────────────┐                    │
│  │  Docker Hub     │◀───▶│   Evals System  │                    │
│  └─────────────────┘     └─────────────────┘                    │
│                                                                 │
│  ┌─────────────────┐                                            │
│  │  Vercel/Cloud   │◀────────── Web Apps                        │
│  └─────────────────┘                                            │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 总结

Roo Code 采用模块化、可扩展的架构设计：

1. **Monorepo 结构**: 清晰的代码组织和依赖管理
2. **插件化设计**: 易于扩展新的 AI 提供商和工具
3. **多平台支持**: VS Code 扩展、CLI、Web 应用
4. **类型安全**: 全面的 TypeScript 类型定义
5. **容器化评估**: 隔离、可重复的 AI 能力评估
