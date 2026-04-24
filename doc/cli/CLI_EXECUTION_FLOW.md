# Roo Code CLI 执行流程详解

> 命令示例：`npx tsx src/index.ts "你好" --provider siliconflow --print`

---

## 一、整体架构概览

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLI 执行流程                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. 入口 (index.ts)                                                         │
│     ↓                                                                       │
│  2. 命令解析 (Commander.js)                                                 │
│     ↓                                                                       │
│  3. 执行 run() 函数                                                          │
│     ↓                                                                       │
│  4. 参数处理与验证                                                            │
│     ↓                                                                       │
│  5. 配置解析与 Provider 设置                                                  │
│     ↓                                                                       │
│  6. 输出格式验证与最终验证                                                     │
│     ↓                                                                       │
│  7. ExtensionHost 初始化与激活                                                │
│     ↓                                                                       │
│  8. 任务执行（TUI 模式 / Print 模式 / Stdin Stream 模式）                      │
│     ↓                                                                       │
│  9. 输出处理 (OutputManager/JsonEventEmitter)                                │
│     ↓                                                                       │
│  10. 清理与退出                                                              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 二、执行流程图（详细版）

```
开始
  │
  ▼
┌─────────────────────────────┐
│ 解析命令行参数                │
│ (Commander.js)              │
└─────────────────────────────┘
  │
  ▼
┌─────────────────────────────┐
│ run() 函数入口               │
│ - 设置日志                   │
│ - 处理 prompt 来源           │
│ - 解析会话参数               │
│ - 参数互斥性验证             │
└─────────────────────────────┘
  │
  ▼
┌─────────────────────────────┐
│ 加载配置                     │
│ - loadToken()               │
│ - loadSettings()            │
│ - 判断 TUI 支持              │
│ - 解析有效配置值             │
│ - 构建 ExtensionHostOptions  │
└─────────────────────────────┘
  │
  ▼
┌─────────────────────────────┐
│ Provider 处理               │
│ - 自定义 provider 检测       │
│ - Onboarding（首次）        │
│ - Roo 认证                  │
│ - API Key 解析              │
└─────────────────────────────┘
  │
  ▼
┌─────────────────────────────┐
│ 最终验证                     │
│ - 工作区路径                 │
│ - reasoningEffort           │
│ - outputFormat              │
│ - stdinPromptStream 互斥     │
│ - prompt 存在性             │
└─────────────────────────────┘
  │
  ▼
┌─────────────────────────────┐
│ 分支执行                     │
│                           │
│ ┌───────────┬───────────┐ │
│ │ TUI 模式   │ 非 TUI 模式 │ │
│ │           │           │ │
│ │ ink       │ Extension │ │
│ │ render()  │ Host      │ │
│ └───────────┴───────────┘ │
└─────────────────────────────┘
  │
  ▼
┌─────────────────────────────┐
│ 任务执行                     │
│ - runTask()                │
│ - resumeTask()             │
│ - runStdinStreamMode()     │
└─────────────────────────────┘
  │
  ▼
┌─────────────────────────────┐
│ 优雅关闭                     │
│ - 清理资源                  │
│ - 刷新输出                  │
│ - 退出进程                  │
└─────────────────────────────┘
  │
  ▼
结束
```

---

## 三、详细执行步骤

### 步骤 1: 入口文件加载

**文件**: [apps/cli/src/index.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/index.ts)

Commander.js 解析命令行参数并绑定到 `run` 函数处理。

**核心代码**:

```typescript
// 创建 Commander 实例
const program = new Command()

// 定义全局选项
program
	.name("roo")
	.description("Roo Code CLI - starts an interactive session by default, use -p/--print for non-interactive output")
	.version(VERSION)

// 定义主命令选项
program
	.argument("[prompt]", "Your prompt")
	.option("--prompt-file <path>", "Read prompt from a file")
	.option("--session-id <session-id>", "Resume a specific task by session ID")
	.option("-p, --print", "Print response and exit", false)
	.option("--output-format <format>", 'Output format: "text", "json", or "stream-json"', "text")
	.action(run) // ← 绑定 run 处理函数

// 其他子命令: list, auth, upgrade
program.command("list")
program.command("auth")
program.command("upgrade")

program.parse()
```

**处理的命令行选项**:

