# Roo Code CLI - runTask 执行逻辑详解

## 一、整体架构图

```
┌────────────────────────────────────────────────────────────────────────-───┐
│                              CLI 层 (apps/cli)                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  run.ts                                                             │   │
│  │  └── host.runTask(prompt, taskId)  ──────────────────────────────┐  │   │
│  └──────────────────────────────────────────────────────────────────┼──┘   │
│                                                                     │      │
│  ┌──────────────────────────────────────────────────────────────────┼──┐   │
│  │  ExtensionHost (extension-host.ts)                               │  │   │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │   │
│  │  │ 1. sendToExtension({type: "newTask", ...})                  │ │  │   │
│  │  │ 2. return waitForTaskCompletion() ◄─────────────────────────┼─┼──┘   │
│  │  │    └── new Promise((resolve) => {                           │ │      │
│  │  │        client.once("taskCompleted", resolve) ────────────—──┼─┼──────┘
│  │  │    })                                                       │ │
│  │  └─────────────────────────────────────────────────────────────┘ │
│  └──────────────────────────────────────────────────────────────────┘
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      │ emit("webviewMessage")
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                          VSCode Extension 层 (src)                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  webviewMessageHandler.ts                                           │   │
│  │  └── case "newTask": provider.createTask(...)                       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                      │                                    │
│  ┌────────────────────────────────────────────────────────────────────┐   │
│  │  ClineProvider.ts                                                  │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │ 1. new Task({...})    ───┐                                  │   │   │
│  │  │ 2. addClineToStack()     │                                  │   │   │
│  │  │ 3. task.start() ─────────┼──────────────────────────────────┼───┼───┘
│  │  └──────────────────────────┼──────────────────────────────────┘   │
│  └─────────────────────────────┼──────────────────────────────────────┘
│                                │
│                                ▼
│  ┌─────────────────────────────────────────────────────────────────——───┐   │
│  │  Task.ts (核心任务逻辑)                                                │   │
│  │  ┌─────────────────────────────────────────────────────────——────┐   │   │
│  │  │ start()                                                       │   │   │
│  │  │   └── startTask()                                             │   │   │
│  │  │       └── initiateTaskLoop(userContent)                       │   │   │
│  │  │           └── while (!abort) {                                │   │   │
│  │  │               recursivelyMakeClineRequests()                  │   │   │
│  │  │               ├── API 请求 → LLM                               │   │   │
│  │  │               ├── 流式响应处理                                  │   │   │
│  │  │               ├── 工具调用执行                                  │   │   │
│  │  │               └── 完成检测 (attempt_completion)                │   │   │
│  │  │           }                                                   │   │   │
│  │  └──────────────────────────────────────────────────────────——───┘   │   │
│  └───────────────────────────────────────────────────────────────────—──┘   │
│                                      │                                      │
│                                      │ emit(RooCodeEventName.Message)       │
│                                      ▼                                      │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │  ClineProvider.postMessageToWebview({type: "message", ...})         │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      │ 消息传递 (CLI 与 Extension 通信)
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                           CLI Agent 层 (apps/cli/src/agent)                │
│  ┌──────────────────────────────────────────────────────────────────—───┐  │
│  │  ExtensionClient                                                     │  │
│  │  └── 接收消息 → MessageProcessor.processMessage()                     │  │
│  └──────────────────────────────────────────────────────────────────—──┘   │
│                                      │                                     │
│  ┌──────────────────────────────────────────────────────────────────—──┐   │
│  │  MessageProcessor                                                   │   │
│  │  ┌──────────────────────────────────────────────────────────—───┐   │   │
│  │  │ 1. updateStateStore()                                        │   │   │
│  │  │ 2. emitStateChangeEvents()                                   │   │   │
│  │  │    └── if (taskCompleted(prev, curr)) ───────────────────—───┼───┼───┤
│  │  │        emitter.emit("taskCompleted", event) ────────────—────┼───┼───┘
│  │  └───────────────────────────────────────────────────────────—──┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────—──┘
                                      │
                                      │ "taskCompleted" 事件
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLI 层 (回到 ExtensionHost)                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  waitForTaskCompletion()                                            │   │
│  │  └── completeHandler() → resolve()  // Promise 完成                  │   │
│  │  └── runTask() 返回，CLI 继续执行...                                   │   │
│  └───────────────────────────────────────────────────────────────────—──┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 二、详细执行步骤

### 步骤 1: CLI 入口 (run.ts)

**文件位置**: `apps/cli/src/commands/cli/run.ts`

**核心逻辑**:

```typescript
// 命令行参数解析完成后，根据执行模式选择不同路径
if (useStdinPromptStream) {
	// 流式输入模式
	await runStdinStreamMode({ host, jsonEmitter, setStreamRequestId })
} else {
	if (isResumeRequested) {
		// 恢复已有任务
		await host.resumeTask(resolvedResumeSessionId!)
	} else {
		// 创建新任务 - 核心调用点
		await host.runTask(prompt!, requestedCreateSessionId)
	}
}
```

**说明**:

- `prompt!`: 用户输入的任务提示词
- `requestedCreateSessionId`: 可选的任务ID，用于指定任务会话
- `host`: ExtensionHost 实例，负责与扩展通信

---

### 步骤 2: ExtensionHost.runTask (宿主层)

**文件位置**: `apps/cli/src/agent/extension-host.ts`

**核心代码**:

```typescript
public async runTask(
    prompt: string,
    taskId?: string,
    configuration?: RooCodeSettings,
    images?: string[],
): Promise<void> {
    // 1. 构造 newTask 消息发送到扩展
    this.sendToExtension({
        type: "newTask",
        text: prompt,
        taskId,
        taskConfiguration: configuration,
        ...(images !== undefined ? { images } : {}),
    })

    // 2. 等待任务完成
    return this.waitForTaskCompletion()
}
```

**说明**:

- 将用户输入封装为 `WebviewMessage` 类型消息
- 消息类型为 `"newTask"`，这是扩展约定的消息类型
- 调用 `waitForTaskCompletion()` 进入等待状态

---

### 步骤 3: sendToExtension (消息发送)

**文件位置**: `apps/cli/src/agent/extension-host.ts`

**核心代码**:

```typescript
public sendToExtension(message: WebviewMessage): void {
    // 检查扩展是否就绪
    if (!this.isReady) {
        throw new Error("You cannot send messages to the extension before it is ready")
    }
    // 触发 webviewMessage 事件
    this.emit("webviewMessage", message)
}
```

**说明**:

- 通过 EventEmitter 模式将消息发送给扩展
- 扩展侧通过监听 `webviewMessage` 事件接收消息

---

### 步骤 4: 扩展侧消息处理 (webviewMessageHandler.ts)

**文件位置**: `src/core/webview/webviewMessageHandler.ts`

**核心代码**:

```typescript
case "newTask":
    // 初始化新的 Cline 实例，确保旧的异步操作不会影响新任务
    try {
        const resolved = await resolveIncomingImages({ text: message.text, images: message.images })

        // 调用 ClineProvider 创建任务
        await provider.createTask(
            resolved.text,
            resolved.images,
            undefined,
            { taskId: message.taskId },
            message.taskConfiguration,
        )

        // 通知 UI 重置
        await provider.postMessageToWebview({ type: "invoke", invoke: "newChat" })
    } catch (error) {
        await provider.postMessageToWebview({ type: "invoke", invoke: "newChat" })
        vscode.window.showErrorMessage(
            `Failed to create task: ${error instanceof Error ? error.message : String(error)}`,
        )
    }
    break
