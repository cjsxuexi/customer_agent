# Context 模块测试指南

本文档详细说明 Context 管理模块的 56 个测试用例，帮助你理解每个测试的目的和调试要点。

## 测试文件结构

| 文件                      | 测试数量  | 测试内容                        |
| ------------------------- | --------- | ------------------------------- |
| `context-manager.test.ts` | 19 个     | ContextManager 类的核心功能     |
| `token-counter.test.ts`   | 26 个     | TokenCounter 类和编码器工具函数 |
| `truncation.test.ts`      | 11 个     | 消息截断相关功能                |
| **总计**                  | **56 个** |                                 |

---

## 1. context-manager.test.ts (19 个测试)

测试 [ContextManager](../context-manager.ts) 类的核心功能。

### 1.1 constructor (2 个测试)

| 测试名                                        | 目的                       | 断点建议                               |
| --------------------------------------------- | -------------------------- | -------------------------------------- |
| `should use default config when not provided` | 验证不传配置时使用默认配置 | `context-manager.ts:28` - 构造函数开始 |
| `should use provided config`                  | 验证传入的配置被正确应用   | `context-manager.ts:32` - 配置合并逻辑 |

**调试要点**：

- 检查 `defaultConfig` 的默认值
- 验证 `customConfig` 如何与默认配置合并

---

### 1.2 setConfig (2 个测试)

| 测试名                              | 目的                   | 断点建议                                 |
| ----------------------------------- | ---------------------- | ---------------------------------------- |
| `should update config`              | 验证配置更新功能       | `context-manager.ts:45` - setConfig 方法 |
| `should merge with existing config` | 验证配置是合并而非替换 | `context-manager.ts:47` - 合并逻辑       |

**调试要点**：

- 观察 `this.config` 的变化
- 验证未指定的配置项是否保留原值

---

### 1.3 getStats (3 个测试)

| 测试名                                     | 目的               | 断点建议                                        |
| ------------------------------------------ | ------------------ | ----------------------------------------------- |
| `should return stats for empty messages`   | 空消息数组的统计   | `context-manager.ts:147` - getStats 开始        |
| `should count visible and hidden messages` | 统计可见和隐藏消息 | `context-manager.ts:149-150` - 消息过滤         |
| `should calculate usage percentage`        | 计算使用率百分比   | `context-manager.ts:154` - usagePercentage 计算 |

**调试要点**：

- 检查 `visibleMessages` 和 `truncatedMessages` 的过滤结果
- 验证 `usagePercentage` 计算公式：`(visibleTokens / contextWindow) * 100`

---

### 1.4 shouldTruncate (3 个测试)

| 测试名                                     | 目的                 | 断点建议                               |
| ------------------------------------------ | -------------------- | -------------------------------------- |
| `should return false when disabled`        | 禁用时返回 false     | `context-manager.ts:82` - enabled 检查 |
| `should return true when over threshold`   | 超过阈值时返回 true  | `context-manager.ts:86` - 阈值计算     |
| `should return false when under threshold` | 低于阈值时返回 false | `context-manager.ts:86` - 阈值比较     |

**调试要点**：

- 阈值计算公式：`threshold = contextWindow * (1 - bufferPercentage)`
- 例如：10000 \* (1 - 0.1) = 9000

---

### 1.5 truncate (2 个测试)

| 测试名                                                       | 目的                 | 断点建议                                 |
| ------------------------------------------------------------ | -------------------- | ---------------------------------------- |
| `should truncate messages when exceeding maxHistoryMessages` | 超过最大消息数时截断 | `context-manager.ts:103` - truncate 方法 |
| `should not truncate when under maxHistoryMessages`          | 未超过时不截断       | `context-manager.ts:105` - 条件判断      |

**调试要点**：

- 观察 `maxHistoryMessages` 默认值为 50
- 检查 `truncationResult` 的返回值结构

---

### 1.6 addMessage (2 个测试)

| 测试名                                     | 目的                 | 断点建议                                   |
| ------------------------------------------ | -------------------- | ------------------------------------------ |
| `should add message to array`              | 正常添加消息         | `context-manager.ts:123` - addMessage 方法 |
| `should not truncate when under threshold` | 低于阈值时不触发截断 | `context-manager.ts:127` - 截断判断        |