| 选项                          | 说明                                |
| ----------------------------- | ----------------------------------- |
| `[prompt]`                    | 位置参数，作为用户 prompt           |
| `--prompt-file`               | 从文件读取 prompt                   |
| `--create-with-session-id`    | 创建带指定 session ID 的新任务      |
| `--session-id`                | 恢复指定 session ID 的任务          |
| `--continue` / `-c`           | 恢复最近的任务                      |
| `--workspace` / `-w`          | 工作区路径                          |
| `--print` / `-p`              | 非交互模式，输出后退出              |
| `--stdin-prompt-stream`       | 从 stdin 读取 NDJSON 命令流         |
| `--signal-only-exit`          | 仅在收到信号时退出                  |
| `--extension` / `-e`          | 扩展包路径                          |
| `--debug` / `-d`              | 调试模式                            |
| `--require-approval` / `-a`   | 需要手动批准操作                    |
| `--api-key` / `-k`            | API 密钥                            |
| `--provider`                  | API 提供商                          |
| `--model` / `-m`              | 模型名称                            |
| `--mode`                      | 运行模式                            |
| `--terminal-shell`            | Shell 路径                          |
| `--reasoning-effort` / `-r`   | 推理努力级别                        |
| `--consecutive-mistake-limit` | 连续错误限制                        |
| `--exit-on-error`             | API 请求错误时退出                  |
| `--ephemeral`                 | 不持久化状态运行                    |
| `--oneshot`                   | 任务完成后退出                      |
| `--output-format`             | 输出格式：text / json / stream-json |

---

### 步骤 2: 参数解析与验证

