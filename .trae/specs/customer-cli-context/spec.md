# Customer CLI - 上下文管理模块设计规范

## 概述

- **摘要**: 为 Customer CLI 设计一个可扩展的上下文管理模块，负责管理对话历史、上下文窗口、Token 计算和智能压缩

- **目的**: 解决长对话场景下的上下文窗口限制问题，提供智能的上下文压缩和截断策略

- **目标用户**: 使用 Customer CLI 进行长时间 AI 辅助编程的开发者

## 设计原则

1. **MVP 优先**: 先实现核心功能，保留扩展接口
2. **可配置**: 支持用户自定义上下文管理策略
3. **透明性**: 上下文操作对用户可见，支持回溯
4. **性能**: 最小化 Token 计算和压缩的开销

## 核心概念

### 1. 上下文窗口 (Context Window)

- **定义**: AI 模型能够处理的最大 Token 数量

- **配置来源**:

    - **复用现有系统**: 从 `ModelInfo.contextWindow` 读取（`packages/types/src/model.ts`）

    - **获取方式**: 复用 `apps/cli/src/lib/utils/context-window.ts` 的 `getContextWindow()` 函数

    - 支持按模型设置不同的窗口大小

    - 默认值: 200K tokens（与现有系统一致）

### 2. Token 计算

- **方式**:

    - **优先**: 使用 provider 的 native token counting API（更精准）

    - **回退**: 使用 tiktoken 进行估算

- **实现策略**:

    - **复用现有实现**: 复用 `src/utils/tiktoken.ts` 和 `src/core/context-management/index.ts` 中的 token 计算逻辑

    - **新增缓存层**: 为 CLI 场景添加 `TokenCounter` 类，缓存每条消息的 token 数量，避免重复计算

- **多模型支持**:

    - **contextWindow**: 复用 `ModelInfo.contextWindow`，无需额外配置

    - **tiktokenEncoder**: 支持配置模型级别的编码器（如 `o200k_base`、`cl100k_base` 等）

    - **编码器自动推断**: 根据模型 ID 自动推断编码器（如 `gpt-4o` → `o200k_base`）

    - **优先级**: 配置指定 > 自动推断 > 系统默认 (`o200k_base`)

### 3. 上下文管理策略

#### 3.1 滑动窗口截断 (Sliding Window Truncation)

- **触发条件**: 上下文接近窗口限制时

- **行为**: 移除最早的消息（保留系统提示和最近的对话）

- **实现**: 非破坏性标记，支持回溯

#### 3.2 智能压缩 (Smart Condensation) - MVP 后实现

- **触发条件**: 配置启用且达到压缩阈值

- **行为**: 使用 LLM 总结历史对话，生成摘要替代原始消息

- **成本**: 需要额外的 API 调用，但保留更多信息

### 4. 消息标记系统

**复用现有标记系统**（与 `src/core/context-management/index.ts` 保持一致）：

```typescript
interface ContextMessage {
	id: string
	role: "system" | "user" | "assistant"
	content: string
	timestamp: number

	// 上下文管理标记（复用现有系统）
	tokenCount?: number // 缓存的 token 数量
	truncationParent?: string // 被截断的消息指向截断 ID（复用现有）
	isTruncationMarker?: boolean // 标记截断边界（复用现有）
	summaryOf?: string[] // 如果是摘要，指向被摘要的消息 IDs

	// 扩展标记（预留）
	metadata?: Record<string, unknown>
}
```

**标记说明**:

- `truncationParent`: 被截断的消息会标记此字段，指向截断事件 ID，支持回溯恢复
- `isTruncationMarker`: 截断边界标记消息，用于 UI 显示截断位置

## MVP 功能范围

### 已实现 (复用现有系统)

- [x] 基础会话管理 (`src/lib/storage/session.ts`)

- [x] 消息存储和检索

### MVP 新增功能

#### F-1: Token 计数器

- **功能**: 计算消息的 token 数量

- **实现**:

    - **复用现有代码**: 复用 `src/utils/tiktoken.ts` 和 `src/core/context-management/index.ts` 中的 token 计算逻辑

    - **新增缓存层**: 封装 `TokenCounter` 类，缓存每条消息的 token 数量，避免重复计算

    - **多模型支持**: 支持 tiktoken 编码器配置（含自动推断）

- **文件**: `src/lib/context/token-counter.ts`

#### F-2: 上下文窗口管理器

- **功能**:

    - 跟踪当前上下文 token 使用量

    - 检测接近窗口限制

    - 触发截断策略

- **文件**: `src/lib/context/context-manager.ts`

#### F-3: 滑动窗口截断

- **功能**: 当上下文超过阈值时，移除最早的消息

- **策略**:

    - 保留系统提示 (system prompt)

    - 保留最近的 N 轮对话

    - 标记被截断的消息（非删除）

- **配置**:

    - `bufferPercentage`: 缓冲百分比 (默认 10%)

    - `maxHistoryMessages`: 保留的最大消息数

    - `contextWindow`: **从 `ModelInfo` 读取，不在配置中重复定义**

- **文件**: `src/lib/context/truncation.ts`

#### F-4: 上下文统计和显示

- **功能**:

    - 显示当前上下文的 token 使用情况

    - 在 TUI 中显示上下文占用百分比

- **文件**:

    - `src/lib/context/stats.ts`

    - UI 组件更新

### 配置扩展

在 `custom-providers.json` 的 `customerCli` 中添加上下文管理配置:

```json
{
	"customerCli": {
		"contextManagement": {
			"enabled": true,
			"strategy": "truncation",
			"bufferPercentage": 0.1,
			"maxHistoryMessages": 50
		},
		"tiktokenEncoders": {
			"gpt-4o": "o200k_base",
			"gpt-4o-mini": "o200k_base",
			"gpt-4": "cl100k_base",
			"gpt-3.5-turbo": "cl100k_base"
		}
	}
}
```

**配置说明**:

- `contextManagement`: 全局上下文管理配置

    - `enabled`: 是否启用上下文管理
    - `strategy`: 管理策略 (`truncation` | `condensation`)
    - `bufferPercentage`: 缓冲百分比（默认 10%）
    - `maxHistoryMessages`: 保留的最大消息数

- `tiktokenEncoders`: **可选配置** - 模型 ID 到 tiktoken 编码器的映射
    - 支持的编码器: `o200k_base`, `cl100k_base`, `p50k_base`, `r50k_base`
    - **自动推断**: 未配置的模型会根据模型 ID 自动推断编码器
    - **优先级**: 配置指定 > 自动推断 > 系统默认 (`o200k_base`)

**自动推断规则**:

| 模型 ID 模式         | 推断编码器          |
| -------------------- | ------------------- |
| `gpt-4o*`            | `o200k_base`        |
| `gpt-4*`, `gpt-3.5*` | `cl100k_base`       |
| 其他                 | `o200k_base` (默认) |

## 架构设计

### 模块结构

```
src/lib/context/
├── index.ts              # 统一导出
├── types.ts              # 类型定义
├── token-counter.ts      # Token 计算
├── context-manager.ts    # 上下文管理器（核心）
├── truncation.ts         # 滑动窗口截断
├── stats.ts              # 统计信息
└── __tests__/            # 测试文件
    ├── token-counter.test.ts
    ├── context-manager.test.ts
    └── truncation.test.ts
```

### 核心接口

```typescript
// types.ts

export interface ContextMessage extends Message {
	tokenCount?: number
	truncationParent?: string // 被截断的消息指向截断 ID（复用现有系统）
	isTruncationMarker?: boolean // 截断边界标记（复用现有系统）
	summaryOf?: string[]
	metadata?: Record<string, unknown>
}

export interface ContextStats {
	totalMessages: number
	visibleMessages: number
	hiddenMessages: number
	totalTokens: number
	visibleTokens: number
	contextWindow: number
	usagePercentage: number
}

export interface ContextManagerConfig {
	enabled: boolean
	strategy: "truncation" | "condensation" // MVP 只实现 truncation
	bufferPercentage: number
	maxHistoryMessages: number
	// contextWindow 从 ModelInfo 读取，不在配置中重复定义
}

export interface TruncationResult {
	messages: ContextMessage[]
	truncatedCount: number
	truncatedTokenCount: number
}
```

### 核心类

```typescript
// context-manager.ts

export class ContextManager {
	private config: ContextManagerConfig
	private tokenCounter: TokenCounter

	constructor(config: ContextManagerConfig)

	// 添加消息时自动管理上下文
	async addMessage(messages: ContextMessage[], newMessage: ContextMessage): Promise<ContextMessage[]>

	// 获取上下文统计
	getStats(messages: ContextMessage[]): Promise<ContextStats>

	// 检查是否需要截断
	shouldTruncate(messages: ContextMessage[]): Promise<boolean>

	// 执行截断
	truncate(messages: ContextMessage[]): Promise<TruncationResult>
}
```

## 与现有系统的集成

### 1. 会话存储集成

- 扩展 `Session` 类型，使用 `ContextMessage` 替代 `Message`

- 保持向后兼容（可选字段）

### 2. AI Provider 集成

- 在发送消息前，调用 ContextManager 管理上下文

- 只发送可见消息（`!truncationParent && !isTruncationMarker`）

### 3. UI 集成

- 在 Header 或 StatusBar 显示上下文使用率

- 可选：显示被截断消息的数量

## 扩展能力（MVP 后）

### E-1: 智能压缩 (Condensation)

- 使用 LLM 总结历史对话

- 保留关键信息，减少 token 占用

### E-2: 文件上下文折叠

- 使用 tree-sitter 解析代码结构

- 折叠已读文件内容为摘要

### E-3: 上下文搜索

- 搜索历史消息中的关键信息

- 快速定位之前的对话内容

### E-4: 上下文导出/导入

- 导出完整的对话历史（包括隐藏消息）

- 支持导入和恢复会话状态

## 验收标准

### AC-1: Token 计数准确性

- **给定**: 一段文本消息

- **当**: 调用 TokenCounter 计算

- **然后**: 返回的 token 数量与实际 API 使用量的误差 < 10%

### AC-2: 上下文截断正确性

- **给定**: 超过上下文限制的消息列表

- **当**: 调用 ContextManager.truncate()

- **然后**:

    - 保留系统提示

    - 保留最近的消息

    - 标记被截断的消息（不删除）

### AC-3: 上下文统计准确性

- **给定**: 当前会话的消息列表

- **当**: 调用 ContextManager.getStats()

- **然后**: 返回的 token 使用量和消息数量准确

### AC-4: UI 显示正确性

- **给定**: 当前上下文占用 80% 的窗口

- **当**: 用户查看状态栏

- **然后**: 正确显示 "Context: 80%" 或类似信息

## 未解决的问题

- [x] ~~是否需要支持多模型的不同 token 计算方式？~~ **已解决**:

    - `contextWindow` 复用 `ModelInfo.contextWindow`
    - `tiktokenEncoder` 支持配置 + 自动推断

- [ ] 压缩策略的触发阈值如何动态调整？

- [ ] 如何处理超长单条消息（超过窗口限制）？
