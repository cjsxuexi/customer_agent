# Claude Code CLI - 实现计划

## MVP 版本任务列表

### [x] Task 1: 项目初始化和基础架构搭建

- **优先级**: P0
- **依赖**: None
- **描述**:
    - 在 `apps/customer-cli` 目录下初始化 TypeScript + Node.js 项目
    - 配置 `package.json`、`tsconfig.json`、`tsup.config.ts`
    - 安装核心依赖：`ink`、`react`、`commander`、`@inkjs/ui`
    - 配置项目结构（参考 `apps/cli` 的目录组织）
- **复用当前系统**:
    - 复用 `packages/types` 中的类型定义（API 类型、CLI 类型等）
    - 复用 `packages/core` 中的核心逻辑（工具注册、消息处理等）
    - 复用 `packages/config-eslint` 和 `packages/config-typescript` 配置
- **新开发内容**:
    - `customer-cli` 的独立项目配置
    - 自定义的构建脚本和开发命令
- **验收标准**: MVP-AC-1
- **测试要求**:
    - `programmatic` TR-1.1: 项目能够成功构建 (`pnpm build` 无错误)
    - `human-judgment` TR-1.2: 项目结构清晰合理，与现有 `apps/cli` 保持一致

### [x] Task 2: 复用 custom-providers.json 配置管理

- **优先级**: P0
- **依赖**: Task 1
- **描述**:
    - **复用** `apps/cli/src/lib/storage/custom-provider-manager.ts` 的配置管理逻辑
    - **复用** `apps/cli/src/types/custom-provider.ts` 的类型定义
    - 实现 customer-cli 配置读取器，从 `C:\Users\PC\.roo\custom-providers.json` 读取配置
    - 支持读取 providers、globalApiKey 等现有配置
- **复用当前系统**:
    - 复用 `apps/cli/src/lib/storage/custom-provider-manager.ts` 的 `CustomProviderManager` 类
    - 复用 `apps/cli/src/types/custom-provider.ts` 的类型定义和验证函数
    - 复用配置缓存和单例模式
- **新开发内容**:
    - customer-cli 专属的配置读取接口封装
    - 配置错误处理和用户友好的错误提示
- **验收标准**: MVP-AC-2, MVP-AC-6
- **测试要求**:
    - `programmatic` TR-2.1: 能够正确读取 `custom-providers.json` 配置
    - `programmatic` TR-2.2: 支持环境变量展开（如 `${SILICONFLOW_API_KEY}`）
    - `programmatic` TR-2.3: 配置验证和错误处理正常

### [x] Task 3: 扩展 custom-providers.json 支持 Customer-CLI 专属配置

- **优先级**: P0
- **依赖**: Task 2
- **描述**:
    - **扩展** `custom-providers.json` 的 schema，添加 `customerCli` 字段
    - 支持配置项：
        - `defaultProvider`: 默认 AI 提供商
        - `defaultModel`: 默认模型
        - `cliOptions`: CLI 默认选项（如默认模式、工作区路径等）
        - `uiPreferences`: UI 偏好设置（如主题、颜色方案等）
        - `sessionDefaults`: 会话默认设置
    - 更新类型定义和验证函数
- **复用当前系统**:
    - 复用 `apps/cli/src/types/custom-provider.ts` 的验证逻辑
    - 复用版本管理机制
- **新开发内容**:
    - 扩展 `CustomProvidersConfig` 接口，添加 `customerCli` 字段
    - 新增 `CustomerCliConfig` 类型定义
    - 更新验证函数 `validateCustomProvidersConfig` 支持新字段
    - 实现配置合并逻辑（CLI 参数 > 配置文件 > 默认值）
- **验收标准**: MVP-AC-6
- **测试要求**:
    - `programmatic` TR-3.1: 能够读取和解析 customer-cli 专属配置
    - `programmatic` TR-3.2: 配置合并逻辑正确（优先级正确）
    - `programmatic` TR-3.3: 向后兼容，旧版配置文件仍能正常使用