**文件**: [apps/cli/src/commands/cli/run.ts#L110-L150](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/commands/cli/run.ts#L110-L150)

**执行逻辑**:

1. **初始化日志**: CLI 模式下使用空日志函数

2. **处理 prompt 来源**:

    - 优先级：命令行参数 > prompt 文件
    - 如果指定了 `--prompt-file`，验证文件存在后读取内容

3. **会话参数解析**:

    - `requestedSessionId`: 从 `--session-id` 获取
    - `requestedCreateSessionId`: 从 `--create-with-session-id` 获取
    - `shouldContinueSession`: 从 `--continue` 获取
    - `isResumeRequested`: 是否需要恢复会话

4. **参数互斥性验证**:

    - `--create-with-session-id` 不能与 `--session-id`/`--continue` 共用
    - `--session-id` 不能与 `--continue` 共用
    - 恢复会话时不能提供 prompt

5. **UUID 格式验证**: session ID 必须为有效 UUID

**核心代码**:

```typescript
export async function run(promptArg: string | undefined, flagOptions: FlagOptions) {
	setLogger({ info: () => {}, warn: () => {}, error: () => {}, debug: () => {} })

	let prompt = promptArg
	if (flagOptions.promptFile) {
		prompt = fs.readFileSync(flagOptions.promptFile, "utf-8")
	}

	// 3. 会话相关参数解析
	const requestedSessionId = flagOptions.sessionId?.trim()
	const requestedCreateSessionId = flagOptions.createWithSessionId?.trim()
	const shouldContinueSession = flagOptions.continue
	const isResumeRequested = Boolean(requestedSessionId || shouldContinueSession)

	// 参数互斥性验证
	if (requestedCreateSessionId && isResumeRequested) {
		console.error("[CLI] Error: cannot use --create-with-session-id with --session-id/--continue")
		process.exit(1)
	}

	if (isResumeRequested && prompt) {
		console.error("[CLI] Error: cannot use prompt or --prompt-file with --session-id/--continue")
		process.exit(1)
	}
}
```

**关键方法调用**:

| 方法                 | 作用                             |
| -------------------- | -------------------------------- |
| `setLogger()`        | 设置日志记录器（CLI 模式下静默） |
| `fs.existsSync()`    | 检查 prompt 文件是否存在         |
| `fs.readFileSync()`  | 读取 --prompt-file 指定的文件    |
| `isValidSessionId()` | 验证 session ID 是否为有效 UUID  |

**边界注意事项**:

- `--create-with-session-id` 不能与 `--session-id`/`--continue` 同时使用
- `--session-id` 不能与 `--continue` 同时使用
- 恢复会话时不能同时提供 prompt
- `--create-with-session-id` 和 `--session-id` 都需要有效的 UUID 格式

---

### 步骤 3: 配置解析与 Provider 设置

**文件**: [apps/cli/src/commands/cli/run.ts#L151-L380](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/commands/cli/run.ts#L151-L380)

**执行逻辑**:

1. **加载认证和设置**: 从存储加载 Roo token 和用户设置

2. **确定 TUI 模式**:

    - TUI 需要 stdin 和 stdout 都是 TTY
    - `--print` 标志强制非交互模式

3. **确定有效配置值**（优先级: CLI flags > settings file > DEFAULT_FLAGS）:

    - `effectiveMode`: 运行模式
    - `effectiveModel`: 模型名称
    - `effectiveReasoningEffort`: 推理努力级别
    - `effectiveProvider`: API 提供商
    - `effectiveWorkspacePath`: 工作区路径
    - `effectiveRequireApproval`: 是否需要手动批准
    - `effectiveExitOnComplete`: 任务完成后是否退出
    - `effectiveConsecutiveMistakeLimit`: 连续错误限制

4. **验证终端 Shell 路径**（如果指定了 `--terminal-shell`）

5. **检查自定义 Provider**: 从配置中查找自定义 provider

6. **构建 ExtensionHostOptions**

7. **Roo Provider 认证**: 如果 provider 是 "roo"，验证 token 并获取用户信息

8. **Onboarding**: 如果没有 provider 且没有 token，显示引导流程

9. **Provider 验证**: 验证 provider 是内置支持或自定义 provider

10. **API Key 解析**: 从 CLI flag、环境变量或自定义 provider 配置获取

11. **验证 API Key 存在**

**核心代码**:

```typescript
// 加载认证 token 和用户设置
let rooToken = await loadToken()
const settings = await loadSettings()

// 确定 TUI 模式
const isTuiSupported = process.stdin.isTTY && process.stdout.isTTY
const isTuiEnabled = !flagOptions.print && isTuiSupported

// Onboarding 条件：TUI 启用、无 Roo token、未指定 provider
const isOnboardingEnabled = isTuiEnabled && !rooToken && !flagOptions.provider && !settings.provider

// 确定有效配置值（优先级: CLI flags > settings file > DEFAULT_FLAGS）
const effectiveMode = flagOptions.mode || settings.mode || DEFAULT_FLAGS.mode
const effectiveModel = flagOptions.model || settings.model || DEFAULT_FLAGS.model
const effectiveReasoningEffort =
	flagOptions.reasoningEffort || settings.reasoningEffort || DEFAULT_FLAGS.reasoningEffort
const effectiveProvider = flagOptions.provider ?? settings.provider ?? (rooToken ? "roo" : "openrouter")
const effectiveWorkspacePath = flagOptions.workspace ? path.resolve(flagOptions.workspace) : process.cwd()

// 处理 legacy 设置：dangerouslySkipPermissions 已反转为 requireApproval
const legacyRequireApprovalFromSettings =
	settings.requireApproval ??
	(settings.dangerouslySkipPermissions === undefined ? undefined : !settings.dangerouslySkipPermissions)

const effectiveRequireApproval = flagOptions.requireApproval || legacyRequireApprovalFromSettings || false
const effectiveExitOnComplete = flagOptions.print || flagOptions.oneshot || settings.oneshot || false

const rawConsecutiveMistakeLimit =
	flagOptions.consecutiveMistakeLimit ?? settings.consecutiveMistakeLimit ?? DEFAULT_FLAGS.consecutiveMistakeLimit
const effectiveConsecutiveMistakeLimit = Number(rawConsecutiveMistakeLimit)

// 验证 consecutiveMistakeLimit
if (!Number.isInteger(effectiveConsecutiveMistakeLimit) || effectiveConsecutiveMistakeLimit < 0) {
	console.error(
		`[CLI] Error: Invalid consecutive mistake limit: ${rawConsecutiveMistakeLimit}; must be a non-negative integer`,
	)
	process.exit(1)
}

// 验证终端 Shell 路径
let terminalShell: string | undefined
if (flagOptions.terminalShell !== undefined) {
	const validatedTerminalShell = await validateTerminalShellPath(flagOptions.terminalShell)
	if (!validatedTerminalShell.valid) {
		console.error(
			`[CLI] Warning: ignoring --terminal-shell "${flagOptions.terminalShell}" (${validatedTerminalShell.reason})`,
		)
	} else {
		terminalShell = validatedTerminalShell.shellPath
	}
}

// 检查自定义 Provider
const customProviderConfig = await getCustomProvider(effectiveProvider)
const isCustomProviderFlag = customProviderConfig !== undefined

// 构建 ExtensionHostOptions
const extensionHostOptions: ExtensionHostOptions = {
	mode: effectiveMode,
	reasoningEffort: effectiveReasoningEffort === "unspecified" ? undefined : effectiveReasoningEffort,
	consecutiveMistakeLimit: effectiveConsecutiveMistakeLimit,
	user: null,
	provider: effectiveProvider,
	model: effectiveModel,
	workspacePath: effectiveWorkspacePath,
	extensionPath: path.resolve(flagOptions.extension || getDefaultExtensionPath(__dirname)),
	nonInteractive: !effectiveRequireApproval,
	exitOnError: flagOptions.exitOnError,
	ephemeral: flagOptions.ephemeral,
	debug: flagOptions.debug,
	exitOnComplete: effectiveExitOnComplete,
	terminalShell,
	...(isCustomProviderFlag && { customProviderConfig }),
}

// Onboarding 流程
if (isOnboardingEnabled) {
	let { onboardingProviderChoice } = settings
	if (!onboardingProviderChoice) {
		const { choice, token } = await runOnboarding()
		onboardingProviderChoice = choice
		rooToken = token ?? null
	}
	if (onboardingProviderChoice === OnboardingProviderChoice.Roo) {
		extensionHostOptions.provider = "roo"
	}
}

// Roo Code Cloud 认证
if (extensionHostOptions.provider === "roo") {
	if (rooToken) {
		try {
			const client = createClient({ url: SDK_BASE_URL, authToken: rooToken })
			const me = await client.auth.me.query()
			if (me?.type !== "user") {
				throw new Error("Invalid token")
			}
			extensionHostOptions.apiKey = rooToken
			extensionHostOptions.user = me.user
		} catch {
			if (!flagOptions.apiKey && !getApiKeyFromEnv(extensionHostOptions.provider)) {
				console.error("[CLI] Your Roo Code Router token is not valid.")
				console.error("[CLI] Please run: roo auth login")
				console.error("[CLI] Or use --api-key or set ROO_API_KEY to provide your own API key.")
				process.exit(1)
			}
		}
	}
}

// Provider 验证
if (!isSupportedProvider(extensionHostOptions.provider) && !isCustomProviderFlag) {
	console.error(`[CLI] Error: Invalid provider: ${extensionHostOptions.provider}`)
	process.exit(1)
}

// API Key 解析
if (isCustomProviderFlag && customProviderConfig) {
	extensionHostOptions.apiKey = flagOptions.apiKey ?? expandEnvVars(customProviderConfig.apiKey ?? "")
} else {
	extensionHostOptions.apiKey =
		extensionHostOptions.apiKey || flagOptions.apiKey || getApiKeyFromEnv(extensionHostOptions.provider)
}

// 验证 API Key 存在
if (!extensionHostOptions.apiKey) {
	// 根据 provider 类型输出不同的错误信息
	process.exit(1)
}
```

---

### 步骤 4: 输出格式验证与最终验证

**文件**: [apps/cli/src/commands/cli/run.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/commands/cli/run.ts)

**执行逻辑**:

1. **工作区路径验证**: 必须存在

2. **reasoningEffort 验证**: 必须在允许列表中

3. **outputFormat 验证**: 必须为 text / json / stream-json

4. **stdinPromptStream 互斥验证**:

| 验证条件                                                 | 说明                                 |
| -------------------------------------------------------- | ------------------------------------ |
| `--stdin-prompt-stream` + `--print`                      | stdin 模式需要 print 模式            |
| `--signal-only-exit` + `--stdin-prompt-stream`           | signal-only-exit 需要 stdin 模式     |
| `--stdin-prompt-stream` + `outputFormat !== stream-json` | stdin 模式需要 stream-json 格式      |
| `--stdin-prompt-stream` + stdin.isTTY                    | stdin 模式需要 piped stdin（非 TTY） |
| `--stdin-prompt-stream` + prompt                         | stdin 模式不能与 prompt 共用         |
| `--stdin-prompt-stream` + `--create-with-session-id`     | stdin 模式不支持该选项               |

5. **恢复会话 ID 解析**: 调用 `resolveWorkspaceResumeSessionId()` 解析

6. **非 TUI 模式 prompt 验证**:
    - 必须提供 prompt、stdinPromptStream 或恢复会话
    - 若无 TTY 支持且未指定 --print，显示警告并回退到 print 模式

**核心代码**:

```typescript
// 工作区路径验证
if (!fs.existsSync(extensionHostOptions.workspacePath)) {
	console.error(`[CLI] Error: Workspace path does not exist: ${extensionHostOptions.workspacePath}`)
	process.exit(1)
}

// reasoningEffort 验证
if (extensionHostOptions.reasoningEffort && !REASONING_EFFORTS.includes(extensionHostOptions.reasoningEffort)) {
	console.error(
		`[CLI] Error: Invalid reasoning effort: ${extensionHostOptions.reasoningEffort}, must be one of: ${REASONING_EFFORTS.join(", ")}`,
	)
	process.exit(1)
}

// 验证输出格式
const outputFormat: OutputFormat = (flagOptions.outputFormat as OutputFormat) || "text"

if (!isValidOutputFormat(outputFormat)) {
	console.error(
		`[CLI] Error: Invalid output format: ${flagOptions.outputFormat}; must be one of: text, json, stream-json`,
	)
	process.exit(1)
}

// Output format 只在 --print 模式下工作
if (outputFormat !== "text" && !flagOptions.print && isTuiSupported) {
	console.error("[CLI] Error: --output-format requires --print mode")
	console.error("[CLI] Usage: roo --print --output-format json")
	process.exit(1)
}

// stdinPromptStream 互斥验证
if (flagOptions.stdinPromptStream && !flagOptions.print) {
	console.error("[CLI] Error: --stdin-prompt-stream requires --print mode")
	process.exit(1)
}

if (flagOptions.signalOnlyExit && !flagOptions.stdinPromptStream) {
	console.error("[CLI] Error: --signal-only-exit requires --stdin-prompt-stream")
	process.exit(1)
}

if (flagOptions.stdinPromptStream && outputFormat !== "stream-json") {
	console.error("[CLI] Error: --stdin-prompt-stream requires --output-format=stream-json")
	process.exit(1)
}

if (flagOptions.stdinPromptStream && process.stdin.isTTY) {
	console.error("[CLI] Error: --stdin-prompt-stream requires piped stdin")
	process.exit(1)
}

if (flagOptions.stdinPromptStream && prompt) {
	console.error("[CLI] Error: cannot use positional prompt or --prompt-file with --stdin-prompt-stream")
	process.exit(1)
}

if (flagOptions.stdinPromptStream && requestedCreateSessionId) {
	console.error("[CLI] Error: --create-with-session-id is not supported with --stdin-prompt-stream")
	process.exit(1)
}

// 恢复会话 ID 解析
const useStdinPromptStream = flagOptions.stdinPromptStream
let resolvedResumeSessionId: string | undefined

if (isResumeRequested) {
	const workspaceSessions = await readWorkspaceTaskSessions(effectiveWorkspacePath)
	try {
		resolvedResumeSessionId = resolveWorkspaceResumeSessionId(workspaceSessions, requestedSessionId)
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		console.error(`[CLI] Error: ${message}`)
		process.exit(1)
	}
}

// 非 TUI 模式必须有 prompt
if (!isTuiEnabled) {
	if (!prompt && !useStdinPromptStream && !isResumeRequested) {
		if (flagOptions.print) {
			console.error("[CLI] Error: no prompt provided")
			console.error("[CLI] Usage: roo --print [options] <prompt>")
		} else {
			console.error("[CLI] Error: prompt is required in non-interactive mode")
			console.error("[CLI] Usage: roo <prompt> [options]")
		}
		process.exit(1)
	}

	if (!flagOptions.print) {
		console.warn("[CLI] TUI disabled (no TTY support), falling back to print mode")
	}
}
```

**边界注意事项**:

- `--stdin-prompt-stream` 需要 `--print` 和 `--output-format=stream-json`
- `--signal-only-exit` 需要 `--stdin-prompt-stream`
- `--stdin-prompt-stream` 需要 piped stdin（非 TTY）
- `--stdin-prompt-stream` 不能与 positional prompt 或 `--create-with-session-id` 一起使用
- 工作区路径必须存在
- 验证 reasoningEffort 有效性

---

### 步骤 5: ExtensionHost 初始化与激活

**文件**: [apps/cli/src/agent/extension-host.ts#L150-L250](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/extension-host.ts#L150-L250)

**执行逻辑**:

```typescript
constructor(options: ExtensionHostOptions) {
	super()

	this.options = options

	// 保存之前的 CLI runtime 环境变量
	this.previousCliRuntimeEnv = process.env.ROO_CLI_RUNTIME

	// 标记 CLI 运行时环境
	process.env.ROO_CLI_RUNTIME = "1"

	// 启用 debug 日志（如果 --debug）
	if (options.debug) {
		setDebugLogEnabled(true)
	}

	// 设置安静模式（抑制控制台输出）
	this.setupQuietMode()

	// 初始化 ExtensionClient（状态管理）
	this.client = new ExtensionClient({
		sendMessage: (msg) => this.sendToExtension(msg),
		debug: options.debug,
	})

	// 初始化 OutputManager（输出管理）
	this.outputManager = new OutputManager({ disabled: options.disableOutput })

	// 初始化 PromptManager（用户输入）
	this.promptManager = new PromptManager({
		onBeforePrompt: () => this.restoreConsole(),
		onAfterPrompt: () => this.setupQuietMode(),
	})

	// 初始化 AskDispatcher（Ask 处理）
	this.askDispatcher = new AskDispatcher({
		outputManager: this.outputManager,
		promptManager: this.promptManager,
		sendMessage: (msg) => this.sendToExtension(msg),
		nonInteractive: options.nonInteractive,
		exitOnError: options.exitOnError,
		disabled: options.disableOutput,
	})

	// 设置 Client 事件处理器
	this.setupClientEventHandlers()

	// 构建初始设置
	this.initialSettings = this.buildInitialSettings(options)
}
```

#### 5.2 初始设置构建逻辑

```typescript
private buildInitialSettings(options: ExtensionHostOptions): RooCodeSettings {
	// 获取 Provider 设置（内置或自定义）
	let providerSettings: RooCodeSettings
	if (options.customProviderConfig) {
		providerSettings = getCustomProviderSettings(options.customProviderConfig)
		providerSettings = applyCustomHeaders(providerSettings, options.customProviderConfig)
	} else {
		providerSettings = getProviderSettings(
			options.provider as SupportedProvider,
			options.apiKey,
			options.model
		)
	}

	// 基础设置
	const baseSettings: RooCodeSettings = {
		mode: options.mode,
		consecutiveMistakeLimit: options.consecutiveMistakeLimit ?? DEFAULT_FLAGS.consecutiveMistakeLimit,
		commandExecutionTimeout: 300,
		enableCheckpoints: false,
		experiments: { customTools: true },
		...providerSettings,
	}

	// 区分交互式和非交互式模式
	const settings = options.nonInteractive
		? {
				autoApprovalEnabled: true,
				alwaysAllowReadOnly: true,
				alwaysAllowReadOnlyOutsideWorkspace: true,
				alwaysAllowWrite: true,
				alwaysAllowWriteOutsideWorkspace: true,
				alwaysAllowWriteProtected: true,
				alwaysAllowMcp: true,
				alwaysAllowModeSwitch: true,
				alwaysAllowSubtasks: true,
				alwaysAllowExecute: true,
				allowedCommands: ["*"],
				...baseSettings,
			}
		: {
				autoApprovalEnabled: false,
				...baseSettings,
			}

	// 处理 reasoningEffort
	if (options.reasoningEffort && options.reasoningEffort !== "unspecified") {
		if (options.reasoningEffort === "disabled") {
			settings.enableReasoningEffort = false
		} else {
			settings.enableReasoningEffort = true
			settings.reasoningEffort = options.reasoningEffort
		}
	}

	// 处理 terminalShell
	if (options.terminalShell) {
		settings.terminalShellIntegrationDisabled = true
		settings.execaShellPath = options.terminalShell
	}

	return settings
}
```

#### 5.3 激活 ExtensionHost

```typescript
public async activate(): Promise<void> {
	const bundlePath = path.join(this.options.extensionPath, "extension.js")

	if (!fs.existsSync(bundlePath)) {
		this.restoreConsole()
		throw new Error(`Extension bundle not found at: ${bundlePath}`)
	}

	// 处理 ephemeral 存储
	let storageDir: string | undefined
	if (this.options.ephemeral) {
		this.ephemeralStorageDir = await createEphemeralStorageDir()
		storageDir = this.ephemeralStorageDir
	}

	// 创建 VSCode API Mock
	this.vscode = createVSCodeAPI(
		this.options.extensionPath,
		this.options.workspacePath,
		undefined,
		{ appRoot: CLI_PACKAGE_ROOT, storageDir }
	)

	// 设置全局变量
	;(global as Record<string, unknown>).vscode = this.vscode
	;(global as Record<string, unknown>).__extensionHost = this

	// 模块解析劫持（将 "vscode" 导入指向 mock）
	const require = createRequire(import.meta.url)
	const Module = require("module")
	const originalResolve = Module._resolveFilename

	Module._resolveFilename = function (request, parent, isMain, options) {
		if (request === "vscode") return "vscode-mock"
		return originalResolve.call(this, request, parent, isMain, options)
	}

	// 创建 vscode-mock 缓存项
	require.cache["vscode-mock"] = {
		id: "vscode-mock",
		filename: "vscode-mock",
		loaded: true,
		exports: this.vscode,
		children: [],
		paths: [],
		path: "",
		isPreloading: false,
		parent: null,
		require: require,
	} as NodeJS.Module

	// 加载扩展 bundle
	try {
		this.extensionModule = require(bundlePath) as ExtensionModule
	} catch (error) {
		Module._resolveFilename = originalResolve
		throw new Error(`Failed to load extension bundle: ${error}`)
	}

	// 恢复原始模块解析
	Module._resolveFilename = originalResolve

	// 激活扩展
	try {
		this.extensionAPI = await this.extensionModule.activate(this.vscode.context)
	} catch (error) {
		throw new Error(`Failed to activate extension: ${error}`)
	}

	// 设置消息监听器
	this.messageListener = (message: ExtensionMessage) => this.client.handleMessage(message)
	this.on("extensionWebviewMessage", this.messageListener)

	// 等待就绪（通过 markWebviewReady 设置）
	await pWaitFor(() => this.isReady, { interval: 100, timeout: 10_000 })
}

// 由扩展调用，标记 webview 准备就绪
public markWebviewReady(): void {
	this.isReady = true

	// 在发送 webviewDidLaunch 之前应用 CLI 设置
	setRuntimeConfigValues("roo-cline", this.initialSettings as Record<string, unknown>)
	this.sendToExtension({ type: "updateSettings", updatedSettings: this.initialSettings })

	// 触发扩展初始化
	this.sendToExtension({ type: "webviewDidLaunch" })
}
```

**关键方法调用**:

| 方法                    | 作用                            |
| ----------------------- | ------------------------------- |
| `setupQuietMode()`      | 抑制 console 输出，避免干扰 TUI |
| `new ExtensionClient()` | 创建扩展客户端，处理消息和状态  |
| `new OutputManager()`   | 管理 CLI 输出和流式输出         |
| `new PromptManager()`   | 处理用户输入提示                |
| `new AskDispatcher()`   | 分发处理各种 Ask 类型           |
| `setDebugLogEnabled()`  | 启用调试日志                    |
| `createVSCodeAPI()`     | 创建 VSCode API Mock            |

---

### 步骤 6: 任务执行

**文件**: [apps/cli/src/commands/cli/run.ts#L480-L745](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/commands/cli/run.ts)

根据配置，有三种执行模式：

#### 6.1 TUI 模式（交互式）

```typescript
if (isTuiEnabled) {
	try {
		const { render } = await import("ink")
		const { App } = await import("../../ui/App.js")

		render(
			createElement(App, {
				...extensionHostOptions,
				initialPrompt: prompt,
				initialTaskId: requestedCreateSessionId,
				initialSessionId: resolvedResumeSessionId,
				continueSession: false,
				version: VERSION,
				createExtensionHost: (opts: ExtensionHostOptions) => new ExtensionHost(opts),
			}),
			{ exitOnCtrlC: false },
		)
	} catch (error) {
		console.error("[CLI] Failed to start TUI:", error instanceof Error ? error.message : String(error))
		process.exit(1)
	}
}
```

#### 6.2 Print 模式（非交互式）

```typescript
} else {
	const useJsonOutput = outputFormat === "json" || outputFormat === "stream-json"
	const signalOnlyExit = flagOptions.signalOnlyExit

	extensionHostOptions.disableOutput = useJsonOutput

	const host = new ExtensionHost(extensionHostOptions)
	let streamRequestId: string | undefined
	let keepAliveInterval: NodeJS.Timeout | undefined
	let isShuttingDown = false
	let hostDisposed = false

	const jsonEmitter = useJsonOutput
		? new JsonEventEmitter({
				mode: outputFormat as "json" | "stream-json",
				requestIdProvider: () => streamRequestId,
			})
		: null

	// 设置信号处理
	process.on("SIGINT", onSigint)
	process.on("SIGTERM", onSigterm)
	process.on("uncaughtException", onUncaughtException)
	process.on("unhandledRejection", onUnhandledRejection)

	try {
    // 激活 ExtensionHost
		await host.activate()

		// Roo provider 模型预热
		if (extensionHostOptions.provider === "roo") {
			try {
				await warmRooModels(host)
			} catch (warmupError) {
				if (flagOptions.debug) {
					console.error(`[CLI] Warning: Roo model warmup failed`)
				}
			}
		}
  // 附加 JSON 发射器
		if (jsonEmitter) {
			jsonEmitter.attachToClient(host.client)
		}

		// 执行任务或恢复会话
		if (isResumeRequested) {
			await host.resumeTask(resolvedResumeSessionId!)
		} else {
			await host.runTask(prompt!, requestedCreateSessionId)
		}

		await disposeHost()
		// ... 清理和退出
	} catch (error) {
		// 错误处理
	}
}
```

#### 6.3 Stdin Stream 模式

```typescript
if (useStdinPromptStream) {
	if (!jsonEmitter || outputFormat !== "stream-json") {
		throw new Error("--stdin-prompt-stream requires --output-format=stream-json")
	}

	if (isResumeRequested) {
		await bootstrapResumeForStdinStream(host, resolvedResumeSessionId!)
	}

	await runStdinStreamMode({
		host,
		jsonEmitter,
		setStreamRequestId: (id) => {
			streamRequestId = id
		},
	})
}
```

**任务执行方法**:

| 方法                           | 作用                       |
| ------------------------------ | -------------------------- |
| `host.runTask(prompt, taskId)` | 创建新任务                 |
| `host.resumeTask(sessionId)`   | 恢复已有任务               |
| `warmRooModels(host)`          | 预热 Roo provider 模型列表 |

---

### 步骤 7: 输出处理

**文件**: [apps/cli/src/agent/output-manager.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/output-manager.ts) 和 [apps/cli/src/agent/json-event-emitter.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/json-event-emitter.ts)

#### 7.1 OutputManager

负责处理 CLI 文本输出，包括：

- 消息输出
- 流式输出跟踪
- 完成结果输出

#### 7.2 JsonEventEmitter

用于 `json` 和 `stream-json` 输出格式：

```typescript
const jsonEmitter = new JsonEventEmitter({
	mode: outputFormat as "json" | "stream-json",
	requestIdProvider: () => streamRequestId,
})

// 附加到 client
jsonEmitter.attachToClient(host.client)
```

输出事件类型包括：

- `text`: 文本内容
- `tool`: 工具调用
- `result`: 最终结果
- `error`: 错误信息
- `status`: 状态更新

---

### 步骤 8: 清理与退出

**文件**: [apps/cli/src/commands/cli/run.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/commands/cli/run.ts) 和 [apps/cli/src/agent/extension-host.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/extension-host.ts)

#### 8.1 Print 模式清理流程

```typescript
async function shutdown(signal: string, exitCode: number): Promise<void> {
	if (isShuttingDown) {
		return
	}

	isShuttingDown = true

	// 移除事件监听
	process.off("SIGINT", onSigint)
	process.off("SIGTERM", onSigterm)
	process.off("uncaughtException", onUncaughtException)
	process.off("unhandledRejection", onUnhandledRejection)
	clearKeepAliveInterval()

	await disposeHost()
	if (jsonEmitter) {
		await jsonEmitter.flush()
	}
	await flushStdout()
	process.exit(exitCode)
}

const disposeHost = async () => {
	if (hostDisposed) {
		return
	}
	hostDisposed = true
	jsonEmitter?.detach()
	await host.dispose()
}
```

#### 8.2 ExtensionHost 清理

```typescript
async dispose(): Promise<void> {
	// 清理 managers
	this.outputManager.clear()
	this.askDispatcher.clear()

	// 移除消息监听器
	if (this.messageListener) {
		this.off("extensionWebviewMessage", this.messageListener)
		this.messageListener = null
	}

	// 重置 client
	this.client.reset()

	// 停用扩展
	if (this.extensionModule?.deactivate) {
		try {
			await this.extensionModule.deactivate()
		} catch {
			// NO-OP
		}
	}

	// 清理引用
	this.vscode = null
	this.extensionModule = null
	this.extensionAPI = null

	// 清理全局变量
	delete (global as Record<string, unknown>).vscode
	delete (global as Record<string, unknown>).__extensionHost

	// 恢复控制台
	this.restoreConsole()

	// 清理 ephemeral 存储
	if (this.ephemeralStorageDir) {
		try {
			await fs.promises.rm(this.ephemeralStorageDir, { recursive: true, force: true })
			this.ephemeralStorageDir = null
		} catch {
			// NO-OP
		}
	}

	// 恢复之前的 CLI runtime 标记
	if (this.previousCliRuntimeEnv === undefined) {
		delete process.env.ROO_CLI_RUNTIME
	} else {
		process.env.ROO_CLI_RUNTIME = this.previousCliRuntimeEnv
	}
}
```

#### 8.3 Signal-only Exit 模式

当 `--signal-only-exit` 启用时，任务完成后不会自动退出，而是等待 SIGINT/SIGTERM 信号：

```typescript
const parkUntilSignal = async (reason: string): Promise<never> => {
	ensureKeepAliveInterval()

	if (!useJsonOutput) {
		console.error(`[CLI] ${reason} (--signal-only-exit active; waiting for SIGINT/SIGTERM).`)
	}

	await new Promise<void>(() => {}) // 永远等待
	throw new Error("unreachable")
}

// 任务完成后
if (signalOnlyExit) {
	await parkUntilSignal("Task loop completed")
}
```

---

## 四、关键组件说明

### ExtensionClient

**文件**: [apps/cli/src/agent/extension-client.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/extension-client.ts)

作为 agent 循环状态的单一数据源，负责：

- 消息处理和状态检测
- 任务完成检测
- 等待输入检测

### OutputManager

**文件**: [apps/cli/src/agent/output-manager.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/output-manager.ts)

处理所有 CLI 输出和流式输出：

- 使用 Observable 模式进行流跟踪
- 消息输出格式化
- 完成结果输出

### PromptManager

**文件**: [apps/cli/src/agent/prompt-manager.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/prompt-manager.ts)

处理所有用户输入收集：

- readline 输入
- yes/no 提示
- 定时提示

### AskDispatcher

**文件**: [apps/cli/src/agent/ask-dispatcher.ts](file:///d:/artificialIntelligenceProjects/Roo-Code-main/apps/cli/src/agent/ask-dispatcher.ts)

分发处理各种 Ask 类型：

- 使用类型守卫（isIdleAsk, isInteractiveAsk 等）
- 路由 asks 到适当的处理器

---

## 五、边界注意事项

### 参数互斥性

- `--create-with-session-id` 不能与 `--session-id`/`--continue` 同时使用
- `--session-id` 不能与 `--continue` 同时使用
- 恢复会话时不能同时提供 prompt
- `--stdin-prompt-stream` 需要 `--print` 和 `--output-format=stream-json`
- `--signal-only-exit` 需要 `--stdin-prompt-stream`
- `--stdin-prompt-stream` 需要 piped stdin（非 TTY）
- `--stdin-prompt-stream` 不能与 positional prompt 或 `--create-with-session-id` 一起使用

### 环境要求

- TUI 模式需要 stdin 和 stdout 都是 TTY
- `--stdin-prompt-stream` 需要非 TTY 的 stdin（管道输入）
- 工作区路径必须存在

### 认证要求

- Roo provider 需要有效的 Roo Code Cloud token 或 API key
- 其他 providers 需要对应的 API key（通过 `--api-key` 或环境变量）
- 自定义 provider 需要在配置中定义
