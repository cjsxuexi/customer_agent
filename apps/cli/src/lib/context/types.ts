/**
 * Context Management Types
 *
 * This module defines types for the context management system in Customer CLI.
 * It extends the base ClineMessage type with context management specific fields.
 */

import type { ClineMessage } from "@roo-code/types"

/**
 * Extended message type with context management metadata
 * Reuses the marker system from src/core/context-management/index.ts
 */
export interface ContextMessage extends ClineMessage {
	/** Cached token count for this message */
	tokenCount?: number

	/**
	 * Points to the truncation event ID that caused this message to be hidden.
	 * Used for non-destructive truncation - messages can be restored by rewinding.
	 */
	truncationParent?: string

	/**
	 * Marks this message as a truncation boundary marker.
	 * These messages are not sent to the API but shown in UI to indicate truncation.
	 */
	isTruncationMarker?: boolean

	/**
	 * ID of the truncation event that created this marker.
	 * Used to identify which truncation event a marker belongs to.
	 */
	truncationId?: string

	/**
	 * If this message is a summary of other messages, contains their IDs.
	 * Used for condensation strategy (MVP+).
	 */
	summaryOf?: string[]

	/** Additional metadata for extensibility */
	metadata?: Record<string, unknown>
}

/**
 * Context usage statistics
 */
export interface ContextStats {
	/** Total number of messages (including hidden) */
	totalMessages: number

	/** Number of visible messages (not truncated) */
	visibleMessages: number

	/** Number of hidden messages (truncated) */
	hiddenMessages: number

	/** Total token count (including hidden messages) */
	totalTokens: number

	/** Token count of visible messages only */
	visibleTokens: number

	/** Context window size limit */
	contextWindow: number

	/** Usage percentage (0-100+) */
	usagePercentage: number
}

/**
 * Context management strategy types
 */
export type ContextStrategy = "truncation" | "condensation"

/**
 * Configuration for context management
 */
export interface ContextManagerConfig {
	/** Whether context management is enabled */
	enabled: boolean

	/** Management strategy to use */
	strategy: ContextStrategy

	/**
	 * Buffer percentage (0-1) - when to trigger context management.
	 * Default: 0.1 (10%)
	 */
	bufferPercentage: number

	/**
	 * Maximum number of history messages to retain.
	 * Default: 50
	 */
	maxHistoryMessages: number
}

/**
 * Default configuration values
 */
export const DEFAULT_CONTEXT_CONFIG: ContextManagerConfig = {
	enabled: true,
	strategy: "truncation",
	bufferPercentage: 0.1,
	maxHistoryMessages: 50,
}

/**
 * Result of a truncation operation
 */
export interface TruncationResult {
	/** Messages after truncation (including marker) */
	messages: ContextMessage[]

	/** Number of messages that were truncated */
	truncatedCount: number

	/** Number of tokens in truncated messages */
	truncatedTokenCount: number

	/** ID of the truncation event */
	truncationId: string
}

/**
 * Tiktoken encoder types supported
 */
export type TiktokenEncoder = "o200k_base" | "cl100k_base" | "p50k_base" | "r50k_base"

/**
 * Configuration for tiktoken encoders per model
 */
export interface TiktokenEncoderConfig {
	/** Model ID pattern to encoder mapping */
	[modelId: string]: TiktokenEncoder
}

/**
 * Customer CLI specific configuration in custom-providers.json
 */
export interface CustomerCliConfig {
	/** Context management settings */
	contextManagement?: Partial<ContextManagerConfig>

	/** Tiktoken encoder mappings */
	tiktokenEncoders?: TiktokenEncoderConfig
}

/**
 * Token count cache entry
 */
export interface TokenCacheEntry {
	/** Token count */
	count: number

	/** Timestamp when cached */
	timestamp: number
}

/**
 * Token counter options
 */
export interface TokenCounterOptions {
	/** Tiktoken encoder to use */
	encoder?: TiktokenEncoder

	/** Whether to use cache */
	useCache?: boolean

	/** Cache TTL in milliseconds (default: 5 minutes) */
	cacheTtl?: number
}