### [x] Task 4: 命令行界面实现（集成配置系统）

- **优先级**: P0
- **依赖**: Task 2, Task 3
- **描述**:
    - 使用 `commander` 实现命令行参数解析
    - 实现基础命令：`run`（启动交互式会话）、`auth`（认证管理）
    - 配置命令行选项：`--provider`、`--model`、`--workspace` 等
    - **从 `custom-providers.json` 读取默认值**
- **复用当前系统**:
    - 复用 `apps/cli/src/commands/cli/run.ts` 的命令解析逻辑
    - 复用 `apps/cli/src/lib/utils/provider.ts` 的提供商工具函数
- **新开发内容**:
    - 简化版的命令行入口（去除 VS Code 扩展相关的复杂逻辑）
    - 针对 Windows CMD 的命令行参数处理优化
    - 配置优先级处理：CLI 参数 > 配置文件 > 环境变量 > 默认值
- **验收标准**: MVP-AC-1, MVP-AC-6
- **测试要求**:
    - `programmatic` TR-4.1: 命令行参数解析正确（测试各种参数组合）
    - `programmatic` TR-4.2: 配置优先级正确
    - `human-judgment` TR-4.3: 命令行界面友好易用，帮助信息完整

### [x] Task 5: 终端用户界面（TUI）实现

- **优先级**: P0
- **依赖**: Task 4
- **描述**:
    - 使用 `ink` 实现交互式终端界面
    - 实现基础组件：输入框、消息显示区域、状态栏
    - 实现会话管理界面（创建、切换、显示历史）
    - **从配置读取 UI 偏好设置**
- **复用当前系统**:
    - 复用 `apps/cli/src/ui/App.tsx` 的 Ink 应用结构
    - 复用 `apps/cli/src/ui/components/` 中的基础组件（Header、LoadingText 等）
    - 复用 `apps/cli/src/ui/hooks/` 中的自定义 Hooks
    - 复用 `apps/cli/src/ui/theme.ts` 的主题配置
- **新开发内容**:
    - 简化版的 TUI 布局（去除 VS Code 扩展相关的复杂交互）
    - 针对 Windows CMD 的显示优化（处理 CMD 的字符编码和颜色支持）
    - 从配置应用 UI 偏好（主题、颜色等）
- **验收标准**: MVP-AC-1
- **测试要求**:
    - `programmatic` TR-5.1: 界面能够正确渲染（使用 `ink-testing-library` 测试）
    - `human-judgment` TR-5.2: 界面响应迅速，用户体验良好

### [x] Task 6: AI 模型集成（基于 custom-providers.json）

- **优先级**: P0
- **依赖**: Task 2, Task 5
- **描述**:
    - 实现 AI API 的调用逻辑（支持 OpenAI 和 Anthropic 格式）
    - **从 `custom-providers.json` 读取 API 配置**（baseUrl、apiKey、model 等）
    - 支持自定义提供商（如 siliconflow、deepseek 等）
    - 实现流式响应处理
- **复用当前系统**:
    - 复用 `src/api/providers/` 中的提供商实现
    - 复用 `src/api/transform/` 中的数据转换逻辑
    - 复用 `apps/cli/src/lib/auth/` 的认证管理逻辑
- **新开发内容**:
    - 独立的 API 客户端（不依赖 VS Code 扩展的上下文）
    - 基于 `custom-providers.json` 的配置驱动 API 调用
    - 简化的配置管理（针对 CLI 场景优化）
- **验收标准**: MVP-AC-2
- **测试要求**:
    - `programmatic` TR-6.1: API 调用成功（使用 mock 测试）
    - `programmatic` TR-6.2: 配置加载正确（测试各种配置来源的优先级）
    - `programmatic` TR-6.3: 支持自定义提供商配置

### [x] Task 7: 基础代码生成功能

- **优先级**: P1
- **依赖**: Task 6
- **描述**:
    - 实现代码生成的核心逻辑（构建提示词、调用 API、解析响应）
    - 支持 TypeScript/JavaScript 代码生成
    - 实现代码输出格式化