**调试要点**：

- 验证消息如何被添加到数组
- 检查添加后是否触发自动截断

---

### 1.7 getMessagesForApi (1 个测试)

| 测试名                                             | 目的               | 断点建议                                          |
| -------------------------------------------------- | ------------------ | ------------------------------------------------- |
| `should filter out truncated messages and markers` | 过滤隐藏消息和标记 | `context-manager.ts:167` - getMessagesForApi 方法 |

**调试要点**：

- 验证过滤条件：`!m.truncationParent && !m.isTruncationMarker`

---

### 1.8 setModel (2 个测试)

| 测试名                                   | 目的                 | 断点建议                                |
| ---------------------------------------- | -------------------- | --------------------------------------- |
| `should update model and context window` | 更新模型和上下文窗口 | `context-manager.ts:58` - setModel 方法 |
| `should update encoder for new model`    | 为新模型更新编码器   | `context-manager.ts:60` - 编码器更新    |

**调试要点**：

- 检查 `contextWindow` 是否正确更新
- 验证编码器是否根据模型自动推断

---

### 1.9 token counting (2 个测试)

| 测试名                           | 目的                  | 断点建议                                       |
| -------------------------------- | --------------------- | ---------------------------------------------- |
| `should count message tokens`    | 单条消息的 token 计数 | `context-manager.ts:187` - countMessageTokens  |
| `should count multiple messages` | 多条消息的 token 计数 | `context-manager.ts:191` - countMessagesTokens |

**调试要点**：

- 观察 TokenCounter 如何计算 token
- 检查缓存机制是否生效

---

## 2. token-counter.test.ts (26 个测试)

测试 [TokenCounter](../token-counter.ts) 类和编码器工具函数。

### 2.1 TokenCounter.countTokens (4 个测试)

| 测试名                                | 目的             | 断点建议                                 |
| ------------------------------------- | ---------------- | ---------------------------------------- |
| `should return 0 for empty string`    | 空字符串返回 0   | `token-counter.ts:42` - countTokens 方法 |
| `should count tokens for simple text` | 简单文本计数     | `token-counter.ts:44` - 编码器调用       |
| `should count tokens for longer text` | 长文本计数       | `token-counter.ts:44` - 编码逻辑         |
| `should be consistent for same text`  | 相同文本结果一致 | `token-counter.ts:48` - 缓存检查         |

**调试要点**：

- 观察 `encoder.encode(text)` 的返回值
- 验证缓存机制：`this.cache.get(text)`

---

### 2.2 TokenCounter.countMessageTokens (2 个测试)

| 测试名                                      | 目的                  | 断点建议                                   |
| ------------------------------------------- | --------------------- | ------------------------------------------ |
| `should count tokens for string content`    | 消息内容计数          | `token-counter.ts:62` - countMessageTokens |
| `should use cached tokenCount if available` | 使用缓存的 tokenCount | `token-counter.ts:64` - 缓存优先逻辑       |

**调试要点**：

- 检查 `message.tokenCount` 是否存在
- 验证缓存优先于重新计算

---

### 2.3 TokenCounter.countMessagesTokens (2 个测试)

| 测试名                                    | 目的         | 断点建议                            |
| ----------------------------------------- | ------------ | ----------------------------------- |
| `should sum tokens for multiple messages` | 多条消息求和 | `token-counter.ts:78` - reduce 求和 |
| `should return 0 for empty array`         | 空数组返回 0 | `token-counter.ts:78` - 空数组处理  |

**调试要点**：

- 观察 `messages.reduce()` 的累加过程

---

### 2.4 TokenCounter.caching (2 个测试)

| 测试名                              | 目的           | 断点建议                                |
| ----------------------------------- | -------------- | --------------------------------------- |
| `should cache token counts`         | Token 计数缓存 | `token-counter.ts:48` - 缓存存储        |
| `should clear cache when requested` | 清除缓存       | `token-counter.ts:89` - clearCache 方法 |

**调试要点**：

- 检查 `this.cache` Map 的内容
- 验证 `clearCache()` 后缓存是否清空

---

### 2.5 TokenCounter.encoder switching (2 个测试)

