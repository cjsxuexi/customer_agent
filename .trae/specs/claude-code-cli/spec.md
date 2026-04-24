# Claude Code CLI - 产品需求文档

## 概述

- **摘要**：基于 TypeScript + Node.js + Ink 实现一套类似 Claude Code 的命令行系统，在 Windows 中通过 CMD 启动，提供智能代码助手功能。
- **目的**：为开发者提供一个轻量级、高效的命令行代码助手，支持代码生成、解释、调试等功能。
- **目标用户**：需要在命令行环境中使用 AI 辅助编码的开发者。

## 目标

- 实现一个基于 TypeScript + Node.js + Ink 的命令行代码助手
- 支持类似 Claude Code 的核心功能，包括代码生成、解释、调试等
- 提供交互式终端用户界面，支持命令行操作
- 支持在 Windows CMD 中启动和运行
- 复用现有系统的 `C:\Users\PC\.roo\custom-providers.json` 配置管理 AI 提供商和启动参数

## 非目标（超出范围）

- 不实现图形用户界面
- 不集成到 IDE 中
- 不支持实时协作功能
- 不包含复杂的项目管理功能
- **不独立管理配置文件**，统一使用现有系统的 `custom-providers.json`

## 背景与上下文

- 基于 Roo Code 项目的现有架构和功能
- 参考 Claude Code 的核心功能和用户体验
- 利用 Ink 库实现终端中的交互式用户界面
- 针对 Windows CMD 环境进行优化
- **复用现有系统的配置管理机制**：`custom-providers.json` 已支持 providers 配置，需要扩展支持 customer-cli 的启动参数配置

## 功能需求

### MVP 版本（第一阶段）

#### MVP-FR-1：命令行启动和交互功能

- 支持通过 Windows CMD 启动
- 提供交互式终端用户界面
- 支持命令行参数和选项

#### MVP-FR-2：AI 模型集成（基于 custom-providers.json）

- **复用** `C:\Users\PC\.roo\custom-providers.json` 管理 AI 提供商配置
- 支持从配置文件中读取 provider、model、apiKey 等参数
- 支持自定义提供商（如 siliconflow、deepseek 等）
- 支持全局 API Key 和按提供商设置的 API Key

#### MVP-FR-3：基础代码生成功能

- 根据自然语言描述生成代码
- 支持 TypeScript/JavaScript

#### MVP-FR-4：基础代码解释功能

- 解释现有代码的功能和逻辑
- 支持代码片段分析

#### MVP-FR-5：基础会话管理

- 支持创建和恢复会话
- 保存会话历史

#### MVP-FR-6：Customer-CLI 启动参数配置（新增）

- **扩展** `custom-providers.json` 支持 customer-cli 专属的启动参数配置
- 支持配置项：
    - `cliOptions`: 默认 CLI 选项（如默认模式、默认工作区等）
    - `uiPreferences`: UI 偏好设置（如主题、颜色等）
    - `sessionDefaults`: 会话默认设置
- 新增配置通过 `custom-providers.json` 的扩展字段管理，保持配置统一

### 完整版本（第二阶段）

#### FR-7：扩展 AI 模型支持

- 支持更多模型提供商
- 支持动态切换提供商

#### FR-8：高级代码生成功能

- 支持多种编程语言
- 支持代码优化和重构建议
- 支持代码模板

#### FR-9：高级代码解释功能

- 提供代码文档生成
- 支持代码复杂度分析
- 支持代码依赖分析

#### FR-10：代码调试功能

- 识别代码中的错误和问题
- 提供修复建议
- 支持单元测试生成

#### FR-11：高级会话管理

- 支持会话导出和导入
- 支持会话搜索和过滤

## 非功能需求

- **NFR-1**：性能要求

    - 启动时间不超过 3 秒
    - 响应时间不超过 5 秒（不包括 AI 模型响应时间）
    - 内存占用不超过 200MB