```

**说明**:

- 解析传入的图片数据
- 调用 `provider.createTask()` 创建实际任务
- 错误处理：失败时重置 UI 并显示错误

---

### 步骤 5: ClineProvider.createTask (提供者层)

**文件位置**: `src/core/webview/ClineProvider.ts`

**核心代码**:

```typescript
public async createTask(
    text?: string,
    images?: string[],
    parentTask?: Task,
    options: CreateTaskOptions = {},
    configuration: RooCodeSettings = {},
): Promise<Task> {
    // 1. 应用配置
    if (configuration) {
        await this.setValues(configuration)
        // ... 处理各种配置项
    }

    // 2. 获取当前状态
    const { apiConfiguration, organizationAllowList, enableCheckpoints, checkpointTimeout, experiments } =
        await this.getState()

    // 3. 单任务约束：非子任务时清理旧任务
    if (!parentTask) {
        try {
            await this.removeClineFromStack()
        } catch {
            // Non-fatal
        }
    }

    // 4. 检查组织白名单
    if (!ProfileValidator.isProfileAllowed(apiConfiguration, organizationAllowList)) {
        throw new OrganizationAllowListViolationError(t("common:errors.violated_organization_allowlist"))
    }

    // 5. 创建 Task 实例
    const task = new Task({
        provider: this,
        apiConfiguration,
        enableCheckpoints,
        checkpointTimeout,
        consecutiveMistakeLimit: apiConfiguration.consecutiveMistakeLimit,
        task: text,
        images,
        experiments,
        rootTask: this.clineStack.length > 0 ? this.clineStack[0] : undefined,
        parentTask,
        taskNumber: this.clineStack.length + 1,
        onCreated: this.taskCreationCallback,
        initialTodos: options.initialTodos,
        startTask: false,  // 先不启动，等待 addClineToStack
        ...options,
    })

    // 6. 添加到任务栈并启动
    await this.addClineToStack(task)
    task.start()

    return task
}
```

**说明**:

- 配置应用：将 CLI 传入的配置应用到扩展状态
- 单任务约束：确保同时只有一个顶层任务在运行
- 白名单检查：验证 API 配置是否符合组织策略
- Task 创建：实例化 Task 对象，传入所有必要参数
- 任务栈管理：将任务添加到栈中，然后启动

---

### 步骤 6: Task.start 和 startTask (任务启动)

**文件位置**: `src/core/task/Task.ts`

**核心代码**:

```typescript
public start(): void {
    if (this._started) {
        return
    }
    this._started = true

    const { task, images } = this.metadata

    if (task || images) {
        this.startTask(task ?? undefined, images ?? undefined)
    }
}