- **复用当前系统**:
    - 复用 `src/core/prompts/system.ts` 的系统提示词模板
    - 复用 `src/core/tools/` 中的工具定义和提示词
    - 复用 `src/core/task/Task.ts` 的任务处理逻辑（简化版）
- **新开发内容**:
    - 简化的代码生成流程（针对 CLI 场景优化）
    - 代码输出格式化和语法高亮（使用 `ink` 的样式）
- **验收标准**: MVP-AC-3
- **测试要求**:
    - `human-judgment` TR-7.1: 生成的代码质量高，符合要求
    - `human-judgment` TR-7.2: 代码输出格式清晰，易于阅读

### [x] Task 8: 基础代码解释功能

- **优先级**: P1
- **依赖**: Task 6
- **描述**:
    - 实现代码解释的核心逻辑（构建提示词、调用 API、解析响应）
    - 支持代码片段分析
    - 实现解释结果的格式化输出
- **复用当前系统**:
    - 复用 `src/core/prompts/system.ts` 的系统提示词模板
    - 复用 `src/core/tools/ReadFileTool.ts` 的文件读取逻辑
- **新开发内容**:
    - 简化的代码解释流程（针对 CLI 场景优化）
    - 解释结果的格式化输出（使用 `ink` 的样式）
- **验收标准**: MVP-AC-4
- **测试要求**:
    - `human-judgment` TR-8.1: 解释清晰准确，易于理解
    - `human-judgment` TR-8.2: 输出格式清晰，重点突出

### [x] Task 9: 基础会话管理

- **优先级**: P1
- **依赖**: Task 5
- **描述**:
    - 实现会话创建和恢复逻辑
    - 实现会话历史存储（使用本地文件系统，路径可配置）
    - 实现会话列表和切换功能
    - **从配置读取会话默认设置**
- **复用当前系统**:
    - 复用 `apps/cli/src/lib/storage/history.ts` 的历史存储逻辑
    - 复用 `apps/cli/src/lib/task-history/` 的任务历史管理
    - 复用 `apps/cli/src/agent/state-store.ts` 的状态存储逻辑
- **新开发内容**:
    - 简化的会话管理（针对 CLI 场景优化）
    - 会话数据的持久化存储格式定义
    - 从 `custom-providers.json` 读取会话默认配置
- **验收标准**: MVP-AC-5
- **测试要求**:
    - `programmatic` TR-9.1: 会话能够正确保存和恢复
    - `programmatic` TR-9.2: 会话数据持久化成功，无数据丢失

### [x] Task 10: Windows CMD 兼容性优化

- **优先级**: P1
- **依赖**: Task 5
- **描述**:
    - 优化 Windows CMD 中的显示效果（处理字符编码、颜色支持）
    - 处理 CMD 特有的命令行行为（如路径分隔符、环境变量）
    - 确保在 CMD 中运行稳定
- **复用当前系统**:
    - 复用 `apps/cli/src/lib/utils/shell.ts` 的 shell 工具函数
    - 复用 `apps/cli/src/lib/utils/path.ts` 的路径处理逻辑
- **新开发内容**:
    - Windows CMD 特有的兼容性处理
    - CMD 颜色支持和字符编码优化
- **验收标准**: MVP-AC-1
- **测试要求**:
    - `human-judgment` TR-10.1: 在 CMD 中运行正常，无显示异常
    - `human-judgment` TR-10.2: 界面显示正确，颜色渲染正常

### [x] Task 11: MVP 版本测试和文档

- **优先级**: P2
- **依赖**: Task 1-10
- **描述**:
    - 编写 MVP 版本的测试用例（单元测试、集成测试）
    - 编写使用文档（README、使用指南）
    - 提供示例和教程
    - 文档中包含 `custom-providers.json` 配置说明
- **复用当前系统**:
    - 复用 `apps/cli/vitest.config.ts` 的测试配置
    - 复用 `apps/cli/src/__tests__/` 的测试用例结构