- **NFR-2**：可靠性

    - 支持网络错误重试
    - 优雅处理 API 限制和错误
    - 提供详细的错误信息

- **NFR-3**：可用性

    - 提供清晰的命令行帮助
    - **配置统一存储在** `C:\Users\PC\.roo\custom-providers.json`，便于管理
    - 提供详细的文档

- **NFR-4**：安全性
    - 安全存储 API 密钥（支持环境变量引用）
    - 支持 HTTPS 连接
    - 不记录敏感信息

## 约束

- **技术**：TypeScript + Node.js + Ink
- **平台**：Windows CMD
- **依赖**：AI 模型 API（需要用户提供 API 密钥）
- **配置**：统一使用 `C:\Users\PC\.roo\custom-providers.json`

## 假设

- 用户拥有有效的 AI 模型 API 密钥
- 用户的 Windows 系统已安装 Node.js
- 用户具备基本的命令行操作知识
- 用户已配置 `C:\Users\PC\.roo\custom-providers.json` 或使用默认配置

## 验收标准

### MVP-AC-1：命令行启动

- **给定**：用户在 Windows CMD 中输入启动命令
- **当**：用户按下回车键
- **然后**：系统启动并显示交互式界面
- **验证**：`human-judgment`

### MVP-AC-2：AI 模型集成（基于 custom-providers.json）

- **给定**：用户在 `custom-providers.json` 中配置了有效的 provider
- **当**：用户发送请求到 AI 模型
- **然后**：系统成功从配置中读取参数并调用 API 返回结果
- **验证**：`programmatic`

### MVP-AC-3：基础代码生成

- **给定**：用户提供了代码生成的自然语言描述
- **当**：系统处理请求并调用 AI 模型
- **然后**：系统返回符合要求的代码
- **验证**：`human-judgment`

### MVP-AC-4：基础代码解释

- **给定**：用户提供了代码片段
- **当**：系统处理请求并调用 AI 模型
- **然后**：系统返回代码的详细解释
- **验证**：`human-judgment`

### MVP-AC-5：基础会话管理

- **给定**：用户创建了一个新会话
- **当**：用户关闭并重新启动系统
- **然后**：系统能够恢复之前的会话
- **验证**：`programmatic`

### MVP-AC-6：配置统一管理

- **给定**：用户在 `C:\Users\PC\.roo\custom-providers.json` 中配置了 customer-cli 参数
- **当**：用户启动 customer-cli
- **然后**：系统正确读取并应用配置
- **验证**：`programmatic`

## 已解决的问题

- [x] 如何扩展 `custom-providers.json` 以支持 customer-cli 专属配置
    - **解决方案**: 在 `custom-providers.json` 中添加 `customerCli` 字段，包含 `defaultProvider`、`defaultModel`、`cliOptions`、`uiPreferences`、`sessionDefaults` 等配置项
    - **实现文件**: `src/lib/config/custom-provider-manager.ts`
- [x] 如何处理不同 AI 模型的 API 差异
    - **解决方案**: 支持 `openai` 和 `anthropic` 两种 API 格式，通过 `format` 字段区分
    - **实现文件**: `src/lib/ai/provider.ts`
- [x] 如何优化 Windows CMD 中的用户体验
    - **解决方案**: 针对 CMD 环境优化显示效果，处理字符编码和颜色支持
    - **实现文件**: `src/lib/utils/windows-compat.ts`
- [x] 如何实现会话数据的持久化存储
    - **解决方案**: 使用 JSON 文件存储会话数据，支持创建、恢复、删除会话
    - **实现文件**: `src/lib/storage/session.ts`
- [x] 如何处理 API 速率限制和配额
    - **解决方案**: 添加详细的 HTTP 错误处理（401、403、404、429），提供用户友好的错误提示
    - **实现文件**: `src/lib/ai/provider.ts`

## 未解决的问题

- [ ] 支持更多模型提供商的动态切换
- [ ] 实现代码调试和单元测试生成功能
- [ ] 支持会话导出和导入
