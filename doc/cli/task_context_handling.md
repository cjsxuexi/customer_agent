# Task 上下文处理逻辑详解

本文档详细说明 Roo Code 中 Task 模块的上下文处理核心机制，包括首次执行的上下文拼接、循环期间的上下文管理，以及 TaskStarted 事件的处理流程。

---

## 一、整体架构概览

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         Task 上下文拼接核心流程                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   ┌─────────────┐     ┌─────────────────┐     ┌─────────────────────────┐   │
│   │  首次启动    │────▶│  initiateTask   │────▶│  recursivelyMakeCline   │   │
│   │  startTask  │     │      Loop       │     │       Requests          │   │
│   └─────────────┘     └─────────────────┘     └─────────────────────────┘   │
│                              │                         │                    │
│                              │                         ▼                    │
│                              │                ┌─────────────────┐           │
│                              │                │   上下文构建流程  │           │
│                              │                │  (5个关键步骤)   │           │
│                              │                └─────────────────┘           │
│                              │                         │                    │
│                              │                         ▼                    │
│                              │                ┌─────────────────┐           │
│                              │                │   API 流式请求   │           │
│                              │                │  (6种 chunk 类型)│           │
│                              │                └─────────────────┘           │
│                              │                         │                    │
│                              │                         ▼                    │
│                              │                ┌─────────────────┐           │
│                              │                │   工具执行反馈   │           │
│                              │                │  (循环回到起点)  │           │
│                              │                └─────────────────┘           │
│                              │                                              │
│                              └──────────────────────────────────────────────┘
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 二、核心数据存储结构

Task 维护两个独立的消息数组，分别服务于不同目的：

| 数组                     | 用途                              | 代码位置                |
| ------------------------ | --------------------------------- | ----------------------- |
| `apiConversationHistory` | 符合 Anthropic API 格式的对话历史 | [src/core/task/Task.ts] |
| `clineMessages`          | 内部消息格式，支持 UI 展示        | [src/core/task/Task.ts] |
| `userMessageContent`     | 当前轮次工具结果累积缓冲区        | [src/core/task/Task.ts] |

### 2.1 消息存储

```typescript
// src/core/task/Task.ts
apiConversationHistory: ApiMessage[] = []    // 用于 API 调用的对话历史
clineMessages: ClineMessage[] = []           // 用于 WebView 展示的消息
```

- **`apiConversationHistory`**: 符合 Anthropic Messages API 格式的对话历史，包含 `role` 和 `content`
- **`clineMessages`**: 内部消息格式，支持更丰富的 UI 展示（如加载状态、工具结果等）

### 2.2 用户消息内容缓冲区

```typescript
userMessageContent: (Anthropic.TextBlockParam | Anthropic.ImageBlockParam | Anthropic.ToolResultBlockParam)[] = []
userMessageContentReady = false
```

用于累积当前轮次的工具结果，在适当时机刷新到对话历史中。

---

## 三、首次执行上下文拼接

### 3.1 启动入口

用户发送消息时，通过 `startTask` 方法启动任务：

