# Customer CLI

一个基于 TypeScript + Node.js + Ink 的命令行 AI 编程助手，类似于 Claude Code，支持在 Windows CMD 中启动。

## 功能特性

### MVP 版本功能

- **命令行启动**: 支持通过 Windows CMD 启动交互式会话
- **AI 模型集成**: 基于 `custom-providers.json` 配置管理 AI 提供商，支持 Anthropic 和 OpenAI 格式 API
- **基础代码生成**: 根据自然语言描述生成 TypeScript/JavaScript 代码
- **基础代码解释**: 解释现有代码的功能和逻辑
- **会话管理**: 支持创建、恢复和保存会话历史
- **Windows CMD 兼容**: 针对 Windows CMD 环境进行优化
- **统一配置管理**: 复用 `~/.roo/custom-providers.json` 配置文件

## 安装

### 前置要求

- Node.js 20.x 或更高版本
- pnpm 10.x 或更高版本
- AI 提供商 API 密钥（支持 Anthropic、OpenAI 或自定义提供商如 SiliconFlow、DeepSeek 等）

### 安装步骤

1. 克隆仓库并安装依赖:

```bash
pnpm install
```

2. 构建项目:

```bash
cd apps/customer-cli
pnpm build
```

3. 链接到全局（可选）:

```bash
pnpm link --global
```

## 配置

### 配置文件

Customer CLI 使用 `~/.roo/custom-providers.json` 统一管理配置，与 Roo Code CLI 共享配置：

```json
{
	"version": "1.0",
	"globalApiKey": "${SILICONFLOW_API_KEY}",
	"providers": [
		{
			"id": "siliconflow",
			"name": "SiliconFlow",
			"format": "openai",
			"baseUrl": "https://api.siliconflow.cn/v1",
			"apiKey": "${SILICONFLOW_API_KEY}",
			"defaultModel": "deepseek-ai/DeepSeek-V2.5"
		},
		{
			"id": "anthropic",
			"name": "Anthropic",
			"format": "anthropic",
			"baseUrl": "https://api.anthropic.com",
			"apiKey": "${ANTHROPIC_API_KEY}",
			"defaultModel": "claude-3-sonnet-20240229"
		}
	],
	"customerCli": {
		"defaultProvider": "siliconflow",
		"defaultModel": "deepseek-ai/DeepSeek-V2.5",
		"cliOptions": {
			"mode": "code",
			"workspace": ".",
			"exitOnComplete": false
		},
		"uiPreferences": {
			"theme": "dark",
			"animations": true
		},
		"sessionDefaults": {
			"savePath": "~/.roo/sessions",
			"maxHistory": 100,
			"autoSave": true
		}
	}
}
```

### 配置说明

- **globalApiKey**: 全局 API 密钥，支持环境变量 `${ENV_VAR_NAME}` 语法
- **providers**: AI 提供商列表
    - `id`: 提供商标识符
    - `name`: 显示名称
    - `format`: API 格式（`openai` 或 `anthropic`）
    - `baseUrl`: API 基础 URL
    - `apiKey`: API 密钥（可选，可使用 globalApiKey）
    - `defaultModel`: 默认模型
- **customerCli**: Customer CLI 专属配置（可选）
    - `defaultProvider`: 默认 AI 提供商
    - `defaultModel`: 默认模型
    - `cliOptions`: CLI 默认选项
    - `uiPreferences`: UI 偏好设置
    - `sessionDefaults`: 会话默认设置

### 环境变量

支持的环境变量：

- `ANTHROPIC_API_KEY`: Anthropic API 密钥
- `OPENAI_API_KEY`: OpenAI API 密钥
- `SILICONFLOW_API_KEY`: SiliconFlow API 密钥
- `{PROVIDER}_API_KEY`: 其他提供商的 API 密钥

## 使用方法

### 启动交互式会话

```bash
# 使用配置文件的默认设置启动
ccode

# 指定提供商和模型
ccode --provider siliconflow --model deepseek-ai/DeepSeek-V2.5

# 指定 API 密钥（覆盖配置文件）
ccode --api-key YOUR_API_KEY

# 指定工作目录
ccode --workspace ./my-project

# 指定模式（code, architect, ask, debug）
ccode --mode code

# 恢复之前的会话
ccode --session SESSION_ID

# 打印模式（非交互式，执行单个命令后退出）
ccode "创建一个 TypeScript 函数来验证电子邮件地址" --print
```

