# Customer CLI 整体架构文档

## 1. 项目概述

Customer CLI 是一个类 Claude Code 的命令行 AI 辅助编程工具，提供交互式会话和代码生成功能。

### 1.1 基本信息

- **包名**: `@roo-code/customer-cli`
- **版本**: 0.1.0
- **入口**: `dist/index.js`
- **CLI 命令**: `ccode`
- **类型**: ESM 模块

---

## 2. 项目结构

```
apps/customer-cli/
├── src/
│   ├── index.ts              # CLI 入口，命令注册
│   ├── commands/             # 命令实现
│   │   ├── auth.ts           # 认证管理（login/logout/status）
│   │   ├── config.ts         # 配置管理（show/test）
│   │   ├── run.ts            # 运行命令（交互式/打印模式）
│   │   └── session.ts        # 会话管理（list/show/delete）
│   ├── lib/                  # 核心库
│   │   ├── ai/               # AI 相关
│   │   │   ├── provider.ts   # AI Provider 抽象层
│   │   │   ├── code-generator.ts    # 代码生成器
│   │   │   └── code-explainer.ts    # 代码解释器
│   │   ├── config/           # 配置管理
│   │   │   ├── index.ts              # 配置解析与验证
│   │   │   └── custom-provider-manager.ts  # Provider 管理器
│   │   ├── storage/          # 存储层
│   │   │   ├── session.ts    # 会话存储管理
│   │   │   └── config.ts     # 配置存储
│   │   └── utils/            # 工具函数
│   │       ├── platform.ts
│   │       └── windows-compat.ts
│   ├── ui/                   # 交互式 UI（Ink + React）
│   │   ├── App.tsx           # 主应用组件
│   │   ├── components/       # UI 组件
│   │   │   ├── Header.tsx
│   │   │   ├── InputBox.tsx
│   │   │   ├── MessageList.tsx
│   │   │   └── StatusBar.tsx
│   │   └── stores/           # 状态管理
│   │       └── appStore.ts   # Zustand 状态存储
│   └── types/                # 类型定义
│       └── index.ts
├── doc/                      # 文档
│   ├── debug-guide.md
│   └── architecture.md       # 本文档
├── package.json
├── tsconfig.json
├── tsup.config.ts           # 构建配置
└── vitest.config.ts         # 测试配置
```

---

## 3. 架构分层

### 3.1 分层架构图

```
┌─────────────────────────────────────────────────────────────┐
│                     Presentation Layer                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   CLI 命令   │  │  交互式 UI   │  │    打印模式输出      │  │
│  │  (Commander)│  │  (Ink/React)│  │                     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│                     Application Layer                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Session   │  │   Config    │  │    Code Generator   │  │
│  │   Manager   │  │   Manager   │  │    / Explainer      │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│                      Domain Layer                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  AI Provider│  │   Message   │  │      Session        │  │
│  │  (抽象接口)  │  │   Entity    │  │      Entity         │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│                   Infrastructure Layer                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  Anthropic  │  │   OpenAI    │  │   File Storage      │  │
│  │    SDK      │  │    API      │  │  (~/.roo, ~/.customer-cli)│
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. 核心模块详解

### 4.1 CLI 入口层 (index.ts)

**职责**: 命令行参数解析、命令注册、程序入口

**命令结构**:

```
ccode [command] [options]

Commands:
  run (default)     启动交互式 AI 会话
  auth              认证管理
    ├─ login        登录到 AI Provider
    ├─ logout       登出
    └─ status       查看认证状态
  config            配置管理
    ├─ show         显示当前配置
    ├─ list-providers  列出可用 Providers
    ├─ validate     验证配置
    └─ test         测试 API 连接
  session           会话管理
    ├─ list         列出所有会话
    ├─ show <id>    查看会话详情
    └─ delete <id>  删除会话
```

**配置优先级**:

1. CLI 参数 (`--provider`, `--model`, `--api-key` 等)
2. 配置文件 (`~/.roo/custom-providers.json`)
3. 环境变量 (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY` 等)
4. 默认值

---

### 4.2 配置管理模块 (lib/config/)

#### 4.2.1 custom-provider-manager.ts

**职责**: 管理 `~/.roo/custom-providers.json` 配置文件

**核心功能**:

- Provider CRUD 操作
- 环境变量解析（支持 `${ENV_VAR}` 语法）
- 配置验证

**配置结构**:

```typescript
interface CustomProvidersConfig {
	version: "1.0"
	globalApiKey?: string // 全局 API Key
	providers: CustomProviderConfig[] // Provider 列表
	customerCli?: CustomerCliConfig // CLI 专属配置
}

interface CustomProviderConfig {
	id: string // 标识符
	name: string // 显示名称
	format: "openai" | "anthropic" // API 格式
	baseUrl: string // API 基础 URL
	apiKey?: string // API Key（支持环境变量）
	defaultModel: string // 默认模型
	models?: string[] // 可用模型列表
}
```

#### 4.2.2 index.ts

**职责**: 配置解析与验证

**核心函数**:

- `resolveConfig()`: 合并 CLI 参数、配置文件、环境变量、默认值
- `validateConfig()`: 验证配置有效性
- `getAvailableProviders()`: 获取可用 Provider 列表

---

### 4.3 AI 模块 (lib/ai/)

#### 4.3.1 provider.ts

**职责**: AI Provider 抽象层，封装不同 API 格式的调用

**支持的 API 格式**:

- **Anthropic**: Claude API（原生 SDK）
- **OpenAI**: OpenAI 兼容格式（自定义实现）

**核心方法**:

```typescript
class AIProvider {
	sendMessage(messages: Message[]): Promise<string>
	streamMessage(messages: Message[]): AsyncGenerator<string>
	testConnection(): Promise<{ success: boolean; message: string }>
}
```

**错误处理**:

- 401: API Key 认证失败
- 403: API Key 无效或无权限
- 429: 请求过于频繁

#### 4.3.2 code-generator.ts

**职责**: 代码生成任务封装

**功能**:

- 构建 System Prompt（根据语言、框架）
- 构建 User Prompt（支持上下文）
- 支持流式/非流式输出

#### 4.3.3 code-explainer.ts

**职责**: 代码解释任务封装

**功能**:

- 分析代码逻辑
- 生成清晰的代码说明

---

### 4.4 存储模块 (lib/storage/)

#### 4.4.1 session.ts

**职责**: 会话持久化管理

**存储位置**: `~/.customer-cli/sessions/{sessionId}.json`

**核心方法**:

```typescript
class SessionManager {
	createSession(name: string): Promise<Session>
	getSession(sessionId: string): Promise<Session | null>
	saveSession(session: Session): Promise<void>
	listSessions(): Promise<Session[]>
	deleteSession(sessionId: string): Promise<boolean>
}
```

**Session 结构**:

```typescript
interface Session {
	id: string
	name: string
	createdAt: number
	updatedAt: number
	messages: Message[]
}

interface Message {
	id: string
	role: "user" | "assistant" | "system"
	content: string
	timestamp: number
}
```

---

### 4.5 UI 模块 (ui/)

基于 **Ink**（React for CLI）构建的交互式界面。

#### 4.5.1 架构

```
App.tsx (主容器)
    ├── Header.tsx      # 顶部状态栏（标题、Provider、模式）
    ├── MessageList.tsx # 消息列表
    ├── InputBox.tsx    # 输入框
    └── StatusBar.tsx   # 底部状态栏
```

#### 4.5.2 状态管理 (stores/appStore.ts)

使用 **Zustand** 进行状态管理：

```typescript
interface AppState {
  // 会话状态
  session: Session | null
  messages: Message[]
  isLoading: boolean
  error: string | null

  // UI 状态
  inputValue: string
  isInputFocused: boolean

  // Actions
  setSession, addMessage, setIsLoading, setError, setInputValue, ...
}
```

#### 4.5.3 组件说明

| 组件        | 职责                                                  |
| ----------- | ----------------------------------------------------- |
| Header      | 显示应用名称、会话名、当前模式、Provider/模型信息     |
| MessageList | 渲染消息列表，区分用户/助手/系统消息                  |
| InputBox    | 处理用户输入，支持键盘事件（Enter 发送、Escape 退出） |
| StatusBar   | 显示加载状态、消息数量、工作区路径                    |

---

## 5. 数据流

### 5.1 交互式模式数据流

```
用户输入
    │
    ▼
┌─────────────┐
│  InputBox   │ ──► 键盘事件处理 (useInput)
└─────────────┘
    │
    ▼
┌─────────────┐
│  AppStore   │ ──► 更新 inputValue
└─────────────┘
    │
    ▼
┌─────────────┐
│   App.tsx   │ ──► handleSubmit()
└─────────────┘
    │
    ▼
┌─────────────┐     ┌─────────────┐
│ AIProvider  │ ◄──►│  SessionManager │ (持久化)
└─────────────┘     └─────────────┘
    │
    ▼
┌─────────────┐
│   API SDK   │ ──► Anthropic / OpenAI API
└─────────────┘
    │
    ▼
响应流回 MessageList 渲染
```

### 5.2 打印模式数据流