**代码位置**: [src/core/task/Task.ts#L1937~L1960]

**处理流程**:

1. 清空历史消息数组
2. 构建用户消息块（包装在 `<user_message>` 标签中）
3. 构建图片块（如果有）
4. 调用 `initiateTaskLoop` 进入主循环

### 3.2 首次执行的消息结构

```
用户消息内容
├── 文本块: "<user_message>\n{用户输入的任务}\n</user_message>"
└── 图片块 (可选): Anthropic ImageBlockParam 格式
```

---

## 四、主循环架构

### 4.1 循环入口

**代码位置**: [src/core/task/Task.ts#L2472~L2505]

`initiateTaskLoop` 是任务执行的中央调度器：

```
while (!this.abort) {
    // 核心处理方法
    const didEndLoop = await this.recursivelyMakeClineRequests(nextUserContent, includeFileDetails)

    // 首次执行后不再包含文件详情
    includeFileDetails = false

    if (didEndLoop) break  // 任务结束

    // 模型未使用工具时的提示
    nextUserContent = noToolsUsed()
}
```

### 4.2 核心处理方法

**代码位置**: [src/core/task/Task.ts#L2506~L3700]

`recursivelyMakeClineRequests` 采用**栈结构**实现递归逻辑，支持重试和错误恢复。

**关键特性**:

- **连续错误限制**: 当 `consecutiveMistakeCount` 达到限制时，询问用户是否继续
- **MCP 工具数量检查**: 启动时检查 MCP 工具数量，超过阈值时发出警告
- **速率限制**: 通过 `maybeWaitForProviderRateLimit` 实现 Provider 级别的请求限流

---

## 五、上下文构建五步法

每次 API 请求前，系统按以下步骤构建完整的用户消息：

### 步骤 1: 处理用户提及

**代码位置**: [src/core/task/Task.ts#L2598~L2615]

- 解析 `@file` 等文件提及
- 处理斜杠命令 Mode 切换
- 整合 Skills 系统

### 步骤 2: 获取环境详情

**代码位置**: [src/core/task/Task.ts#L2617]

- 当前工作目录信息
- 文件上下文（仅首次执行）
- 诊断消息等

### 步骤 3: 过滤旧环境详情

**代码位置**: [src/core/task/Task.ts#L2629~L2645]

**执行逻辑**:

```typescript
const contentWithoutEnvDetails = parsedUserContent.filter((block) => {
	if (block.type === "text" && typeof block.text === "string") {
		// 检查该文本块是否是一个完整的环境详情块
		// 通过验证它以开始标签开头并以结束标签结尾
		const isEnvironmentDetailsBlock =
			block.text.trim().startsWith("<environment_details>") &&
			block.text.trim().endsWith("</environment_details>")
		return !isEnvironmentDetailsBlock // 过滤掉环境详情块
	}
	return true // 保留非文本块和其他文本块
})
```

**为什么需要这一步？**

| 场景           | 说明                                                                                   |
| -------------- | -------------------------------------------------------------------------------------- |
| **任务恢复**   | 用户从历史记录恢复任务时，旧的用户消息内容可能已经包含了上一轮的环境详情               |
| **防止重复**   | 如果不过滤，新的环境详情会被追加，导致 API 请求中出现重复的 `<environment_details>` 块 |
| **历史一致性** | 确保每次 API 请求只包含最新的环境状态                                                  |

**过滤条件**:

```
文本块被识别为环境详情块的条件（需同时满足）:
├─ block.type === "text"
├─ typeof block.text === "string"
├─ block.text.trim().startsWith("<environment_details>")
└─ block.text.trim().endsWith("</environment_details>")
```

**关键设计点**:

- **精确匹配**: 同时检查开始标签和结束标签，避免误杀正文中提及环境详情的普通内容
- **只过滤完整块**: 确保匹配到的是完整的环境详情 XML 块，而不是部分内容
- **保留其他块**: 图片块、工具结果块等非文本块直接保留

### 步骤 4: 构建最终用户内容

**代码位置**: [src/core/task/Task.ts#L2646~L2648]

```
finalUserContent = [
    ...contentWithoutEnvDetails,  // 用户原始内容（去重后）
    { type: "text", text: environmentDetails }  // 当前环境详情
]
```

### 步骤 5: 添加到 API 历史

**代码位置**: [src/core/task/Task.ts#L2649~L2665]

**添加策略**:

- 首次尝试且内容非空 → 添加
- 消息被移除后重新添加 → 添加
- 其他情况 → 跳过（防止连续用户消息错误）

**API 请求启动通知**:

- 发送 `api_req_started` 消息到 UI，显示加载状态
- 记录 API 协议类型（anthropic / openai）

---

## 六、API 请求与流式响应

### 6.1 请求初始化

**代码位置**: [src/core/task/Task.ts#L2752~L2785]

重置所有流式处理状态变量，准备接收响应。

**状态变量**:

- `currentStreamingContentIndex`: 当前流式内容索引
- `assistantMessageContent`: 助手消息内容数组
- `userMessageContent`: 用户消息内容缓冲区
- `streamingToolCallIndices`: 流式工具调用索引映射

### 6.2 流式响应处理

**代码位置**: [src/core/task/Task.ts#L2786~L3040]

系统支持 6 种 chunk 类型：

| Chunk 类型          | 处理逻辑                   | 代码位置                            |
| ------------------- | -------------------------- | ----------------------------------- |
| `reasoning`         | 累积推理内容，实时展示     | [src/core/task/Task.ts#L2730~L2740] |
| `usage`             | 统计 Token 使用量          | [src/core/task/Task.ts#L2742~L2750] |
| `grounding`         | 存储引用来源（如搜索结果） | [src/core/task/Task.ts#L2752~L2758] |
| `tool_call_partial` | 流式工具调用处理           | [src/core/task/Task.ts#L2760~L2830] |
| `tool_call`         | 完整工具调用（兼容模式）   | [src/core/task/Task.ts#L2832~L2842] |
| `text`              | 文本内容累积与展示         | [src/core/task/Task.ts#L2844~L2860] |

**中断处理**:

- `didRejectTool`: 用户拒绝工具调用时中断响应
- `didAlreadyUseTool`: 检测到多个工具调用时中断（一次只允许一个工具）

### 6.3 流式工具调用详解

**代码位置**: [src/core/task/Task.ts#L2760~L2830]

通过 `NativeToolCallParser` 管理三种事件：

- `tool_call_start`: 初始化工具调用，防止重复
- `tool_call_delta`: 参数增量更新
- `tool_call_end`: 完成工具调用

---

## 七、助手消息保存与工具执行

### 7.1 流结束处理

**代码位置**: [src/core/task/Task.ts#L3295~L3420]

- 完成所有流式工具调用
- 将所有部分块标记为完成
- 完成 reasoning 消息（如果存在）

**后台使用量收集**:

- 流结束后后台继续收集 usage 数据
- 超时机制防止无限等待（默认 30 秒）
- 自动更新 API 请求消息的 Token 统计

### 7.2 助手消息保存到历史

**代码位置**: [src/core/task/Task.ts#L3420~L3550]

**处理逻辑**:

1. 添加文本内容
2. 添加工具调用块（去重处理）
3. 支持 MCP 工具调用
4. `new_task` 隔离：截断后续工具调用

**工具 ID 去重**:

- 使用 `seenToolUseIds` Set 防止重复工具 ID
- 重复 ID 会导致 Anthropic API 400 错误

**new_task 隔离机制**:

- 如果 `new_task` 与其他工具一起调用，截断后续工具
- 为被截断的工具预注入错误结果
- 防止父任务委托时产生孤儿工具调用

### 7.3 工具执行与反馈循环

**代码位置**: [src/core/task/Task.ts#L3550~L3650]

```
presentAssistantMessage(this)  // 执行工具
    │
    ▼
等待 userMessageContentReady    // 工具执行完成信号
    │
    ▼
if (有工具结果) {
    nextUserContent = userMessageContent  // 准备下一轮
    继续循环
} else {
    return didEndLoop  // 结束任务
}
```

**未使用工具处理**:

- 连续 2 次未使用工具时显示错误
- 增加 `consecutiveMistakeCount` 计数
- 提示模型使用工具或调用 `attempt_completion`

**助手消息为空处理**:

- 连续 2 次无助手消息时显示错误
- 从 API 历史中移除空响应对应的用户消息
- 使用栈重新尝试请求

---

## 八、系统 Prompt 构建（并行流程）

### 8.1 构建入口

**代码位置**: [src/core/prompts/system.ts#L30~L100]

每次 API 请求时动态构建，包含多个 Section。

### 8.2 Section 组成

| Section               | 功能          | 代码位置                                           |
| --------------------- | ------------- | -------------------------------------------------- |
| `roleDefinition`      | Mode 角色定义 | [src/shared/modes.ts]                              |
| `capabilities`        | 系统能力说明  | [src/core/prompts/sections/capabilities.ts]        |
| `rules`               | 规则说明      | [src/core/prompts/sections/rules.ts]               |
| `skills`              | Skills 系统   | [src/core/prompts/sections/skills.ts]              |
| `system-info`         | 系统信息      | [src/core/prompts/sections/system-info.ts]         |
| `custom-instructions` | 自定义指令    | [src/core/prompts/sections/custom-instructions.ts] |

### 8.3 Mode 对工具的影响

**代码位置**: [src/core/prompts/system.ts#L67]

- 每个 Mode 配置 `groups` 字段定义可用工具组
- MCP 工具仅在包含 `"mcp"` 组且存在可用服务器时启用

---

## 九、错误处理与重试机制

**代码位置**: [src/core/task/Task.ts#L3040~L3100]

```
发生错误
    │
    ▼
判断错误类型
    ├── 用户取消 ──▶ 中止整个任务
    │
    └── 流失败 ────▶ 记录错误
                      │
                      ▼
              自动批准模式? ──是──▶ 指数退避重试
                      │
                      否
                      ▼
                 询问用户是否继续
```

**指数退避策略**:

- 使用 `backoffAndAnnounce` 实现退避等待
- 退避期间检查任务是否被取消
- 重试次数通过 `retryAttempt` 计数

---

## 十、完整上下文数据流

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              上下文数据流向                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  用户输入                                                                    │
│     │                                                                       │
│     ▼                                                                       │
│  ┌─────────────────┐                                                        │
│  │   startTask     │  ──▶ 构建 userContent (user_message + 图片)            │
│  └─────────────────┘                                                        │
│     │                                                                       │
│     ▼                                                                       │
│  ┌─────────────────┐     ┌─────────────────────────────────────────────┐    │
│  │ initiateTaskLoop│────▶│         recursivelyMakeClineRequests        │    │
│  └─────────────────┘     │  ┌─────────────────────────────────────────┐  │    │
│     │                    │  │  1. processUserContentMentions          │  │    │
│     │                    │  │  2. getEnvironmentDetails               │  │    │
│     │                    │  │  3. 过滤旧环境详情                       │  │    │
│     │                    │  │  4. 构建 finalUserContent               │  │    │
│     │                    │  │  5. addToApiConversationHistory         │  │    │
│     │                    │  └─────────────────────────────────────────┘  │    │
│     │                    └─────────────────────────────────────────────┘    │
│     │                              │                                        │
│     │                              ▼                                        │
│     │                    ┌─────────────────┐                                │
│     │                    │   API 流式请求   │                                │
│     │                    │  (createMessage) │                                │
│     │                    └─────────────────┘                                │
│     │                              │                                        │
│     │                              ▼                                        │
│     │                    ┌─────────────────┐                                │
│     │                    │  流式响应处理    │                                │
│     │                    │  (6种 chunk 类型)│                                │
│     │                    └─────────────────┘                                │
│     │                              │                                        │
│     │                              ▼                                        │
│     │                    ┌─────────────────┐                                │
│     │                    │ 助手消息保存历史 │                                │
│     │                    └─────────────────┘                                │
│     │                              │                                        │
│     │                              ▼                                        │
│     │                    ┌─────────────────┐                                │
│     │                    │ presentAssistant │                               │
│     │                    │    Message       │  ──▶ 执行工具                  │
│     │                    └─────────────────┘                                │
│     │                              │                                        │
│     │                              ▼                                        │
│     │                    ┌─────────────────┐                                │
│     │                    │  工具结果累积    │                                │
│     │                    │ userMessageContent│                              │
│     │                    └─────────────────┘                                │
│     │                              │                                        │
│     └──────────────────────────────┘                                        │
│                                    │                                        │
│                                    ▼                                        │
│                              (循环或结束)                                    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 十一、任务恢复与检查点

### 11.1 任务恢复流程

**代码位置**: [src/core/task/Task.ts#L2000~L2100]

当任务从历史记录恢复时：

1. 获取保存的 `clineMessages`
2. 移除恢复任务相关的临时消息
3. 移除末尾的 reasoning-only 消息
4. 重建 `apiConversationHistory`

### 11.2 检查点服务

**代码位置**: [src/core/task/Task.ts#L2474]

- 任务启动时后台初始化检查点服务
- 通过 `getCheckpointService(this)` 获取实例
- 支持任务状态的保存和恢复

---

## 十二、相关文件参考

| 文件路径                                        | 说明                             |
| ----------------------------------------------- | -------------------------------- |
| `src/core/task/Task.ts`                         | 核心任务逻辑，包含上下文处理     |
| `src/core/prompts/system.ts`                    | 系统 Prompt 构建                 |
| `src/core/prompts/sections/`                    | Prompt 各 Section 模块           |
| `src/shared/modes.ts`                           | Mode 定义与选择逻辑              |
| `src/core/prompts/responses.ts`                 | 响应格式化，包括 `noToolsUsed()` |
| `src/core/environment/getEnvironmentDetails.ts` | 环境详情获取                     |
| `src/core/webview/ClineProvider.ts`             | Provider 层事件处理              |
| `src/core/webview/generateSystemPrompt.ts`      | 系统 Prompt 预览生成             |
| `src/extension/api.ts`                          | Extension API 事件处理           |