| 测试名                                    | 目的           | 断点建议                                |
| ----------------------------------------- | -------------- | --------------------------------------- |
| `should allow changing encoder`           | 切换编码器     | `token-counter.ts:95` - setEncoder 方法 |
| `should clear cache when encoder changes` | 切换时清除缓存 | `token-counter.ts:97` - 缓存清除逻辑    |

**调试要点**：

- 观察编码器切换时缓存的行为
- 验证 `getEncoderName()` 返回值

---

### 2.6 inferEncoderFromModelId (4 个测试)

| 测试名                                            | 目的                     | 断点建议                              |
| ------------------------------------------------- | ------------------------ | ------------------------------------- |
| `should infer o200k_base for gpt-4o models`       | GPT-4o 使用 o200k_base   | `token-counter.ts:117` - 模型匹配逻辑 |
| `should infer cl100k_base for gpt-4 models`       | GPT-4 使用 cl100k_base   | `token-counter.ts:121` - gpt-4 匹配   |
| `should infer cl100k_base for gpt-3.5 models`     | GPT-3.5 使用 cl100k_base | `token-counter.ts:125` - gpt-3.5 匹配 |
| `should default to o200k_base for unknown models` | 未知模型默认 o200k_base  | `token-counter.ts:129` - 默认编码器   |

**调试要点**：

- 检查模型 ID 的匹配规则（使用 `includes` 进行子串匹配）
- 验证编码器推断的优先级

---

### 2.7 getEncoderForModel (3 个测试)

| 测试名                                                  | 目的                   | 断点建议                            |
| ------------------------------------------------------- | ---------------------- | ----------------------------------- |
| `should use config when model is specified`             | 配置中指定编码器       | `token-counter.ts:141` - 配置查找   |
| `should fall back to auto-inference when not in config` | 配置中无时自动推断     | `token-counter.ts:143` - 回退逻辑   |
| `should use default when no config and no match`        | 无配置无匹配时使用默认 | `token-counter.ts:145` - 默认编码器 |

**调试要点**：

- 观察配置查找顺序：config → auto-inference → default

---

### 2.8 createTokenCounterForModel (2 个测试)

| 测试名                                                | 目的               | 断点建议                          |
| ----------------------------------------------------- | ------------------ | --------------------------------- |
| `should create counter with inferred encoder`         | 自动推断编码器创建 | `token-counter.ts:153` - 工厂函数 |
| `should create counter with config-specified encoder` | 配置指定编码器创建 | `token-counter.ts:155` - 配置传递 |

**调试要点**：

- 验证工厂函数如何根据模型创建合适的 TokenCounter

---

## 3. truncation.test.ts (11 个测试)

测试 [truncation.ts](../truncation.ts) 中的消息截断功能。

### 3.1 truncateConversation (7 个测试)

| 测试名                                                 | 目的             | 断点建议                                    |
| ------------------------------------------------------ | ---------------- | ------------------------------------------- |
| `should not truncate when there are very few messages` | 消息很少时不截断 | `truncation.ts:28` - truncateConversation   |
| `should preserve system message (first message)`       | 保留系统消息     | `truncation.ts:45` - 系统消息保护           |
| `should mark truncated messages with truncationParent` | 标记被截断消息   | `truncation.ts:62` - truncationParent 设置  |
| `should insert a truncation marker`                    | 插入截断标记     | `truncation.ts:78` - 标记创建               |
| `should use maxMessagesToKeep when specified`          | 使用指定保留数   | `truncation.ts:35` - maxMessagesToKeep 处理 |
| `should generate unique truncation IDs`                | 生成唯一截断 ID  | `truncation.ts:24` - truncationId 生成      |
| `should not truncate when messagesToRemove is 0`       | 无需移除时不截断 | `truncation.ts:40` - 条件判断               |

**调试要点**：

- 观察 `fracToRemove` 如何计算要移除的消息数
- 检查 `truncationParent` 和 `truncationId` 的关系
- 验证截断标记的插入位置

---

### 3.2 shouldTruncate (3 个测试)

