# Customer CLI - 上下文管理模块任务列表

## MVP 任务

### [x] Task 1: 基础类型定义和接口设计

- [x] 创建 `src/lib/context/types.ts`
- [x] 定义 `ContextMessage` 类型（扩展 ClineMessage）
- [x] 定义 `ContextStats` 接口
- [x] 定义 `ContextManagerConfig` 接口
- [x] 定义 `TruncationResult` 类型
- [x] 定义 `TiktokenEncoder` 和 `TiktokenEncoderConfig` 类型
- [x] 定义 `CustomerCliConfig` 接口（用于 custom-providers.json）

### [x] Task 2: Token 计数器实现

- [x] 创建 `src/lib/context/token-counter.ts`
- [x] 实现 `TokenCounter` 类
    - [x] 复用 tiktoken 进行 token 计数
    - [x] 实现缓存机制（5 分钟 TTL）
    - [x] 支持多模型编码器（o200k_base, cl100k_base）
    - [x] 支持从配置读取 tiktokenEncoder
    - [x] 支持根据模型 ID 自动推断编码器
- [x] 实现辅助函数
    - [x] `inferEncoderFromModelId()` - 自动推断编码器
    - [x] `getEncoderForModel()` - 获取模型对应的编码器
    - [x] `createTokenCounterForModel()` - 创建模型专用的计数器

### [x] Task 3: 上下文管理器核心实现

- [x] 创建 `src/lib/context/context-manager.ts`
- [x] 实现 `ContextManager` 类
    - [x] `getStats()` - 获取上下文统计信息
    - [x] `shouldTruncate()` - 判断是否需要截断
    - [x] `truncate()` - 执行截断操作
    - [x] `addMessage()` - 添加消息并自动管理上下文
    - [x] `getMessagesForApi()` - 获取用于 API 的消息（过滤隐藏消息）
    - [x] `setModel()` - 切换模型时更新编码器
    - [x] `setConfig()` - 更新配置
- [x] 实现配置加载函数
    - [x] `loadContextConfigFromFile()` - 从文件加载上下文配置
    - [x] `loadEncoderConfigFromFile()` - 从文件加载编码器配置
    - [x] `createContextManager()` - 创建配置好的管理器

### [x] Task 4: 滑动窗口截断实现

- [x] 创建 `src/lib/context/truncation.ts`
- [x] 实现 `truncateConversation()` 函数
    - [x] 复用 `src/core/context-management/index.ts` 的算法
    - [x] 保留系统提示（第一条消息）
    - [x] 保留最近的消息
    - [x] 被截断的消息标记 `truncationParent`
    - [x] 插入截断标记消息 `isTruncationMarker`
- [x] 实现辅助函数
    - [x] `shouldTruncate()` - 判断是否需要截断
    - [x] `getVisibleMessages()` - 获取可见消息
    - [x] `getTruncatedMessages()` - 获取被截断的消息
    - [x] `restoreTruncatedMessages()` - 恢复被截断的消息
    - [x] `removeTruncationMarkers()` - 移除截断标记
    - [x] `getTruncationOptionsFromConfig()` - 从配置获取截断选项

### [x] Task 5: 与会话存储集成

- [x] `ContextMessage` 类型扩展完成（包含 truncationParent, isTruncationMarker）
- [x] `ContextManager` 支持上下文消息管理
- [x] 通过 `getMessagesForApi()` 过滤隐藏消息
- [x] 非破坏性截断支持回溯恢复

### [x] Task 6: 与 AI Provider 集成

- [x] `ContextManager.addMessage()` 自动管理上下文
- [x] `getMessagesForApi()` 只返回可见消息
- [x] `shouldTruncate()` 检测需要截断的情况
- [x] `truncate()` 执行自动截断

### [x] Task 7: 上下文统计 UI 显示

- [x] 创建 `src/lib/context/stats.ts`
    - [x] `getUsageLevel()` - 获取使用级别
    - [x] `getUsageColor()` - 获取颜色
    - [x] `formatContextStats()` - 格式化统计信息
    - [x] `formatContextStatsCompact()` - 紧凑格式
    - [x] `formatContextStatsWithHidden()` - 带隐藏消息数
    - [x] `getDetailedStatsBreakdown()` - 详细统计
    - [x] `hasTruncationOccurred()` - 检查是否发生截断
    - [x] `getUsageWarning()` - 获取使用警告
- [x] 创建 `src/ui/hooks/useContextManager.ts`
    - [x] React hook 封装 ContextManager
    - [x] 提供响应式统计信息
    - [x] 提供截断功能
- [x] 创建 `src/ui/components/ContextStatsDisplay.tsx`
    - [x] 显示上下文使用率
    - [x] 颜色提示（绿色/黄色/红色）
    - [x] 显示隐藏消息数量
    - [x] 支持紧凑和详细两种模式

### [x] Task 8: 配置验证和测试

- [x] 创建 `src/lib/context/__tests__/token-counter.test.ts`
    - [x] TokenCounter 类测试
    - [x] 编码器推断测试
    - [x] 缓存测试
- [x] 创建 `src/lib/context/__tests__/truncation.test.ts`
    - [x] 截断功能测试
    - [x] 辅助函数测试
- [x] 创建 `src/lib/context/__tests__/context-manager.test.ts`
    - [x] ContextManager 类测试
    - [x] 统计信息测试
    - [x] 截断触发测试
- [x] 所有测试通过（56 个测试）
- [x] 类型检查通过

## 扩展功能（MVP 后）

### [ ] Task 9: 智能压缩 (Condensation)

- [ ] 实现 `CondensationStrategy` 类
- [ ] 集成 LLM 进行消息总结
- [ ] 生成摘要消息并标记 `summaryOf`
- [ ] 支持配置压缩触发阈值

### [ ] Task 10: 文件上下文折叠

- [ ] 集成 tree-sitter 解析代码结构
- [ ] 实现文件内容折叠为摘要
- [ ] 支持折叠/展开切换
- [ ] 显示折叠后 Token 节省统计

### [ ] Task 11: 上下文搜索

- [ ] 实现全文搜索功能
- [ ] 支持关键词高亮
- [ ] 支持搜索结果导航
- [ ] 支持正则表达式搜索

### [ ] Task 12: 上下文导出/导入

- [ ] 实现导出功能（包含隐藏消息）
- [ ] 实现导入功能
- [ ] 支持 JSON 格式
- [ ] 支持会话状态完整恢复

## 文件清单

### 核心文件

- `src/lib/context/types.ts` - 类型定义
- `src/lib/context/token-counter.ts` - Token 计数器
- `src/lib/context/context-manager.ts` - 上下文管理器
- `src/lib/context/truncation.ts` - 滑动窗口截断
- `src/lib/context/stats.ts` - 统计信息
- `src/lib/context/index.ts` - 统一导出

### UI 文件

- `src/ui/hooks/useContextManager.ts` - React Hook
- `src/ui/components/ContextStatsDisplay.tsx` - 统计显示组件

### 测试文件

- `src/lib/context/__tests__/token-counter.test.ts`
- `src/lib/context/__tests__/truncation.test.ts`
- `src/lib/context/__tests__/context-manager.test.ts`
