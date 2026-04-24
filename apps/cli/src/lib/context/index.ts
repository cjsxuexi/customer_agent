/**
 * Context Management Module
 *
 * This module provides context management functionality for Customer CLI,
 * including token counting, context window tracking, and sliding window truncation.
 *
 * @example
 * ```typescript
 * import { ContextManager, createContextManager } from "@/lib/context"
 *
 * // Create manager with config from file
 * const manager = await createContextManager("gpt-4o", 200000)
 *
 * // Get stats
 * const stats = await manager.getStats(messages)
 * console.log(`Context usage: ${stats.usagePercentage}%`)
 *
 * // Add message with automatic truncation
 * const updated = await manager.addMessage(messages, newMessage, taskId)
 *
 * // Get messages for API (excluding truncated)
 * const apiMessages = manager.getMessagesForApi(updated)
 * ```
 */

// Types
export type {
	ContextMessage,
	ContextStats,
	ContextManagerConfig,
	ContextStrategy,
	TruncationResult,
	TiktokenEncoder,
	TiktokenEncoderConfig,
	CustomerCliConfig,
	TokenCacheEntry,
	TokenCounterOptions,
} from "./types.js"

// Constants
export { DEFAULT_CONTEXT_CONFIG } from "./types.js"

// Token Counter
export {
	TokenCounter,
	createTokenCounterForModel,
	inferEncoderFromModelId,
	getEncoderForModel,
} from "./token-counter.js"

// Context Manager
export {
	ContextManager,
	createContextManager,
	loadContextConfigFromFile,
	loadEncoderConfigFromFile,
} from "./context-manager.js"

// Truncation
export {
	truncateConversation,
	shouldTruncate,
	getVisibleMessages,
	getTruncatedMessages,
	restoreTruncatedMessages,
	removeTruncationMarkers,
	getTruncationOptionsFromConfig,
} from "./truncation.js"

// Stats
export {
	getUsageLevel,
	getUsageColor,
	getColorForPercentage,
	formatContextStats,
	formatContextStatsCompact,
	formatContextStatsWithHidden,
	getDetailedStatsBreakdown,
	hasTruncationOccurred,
	getUsageWarning,
} from "./stats.js"

// Re-export types from stats
export type { UsageLevel, UsageColor } from "./stats.js"