| 测试名                                                | 目的               | 断点建议                      |
| ----------------------------------------------------- | ------------------ | ----------------------------- |
| `should return true when tokens exceed threshold`     | 超过阈值返回 true  | `truncation.ts:95` - 阈值比较 |
| `should return false when tokens are below threshold` | 低于阈值返回 false | `truncation.ts:95` - 阈值比较 |
| `should handle different buffer percentages`          | 不同缓冲百分比     | `truncation.ts:95` - 缓冲计算 |

**调试要点**：

- 阈值计算公式：`tokens > contextWindow * (1 - bufferPercentage)`

---

### 3.3 getVisibleMessages (2 个测试)

| 测试名                                 | 目的         | 断点建议                                      |
| -------------------------------------- | ------------ | --------------------------------------------- |
| `should filter out truncated messages` | 过滤截断消息 | `truncation.ts:105` - filter 条件             |
| `should filter out truncation markers` | 过滤截断标记 | `truncation.ts:105` - isTruncationMarker 检查 |

**调试要点**：

- 过滤条件：`!m.truncationParent && !m.isTruncationMarker`

---

### 3.4 getTruncatedMessages (1 个测试)

| 测试名                                  | 目的           | 断点建议                                    |
| --------------------------------------- | -------------- | ------------------------------------------- |
| `should return only truncated messages` | 只返回截断消息 | `truncation.ts:112` - truncationParent 过滤 |

**调试要点**：

- 验证返回的消息都有 `truncationParent` 属性

---

### 3.5 restoreTruncatedMessages (2 个测试)

| 测试名                                                                   | 目的             | 断点建议                                    |
| ------------------------------------------------------------------------ | ---------------- | ------------------------------------------- |
| `should clear truncationParent from all truncated messages`              | 清除所有截断标记 | `truncation.ts:119` - truncationParent 清除 |
| `should only restore messages with matching truncationId when specified` | 按 ID 选择性恢复 | `truncation.ts:121` - 条件恢复              |

**调试要点**：

- 观察 `truncationId` 如何控制恢复范围
- 验证 `map` 创建新对象而非修改原对象

---

### 3.6 removeTruncationMarkers (1 个测试)

| 测试名                                 | 目的             | 断点建议                                      |
| -------------------------------------- | ---------------- | --------------------------------------------- |
| `should remove all truncation markers` | 移除所有截断标记 | `truncation.ts:132` - isTruncationMarker 过滤 |

**调试要点**：

- 验证 `isTruncationMarker` 为 true 的消息被过滤掉

---

## 调试技巧

### 运行单个测试文件

```bash
cd apps/cli

# 运行所有 context 测试
npx vitest run src/lib/context/__tests__

# 运行单个测试文件
npx vitest run src/lib/context/__tests__/context-manager.test.ts

# 运行特定测试（按名称匹配）
npx vitest run -t "should use default config"

# 交互式模式（可重复运行）
npx vitest src/lib/context/__tests__/context-manager.test.ts
```

### 使用 VS Code 调试测试

1. 在测试文件中设置断点
2. 打开 VS Code 调试面板 (`Ctrl+Shift+D`)
3. 选择 `Debug CLI Tests` 配置
4. 按 `F5` 开始调试

### 常用断点位置

| 文件                 | 行号 | 说明                      |
| -------------------- | ---- | ------------------------- |
| `context-manager.ts` | 28   | ContextManager 构造函数   |
| `context-manager.ts` | 82   | shouldTruncate 方法       |
| `context-manager.ts` | 103  | truncate 方法             |
| `context-manager.ts` | 147  | getStats 方法             |
| `token-counter.ts`   | 42   | countTokens 方法          |
| `token-counter.ts`   | 62   | countMessageTokens 方法   |
| `truncation.ts`      | 28   | truncateConversation 函数 |
| `truncation.ts`      | 62   | truncationParent 设置     |

### 检查变量值

在调试控制台中可以查看：

```javascript
// 查看配置
manager.getConfig()

// 查看消息统计
manager.getStats(messages)

// 查看 token 计数
counter.countTokens("Hello world")

// 查看编码器名称
counter.getEncoderName()
```

---

## 测试覆盖率

运行测试覆盖率报告：

```bash
cd apps/cli
npx vitest run --coverage src/lib/context/__tests__
```

这将生成详细的覆盖率报告，显示哪些代码行被测试覆盖。