```
CLI 参数
    │
    ▼
┌─────────────┐
│  runCommand │ ──► 解析配置
└─────────────┘
    │
    ▼
┌─────────────┐
│CodeGenerator│ ──► 或 CodeExplainer
│/Explainer   │
└─────────────┘
    │
    ▼
┌─────────────┐
│ AIProvider  │
└─────────────┘
    │
    ▼
直接输出到 stdout
```

---

## 6. 依赖关系

### 6.1 外部依赖

| 依赖                | 用途               |
| ------------------- | ------------------ |
| `commander`         | CLI 命令解析       |
| `ink`               | React-based CLI UI |
| `react`             | UI 组件框架        |
| `zustand`           | 状态管理           |
| `@anthropic-ai/sdk` | Claude API 调用    |
| `chalk`             | 终端颜色输出       |
| `ora`               | 加载动画           |
| `@inkjs/ui`         | Ink UI 组件库      |

### 6.2 Workspace 依赖

| 依赖              | 用途         |
| ----------------- | ------------ |
| `@roo-code/core`  | 核心功能共享 |
| `@roo-code/types` | 类型定义共享 |

---

## 7. 运行模式

### 7.1 交互式模式 (默认)

启动 TUI（Terminal User Interface）：

```bash
ccode                    # 默认启动
ccode run                # 显式启动
ccode run -p anthropic   # 指定 Provider
ccode run -s <sessionId> # 恢复会话
```

### 7.2 打印模式

非交互式，直接输出结果：

```bash
ccode "生成一个快速排序算法" --print
ccode run "解释这段代码" --mode explain --print
```

### 7.3 模式对比

| 特性     | 交互式模式         | 打印模式           |
| -------- | ------------------ | ------------------ |
| UI       | Ink TUI            | 无                 |
| 会话     | 支持多轮对话       | 单次请求           |
| 持久化   | 自动保存会话       | 不保存             |
| 适用场景 | 复杂任务、多轮对话 | 简单任务、脚本调用 |

---

## 8. 配置系统

### 8.1 配置文件位置

- **Provider 配置**: `~/.roo/custom-providers.json`
- **会话存储**: `~/.customer-cli/sessions/`

### 8.2 配置示例

```json
{
	"version": "1.0",
	"globalApiKey": "${ANTHROPIC_API_KEY}",
	"providers": [
		{
			"id": "anthropic",
			"name": "Anthropic",
			"format": "anthropic",
			"baseUrl": "https://api.anthropic.com",
			"defaultModel": "claude-3-opus-4-6",
			"models": ["claude-3-opus-4-6", "claude-3-sonnet-20240229"]
		},
		{
			"id": "siliconflow",
			"name": "SiliconFlow",
			"format": "openai",
			"baseUrl": "https://api.siliconflow.cn/v1",
			"apiKey": "${SILICONFLOW_API_KEY}",
			"defaultModel": "deepseek-ai/DeepSeek-V2.5"
		}
	],
	"customerCli": {
		"defaultProvider": "anthropic",
		"cliOptions": {
			"mode": "code",
			"exitOnComplete": false
		},
		"uiPreferences": {
			"theme": "dark"
		}
	}
}
```

---

## 9. 扩展点

### 9.1 添加新的 AI Provider

1. 在 `custom-providers.json` 中添加 Provider 配置
2. 确保 `format` 字段为 `"openai"` 或 `"anthropic"`

### 9.2 添加新的命令

1. 在 `src/commands/` 创建命令文件
2. 在 `src/index.ts` 中注册命令

### 9.3 添加新的 UI 组件

1. 在 `src/ui/components/` 创建组件
2. 在 `App.tsx` 中引入使用

---

## 10. 测试策略

- **单元测试**: Vitest，位于 `src/lib/storage/__tests__/`
- **测试覆盖**: Config、Session 等核心模块
- **UI 测试**: 使用 `ink-testing-library`

---

## 11. 构建与发布

### 11.1 构建工具

- **tsup**: TypeScript 打包
- **输出格式**: ESM
- **目标**: Node.js

### 11.2 脚本命令

```bash
npm run build      # 构建
npm run dev        # 开发模式 (tsx)
npm run test       # 运行测试
npm run lint       # ESLint 检查
npm run check-types # TypeScript 类型检查
```

---

## 12. 总结

Customer CLI 采用分层架构设计：

1. **清晰的职责分离**: CLI 层、应用层、领域层、基础设施层各司其职
2. **灵活的配置系统**: 支持多 Provider、环境变量、配置继承
3. **双模式运行**: 交互式 TUI 和打印模式满足不同场景
4. **可扩展设计**: 易于添加新 Provider 和命令
5. **类型安全**: TypeScript 全类型覆盖