private async startTask(task?: string, images?: string[]): Promise<void> {
    try {
        // 1. 重置消息历史
        this.clineMessages = []
        this.apiConversationHistory = []

        // 2. 更新 Webview 状态
        await this.providerRef.deref()?.postStateToWebviewWithoutTaskHistory()

        // 3. 发送初始消息
        await this.say("text", task, images)

        // 4. 检查 MCP 工具数量
        const { enabledToolCount, enabledServerCount } = await this.getEnabledMcpToolsCount()
        if (enabledToolCount > MAX_MCP_TOOLS_THRESHOLD) {
            await this.say("too_many_tools_warning", ...)
        }

        this.isInitialized = true

        // 5. 构造图片块
        const imageBlocks: Anthropic.ImageBlockParam[] = formatResponse.imageBlocks(images)

        // 6. 启动任务循环
        await this.initiateTaskLoop([
            {
                type: "text",
                text: `<user_message>\n${task}\n</user_message>`,
            },
            ...imageBlocks,
        ]).catch((error) => {
            // 处理放弃/取消的情况
            if (this.abandoned === true || this.abortReason === "user_cancelled") {
                return
            }
            throw error
        })
    } catch (error) {
        // 错误处理...
    }
}
```

**说明**:

- 重置状态：清空历史消息，确保新任务干净启动
- 初始化检查：检查 MCP 工具数量，过多时发出警告
- 启动循环：调用 `initiateTaskLoop` 进入核心处理循环

---

### 步骤 7: initiateTaskLoop (任务循环)

**文件位置**: `src/core/task/Task.ts`

**核心代码**:

```typescript
private async initiateTaskLoop(userContent: Anthropic.Messages.ContentBlockParam[]): Promise<void> {
    // 1. 启动检查点服务（后台初始化）
    getCheckpointService(this)

    let nextUserContent = userContent
    let includeFileDetails = true

    // 2. 触发 TaskStarted 事件
    this.emit(RooCodeEventName.TaskStarted)

    // 3. 主循环：直到任务中止或完成
    while (!this.abort) {
        const didEndLoop = await this.recursivelyMakeClineRequests(nextUserContent, includeFileDetails)
        includeFileDetails = false  // 只在第一次包含文件详情

        if (didEndLoop) {
            // 任务完成（通过 attempt_completion 或达到限制）
            break
        } else {
            // 模型没有使用工具，提示其使用工具或完成
            nextUserContent = [{ type: "text", text: formatResponse.noToolsUsed() }]
        }
    }
}
```

**说明**:

- 检查点服务：用于代码版本控制，在后台初始化
- 事件触发：通知监听者任务已开始
- 主循环：持续调用 `recursivelyMakeClineRequests` 处理请求
- 工具使用检查：如果模型没有使用工具，会提示其使用

---

### 步骤 8: recursivelyMakeClineRequests (递归请求处理)

**文件位置**: `src/core/task/Task.ts`

**核心代码**:

```typescript
public async recursivelyMakeClineRequests(
    userContent: Anthropic.Messages.ContentBlockParam[],
    includeFileDetails: boolean = false,
): Promise<boolean> {
    // 使用栈结构管理请求状态
    interface StackItem {
        userContent: Anthropic.Messages.ContentBlockParam[]
        includeFileDetails: boolean
        retryAttempt?: number
        userMessageWasRemoved?: boolean
    }

    const stack: StackItem[] = [{ userContent, includeFileDetails, retryAttempt: 0 }]

    while (stack.length > 0) {
        const currentItem = stack.pop()!
        const currentUserContent = currentItem.userContent
        const currentIncludeFileDetails = currentItem.includeFileDetails

        // 1. 检查中止状态
        if (this.abort) {
            throw new Error(`[RooCode#recursivelyMakeRooRequests] task ${this.taskId}.${this.instanceId} aborted`)
        }

        // 2. 检查连续错误限制
        if (this.consecutiveMistakeLimit > 0 && this.consecutiveMistakeCount >= this.consecutiveMistakeLimit) {
            // 记录遥测数据
            TelemetryService.instance.captureConsecutiveMistakeError(this.taskId)
            TelemetryService.instance.captureException(...)

            // 询问用户是否继续
            const { response, text, images } = await this.ask(
                "mistake_limit_reached",
                t("common:errors.mistake_limit_guidance"),
            )

            if (response === "messageResponse") {
                // 添加用户反馈到上下文
                currentUserContent.push(...)
                await this.say("user_feedback", text, images)
            }
            this.consecutiveMistakeCount = 0
        }

        // 3. 构建系统提示词和环境详情
        // ... (获取文件详情、环境变量等)

        // 4. 调用 API 获取助手回复
        // ... (流式处理响应)

        // 5. 处理工具调用
        // ... (执行工具、获取结果)

        // 6. 检查是否完成
        // 如果调用了 attempt_completion 工具，返回 true
        // 否则继续循环
    }
}
```

**说明**:

- 栈结构：使用栈管理递归状态，支持重试和恢复
- 错误处理：监控连续错误，超过限制时询问用户
- API 调用：构建完整上下文，调用 LLM API
- 工具执行：解析并执行模型调用的工具
- 完成检测：检测 `attempt_completion` 工具调用

---

### 步骤 9: 消息处理和状态更新

**文件位置**: `apps/cli/src/agent/message-processor.ts`

**核心代码**:

```typescript
private emitTransitionEvents(previousState: AgentStateInfo, currentState: AgentStateInfo): void {
    // ... 其他事件检测

    // 检测任务完成
    if (taskCompleted(previousState, currentState)) {
        const completedSuccessfully =
            currentState.currentAsk === "completion_result" || currentState.currentAsk === "resume_completed_task"

        if (this.options.debug) {
            debugLog("[MessageProcessor] EMIT taskCompleted", { success: completedSuccessfully })
        }

        const completedEvent: TaskCompletedEvent = {
            success: completedSuccessfully,
            stateInfo: currentState,
            message: currentState.lastMessage,
        }
        this.emitter.emit("taskCompleted", completedEvent)
    }
}
```

**完成检测逻辑** (events.ts):

```typescript
export function taskCompleted(previous: AgentStateInfo, current: AgentStateInfo): boolean {
	const completionAsks = ["completion_result", "resume_completed_task"]
	const wasNotComplete = !previous.currentAsk || !completionAsks.includes(previous.currentAsk)
	const isNowComplete = current.currentAsk !== undefined && completionAsks.includes(current.currentAsk)
	return wasNotComplete && isNowComplete
}
```

**说明**:

- 状态比较：通过比较前后状态检测任务完成
- 完成标志：`completion_result` 或 `resume_completed_task` 类型的 ask 消息
- 事件触发：触发 `taskCompleted` 事件通知监听者

---

### 步骤 10: waitForTaskCompletion (等待完成)

**文件位置**: `apps/cli/src/agent/extension-host.ts`

**核心代码**:

```typescript
private waitForTaskCompletion(): Promise<void> {
    return new Promise((resolve, reject) => {
        // 完成处理器
        const completeHandler = () => {
            cleanup()
            resolve()  // 任务完成，resolve Promise
        }

        // 错误处理器
        const errorHandler = (error: Error) => {
            cleanup()
            reject(error)  // 发生错误，reject Promise
        }

        // 清理函数
        const cleanup = () => {
            this.client.off("taskCompleted", completeHandler)
            this.client.off("error", errorHandler)
            if (messageHandler) {
                this.client.off("message", messageHandler)
            }
        }

        // exitOnError 模式：监听 API 重试延迟消息，立即退出
        let messageHandler: ((msg: ClineMessage) => void) | null = null
        if (this.options.exitOnError) {
            messageHandler = (msg: ClineMessage) => {
                if (msg.type === "say" && msg.say === "api_req_retry_delayed") {
                    cleanup()
                    reject(new Error(msg.text?.split("\n")[0] || "API request failed"))
                }
            }
            this.client.on("message", messageHandler)
        }

        // 订阅完成和错误事件
        this.client.once("taskCompleted", completeHandler)
        this.client.once("error", errorHandler)
    })
}
```

**说明**:

- Promise 模式：将事件监听封装为 Promise
- 完成处理：收到 `taskCompleted` 事件时 resolve
- 错误处理：收到 `error` 事件时 reject
- 快速失败：在 `exitOnError` 模式下，API 错误立即退出

---

## 三、执行时序图

```
┌─────────┐  ┌──────────────┐  ┌─────────────┐  ┌─────────────┐  ┌───────┐  ┌─────────────┐  ┌─────────────┐
│  run.ts │  │ ExtensionHost│  │ClineProvider│  │    Task     │  │  LLM  │  │ExtensionClient│  │MessageProcessor│
└────┬────┘  └──────┬───────┘  └──────┬──────┘  └──────┬──────┘  └───┬───┘  └──────┬──────┘  └──────┬──────┘
     │              │                 │                │             │            │                │
     │ ① runTask()  │                 │                │             │            │                │
     │─────────────▶│                 │                │             │            │                │
     │              │                 │                │             │            │                │
     │              │ ② sendToExtension({type:"newTask"})            │            │                │
     │              │───────────────────────────────────────────────▶│            │                │
     │              │                 │                │             │            │                │
     │              │ ③ waitForTaskCompletion()                      │            │                │
     │              │────┐            │                │             │            │                │
     │              │    │ (阻塞等待)  │                │             │            │                │
     │              │◄───┘            │                │             │            │                │
     │              │                 │                │             │            │                │
     │              │                 │ ④ createTask() │             │            │                │
     │              │                 │───────────────▶│             │            │                │
     │              │                 │                │             │            │                │
     │              │                 │ ⑤ new Task()   │             │            │                │
     │              │                 │───────────────▶│             │            │                │
     │              │                 │                │             │            │                │
     │              │                 │ ⑥ task.start() │             │            │                │
     │              │                 │───────────────▶│             │            │                │
     │              │                 │                │             │            │                │
     │              │                 │                │⑦ initiateTaskLoop()      │                │
     │              │                 │                │────┐        │            │                │
     │              │                 │                │    │◄───────┼────────────┼────────────────┤
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │⑧ API请求             │                │
     │              │                 │                │    │───────▶│            │                │
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │⑨ 流式响应             │                │
     │              │                 │                │    │◀───────│            │                │
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │⑩ 工具执行            │                │
     │              │                 │                │    │────┐   │            │                │
     │              │                 │                │    │    │   │            │                │
     │              │                 │                │    │◄───┘   │            │                │
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │⑪ 消息emit            │                │
     │              │                 │                │    │────────────────────▶│                │
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │        │⑫ processMessage()           │
     │              │                 │                │    │        │───────────▶│
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │        │⑬ 状态更新    │                │
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │        │⑭ 完成检测    │                │
     │              │                 │                │    │        │            │                │
     │              │                 │                │    │        │⑮ emit("taskCompleted")      │
     │              │◀─────────────────────────────────────────────────────────────────────────────│
     │              │                 │                │    │        │            │                │
     │              │⑯ resolve()      │                │    │        │            │                │
     │◀─────────────│                 │                │    │        │            │                │
     │              │                 │                │    │        │            │                │
     │ ⑰ 继续执行    │                 │                │    │        │            │                │
     │              │                 │                │    │        │            │                │