### 直接执行模式

```bash
# 生成代码
ccode "创建一个函数来计算斐波那契数列" --print

# 解释代码
ccode "解释这段代码: function fib(n) { return n <= 1 ? n : fib(n-1) + fib(n-2); }" --print --mode explain
```

### 认证管理

```bash
# 查看认证状态
ccode auth status

# 登录（设置 API 密钥）
ccode auth login --provider siliconflow --api-key YOUR_API_KEY

# 查看可用提供商
ccode config list-providers

# 验证配置
ccode config validate

# 查看当前配置
ccode config show

# 登出
ccode auth logout
```

### 会话管理

```bash
# 列出所有会话
ccode session list

# 查看会话详情
ccode session show SESSION_ID

# 删除会话
ccode session delete SESSION_ID
```

### 交互式命令

在交互式会话中，你可以：

- **生成代码**: 直接描述你需要的代码，例如 "创建一个 TypeScript 函数来验证电子邮件地址"
- **解释代码**: 粘贴代码片段，AI 会解释其功能和逻辑
- **会话管理**: 会话会自动保存，下次启动时可以恢复

### 键盘快捷键

- `Enter`: 发送消息
- `Escape`: 退出程序

## 配置优先级

配置按以下优先级合并（高优先级覆盖低优先级）：

1. **CLI 参数**: `--provider`, `--model`, `--api-key` 等
2. **配置文件**: `~/.roo/custom-providers.json` 中的 `customerCli` 配置
3. **Provider 配置**: `~/.roo/custom-providers.json` 中的 providers 配置
4. **环境变量**: `ANTHROPIC_API_KEY`, `SILICONFLOW_API_KEY` 等
5. **默认值**: 内置默认值

## 项目结构

```
apps/customer-cli/
├── src/
│   ├── commands/          # CLI 命令实现
│   │   ├── run.ts         # 运行命令
│   │   ├── auth.ts        # 认证命令
│   │   ├── config.ts      # 配置命令
│   │   └── session.ts     # 会话命令
│   ├── lib/
│   │   ├── ai/            # AI 相关功能
│   │   │   ├── provider.ts       # AI Provider
│   │   │   ├── code-generator.ts # 代码生成
│   │   │   └── code-explainer.ts # 代码解释
│   │   ├── config/        # 配置管理（复用 custom-providers.json）
│   │   │   ├── custom-provider-manager.ts  # 配置管理器
│   │   │   └── index.ts    # 配置接口
│   │   ├── storage/       # 存储管理
│   │   │   ├── session.ts  # 会话管理
│   │   │   └── config.ts   # 配置存储
│   │   └── utils/         # 工具函数
│   │       ├── platform.ts       # 平台检测
│   │       └── windows-compat.ts # Windows 兼容性
│   ├── ui/                # TUI 界面组件
│   │   ├── components/    # UI 组件
│   │   ├── stores/        # 状态管理
│   │   └── App.tsx        # 主应用组件
│   ├── types/             # 类型定义
│   └── index.ts           # 入口文件
├── package.json
├── tsconfig.json
└── README.md
```

## 开发

### 开发模式

```bash
pnpm dev
```

### 运行测试

```bash
pnpm test
```

### 代码检查

```bash
pnpm lint
pnpm check-types
```

### 构建

```bash
pnpm build
```

## 技术栈

- **TypeScript**: 类型安全的 JavaScript 超集
- **Node.js**: JavaScript 运行时
- **Ink**: React for CLI - 构建交互式终端界面
- **Commander**: CLI 参数解析
- **Zustand**: 状态管理
- **Anthropic SDK**: Anthropic Claude API 客户端

## 复用的 Roo Code 组件

本项目复用了 Roo Code 的以下组件：

- `@roo-code/types`: 类型定义
- `@roo-code/core`: 核心逻辑
- `apps/cli/src/lib/storage/custom-provider-manager.ts`: 配置管理逻辑参考
- `apps/cli/src/types/custom-provider.ts`: 类型定义参考

## Windows CMD 兼容性

针对 Windows CMD 环境进行了以下优化：

- 检测 CMD vs PowerShell
- Unicode 字符处理
- 颜色支持检测
- 简化的边框样式

## 许可证

Apache 2.0