- **新开发内容**:
    - MVP 版本的测试用例
    - 使用文档和示例
    - `custom-providers.json` 配置示例和说明
- **验收标准**: MVP-AC-1, MVP-AC-2, MVP-AC-3, MVP-AC-4, MVP-AC-5, MVP-AC-6
- **测试要求**:
    - `programmatic` TR-11.1: 测试用例通过（覆盖率 > 80%）
    - `human-judgment` TR-11.2: 文档完整清晰，易于理解

## 完整版本任务列表（第二阶段）

### [ ] Task 12: 扩展 AI 模型支持

- **优先级**: P1
- **依赖**: Task 6
- **描述**:
    - 支持更多模型提供商
    - 支持动态切换提供商
- **复用当前系统**:
    - 复用 `src/api/providers/` 中的各种提供商实现
    - 复用 `src/api/index.ts` 的提供商注册逻辑
- **新开发内容**:
    - 扩展的模型提供商配置
- **验收标准**: FR-7

### [ ] Task 13: 高级代码生成功能

- **优先级**: P1
- **依赖**: Task 7
- **描述**:
    - 支持多种编程语言（Python、Java、Go 等）
    - 支持代码优化和重构建议
    - 支持代码模板
- **复用当前系统**:
    - 复用 `src/core/tools/` 中的工具定义
    - 复用 `src/core/prompts/` 中的提示词模板
- **新开发内容**:
    - 多语言支持的代码生成逻辑
    - 代码优化和重构的提示词模板
- **验收标准**: FR-8

### [ ] Task 14: 高级代码解释功能

- **优先级**: P1
- **依赖**: Task 8
- **描述**:
    - 提供代码文档生成
    - 支持代码复杂度分析
    - 支持代码依赖分析
- **复用当前系统**:
    - 复用 `src/core/tools/` 中的工具定义
- **新开发内容**:
    - 代码复杂度分析逻辑
    - 代码依赖分析逻辑
- **验收标准**: FR-9

### [ ] Task 15: 代码调试功能

- **优先级**: P1
- **依赖**: Task 7, Task 8
- **描述**:
    - 识别代码中的错误和问题
    - 提供修复建议
    - 支持单元测试生成
- **复用当前系统**:
    - 复用 `src/core/tools/ExecuteCommandTool.ts` 的命令执行逻辑
- **新开发内容**:
    - 代码错误识别逻辑
    - 修复建议生成逻辑
    - 单元测试生成逻辑
- **验收标准**: FR-10

### [ ] Task 16: 高级会话管理

- **优先级**: P2
- **依赖**: Task 9
- **描述**:
    - 支持会话导出和导入
    - 支持会话搜索和过滤
    - 支持会话标签和分类
- **复用当前系统**:
    - 复用 `apps/cli/src/lib/storage/` 的存储逻辑
- **新开发内容**:
    - 会话导出和导入功能
    - 会话搜索和过滤功能
- **验收标准**: FR-11

### [ ] Task 17: 完整版本测试和文档

- **优先级**: P2
- **依赖**: Task 12-16
- **描述**:
    - 编写完整版本的测试用例
    - 更新使用文档
    - 提供高级功能示例
- **复用当前系统**:
    - 复用现有的测试配置和结构
- **新开发内容**:
    - 完整版本的测试用例
    - 更新后的使用文档
- **验收标准**: FR-7, FR-8, FR-9, FR-10, FR-11

# Task Dependencies

- Task 2 (复用 custom-providers.json) 无依赖，可与 Task 1 并行
- Task 3 (扩展配置) 依赖 Task 2
- Task 4 (命令行界面) 依赖 Task 2, Task 3
- Task 5 (TUI) 依赖 Task 4
- Task 6 (AI 集成) 依赖 Task 2, Task 5
- Task 7 (代码生成) 依赖 Task 6
- Task 8 (代码解释) 依赖 Task 6
- Task 9 (会话管理) 依赖 Task 5
- Task 10 (CMD 兼容性) 依赖 Task 5
- Task 11 (测试和文档) 依赖 Task 1-10