```

## 四、关键组件职责

| 组件             | 文件位置                                  | 核心职责                             |
| ---------------- | ----------------------------------------- | ------------------------------------ |
| CLI Entry        | `apps/cli/src/commands/cli/run.ts`        | 解析参数、初始化 Host、启动任务      |
| ExtensionHost    | `apps/cli/src/agent/extension-host.ts`    | 管理扩展生命周期、消息中转、等待完成 |
| ExtensionClient  | `apps/cli/src/agent/extension-client.ts`  | 状态管理、事件订阅、消息发送         |
| MessageProcessor | `apps/cli/src/agent/message-processor.ts` | 处理扩展消息、检测状态变化、触发事件 |
| StateStore       | `apps/cli/src/agent/state-store.ts`       | 维护消息历史、计算代理状态           |
| ClineProvider    | `src/core/webview/ClineProvider.ts`       | 扩展侧任务管理、状态持久化           |
| Task             | `src/core/task/Task.ts`                   | 核心任务逻辑、API 调用、工具执行     |

## 五、任务完成检测机制

任务完成的检测是通过状态比较实现的：

1. **触发条件**: 当 `MessageProcessor` 检测到状态变化时
2. **检测逻辑**: 比较前后状态的 `currentAsk` 字段
3. **完成标志**:
    - `completion_result`: 正常完成
    - `resume_completed_task`: 恢复已完成任务
4. **事件传播**:
    - `MessageProcessor` → `taskCompleted` 事件
    - `ExtensionClient` 监听并转发
    - `ExtensionHost` 的 `waitForTaskCompletion` resolve

## 六、错误处理机制

1. **API 错误**:

    - 默认：自动重试
    - `exitOnError` 模式：立即退出

2. **连续错误**:

    - 达到 `consecutiveMistakeLimit` 时询问用户
    - 记录遥测数据

3. **任务中止**:

    - 用户取消：`abortReason = "user_cancelled"`
    - 任务放弃：`abandoned = true`

4. **Promise 清理**:
    - `waitForTaskCompletion` 使用 `cleanup()` 确保事件监听被移除
