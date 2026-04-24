/**
 * Token Counter
 *
 * This module provides token counting functionality for CLI context management.
 * It wraps tiktoken with caching and multi-model encoder support.
 *
 * Reuses logic from:
 * - src/utils/tiktoken.ts (base encoding)
 * - src/core/context-management/index.ts (estimateTokenCount pattern)
 */

import { Tiktoken } from "tiktoken/lite"
import o200kBase from "tiktoken/encoders/o200k_base"
import cl100kBase from "tiktoken/encoders/cl100k_base"
import type { Anthropic } from "@anthropic-ai/sdk"

import type {
	ContextMessage,
	TiktokenEncoder,
	TokenCacheEntry,
	TokenCounterOptions,
	TiktokenEncoderConfig,
} from "./types.js"

/** Default cache TTL: 5 minutes */
const DEFAULT_CACHE_TTL = 5 * 60 * 1000

/** Fudge factor to account for tiktoken estimation inaccuracy */
const TOKEN_FUDGE_FACTOR = 1.5

/** Default encoder when none specified */
const DEFAULT_ENCODER: TiktokenEncoder = "o200k_base"

/**
 * Encoder data structure (tiktoken encoder exports default with these properties)
 */
interface EncoderData {
	bpe_ranks: string
	special_tokens: Record<string, number>
	pat_str: string
}

/**
 * Encoder mapping to tiktoken data
 */
const ENCODER_DATA: Record<TiktokenEncoder, EncoderData> = {
	o200k_base: o200kBase as unknown as EncoderData,
	cl100k_base: cl100kBase as unknown as EncoderData,
	// p50k_base and r50k_base would need their imports if used
	p50k_base: o200kBase as unknown as EncoderData, // fallback
	r50k_base: o200kBase as unknown as EncoderData, // fallback
}

/**
 * Auto-inference rules for model ID to encoder mapping
 */
const AUTO_INFERENCE_RULES: Array<{ pattern: RegExp; encoder: TiktokenEncoder }> = [
	{ pattern: /^gpt-4o/i, encoder: "o200k_base" },
	{ pattern: /^gpt-4/, encoder: "cl100k_base" },
	{ pattern: /^gpt-3\.5/i, encoder: "cl100k_base" },
]

/**
 * TokenCounter class with caching and multi-encoder support
 */
export class TokenCounter {
	private encoder: Tiktoken | null = null
	private encoderName: TiktokenEncoder = DEFAULT_ENCODER
	private cache: Map<string, TokenCacheEntry> = new Map()
	private options: Required<TokenCounterOptions>

	constructor(options: TokenCounterOptions = {}) {
		this.options = {
			encoder: options.encoder ?? DEFAULT_ENCODER,
			useCache: options.useCache ?? true,
			cacheTtl: options.cacheTtl ?? DEFAULT_CACHE_TTL,
		}
		this.encoderName = this.options.encoder
	}

	/**
	 * Initialize or reinitialize the encoder
	 */
	private getEncoder(): Tiktoken {
		if (!this.encoder) {
			const data = ENCODER_DATA[this.encoderName]
			this.encoder = new Tiktoken(data.bpe_ranks, data.special_tokens, data.pat_str)
		}
		return this.encoder
	}

	/**
	 * Change the encoder (e.g., when model changes)
	 */
	setEncoder(encoder: TiktokenEncoder): void {
		if (encoder !== this.encoderName) {
			this.encoderName = encoder
			this.encoder = null
			this.clearCache()
		}
	}

	/**
	 * Get current encoder name
	 */
	getEncoderName(): TiktokenEncoder {
		return this.encoderName
	}

	/**
	 * Clear the token cache
	 */
	clearCache(): void {
		this.cache.clear()
	}

	/**
	 * Generate cache key for content
	 */
	private getCacheKey(content: string): string {
		// Simple hash for cache key
		let hash = 0
		for (let i = 0; i < content.length; i++) {
			const char = content.charCodeAt(i)
			hash = (hash << 5) - hash + char
			hash = hash & hash
		}
		return `${this.encoderName}_${hash}`
	}

	/**
	 * Check if cache entry is valid
	 */
	private isCacheValid(entry: TokenCacheEntry): boolean {
		return Date.now() - entry.timestamp < this.options.cacheTtl
	}

	/**
	 * Count tokens for a string
	 */
	countTokens(text: string): number {
		if (!text || text.length === 0) {
			return 0
		}

		// Check cache
		if (this.options.useCache) {
			const cacheKey = this.getCacheKey(text)
			const cached = this.cache.get(cacheKey)
			if (cached && this.isCacheValid(cached)) {
				return cached.count
			}
		}

		// Count tokens
		const encoder = this.getEncoder()
		const tokens = encoder.encode(text, undefined, [])
		const count = Math.ceil(tokens.length * TOKEN_FUDGE_FACTOR)

		// Store in cache
		if (this.options.useCache) {
			const cacheKey = this.getCacheKey(text)
			this.cache.set(cacheKey, { count, timestamp: Date.now() })
		}

		return count
	}

	/**
	 * Count tokens for a ContextMessage
	 */
	countMessageTokens(message: ContextMessage): number {
		// Use cached value if available
		if (message.tokenCount !== undefined) {
			return message.tokenCount
		}

		const content = message.text
		if (typeof content === "string") {
			return this.countTokens(content)
		}

		return 0
	}

	/**
	 * Count tokens for Anthropic content blocks
	 * Reuses logic from src/utils/tiktoken.ts
	 */
	countContentBlocks(content: Anthropic.Messages.ContentBlockParam[]): number {
		if (!content || content.length === 0) {
			return 0
		}

		let total = 0
		for (const block of content) {
			if (block.type === "text") {
				total += this.countTokens(block.text || "")
			} else if (block.type === "image") {
				// Estimate image tokens based on data size
				const imageSource = block.source
				if (imageSource && typeof imageSource === "object" && "data" in imageSource) {
					const base64Data = imageSource.data as string
					total += Math.ceil(Math.sqrt(base64Data.length))
				} else {
					total += 300 // Conservative estimate
				}
			} else if (block.type === "tool_use") {
				total += this.countTokens(serializeToolUse(block as Anthropic.Messages.ToolUseBlockParam))
			} else if (block.type === "tool_result") {
				total += this.countTokens(serializeToolResult(block as Anthropic.Messages.ToolResultBlockParam))
			}
		}

		return total
	}

	/**
	 * Count tokens for multiple messages
	 */
	countMessagesTokens(messages: ContextMessage[]): number {
		return messages.reduce((sum, msg) => sum + this.countMessageTokens(msg), 0)
	}

	/**
	 * Dispose of resources
	 */
	dispose(): void {
		if (this.encoder) {
			this.encoder.free()
			this.encoder = null
		}
		this.cache.clear()
	}
}

/**
 * Serialize tool_use block for token counting
 */
function serializeToolUse(block: Anthropic.Messages.ToolUseBlockParam): string {
	const parts = [`Tool: ${block.name}`]
	if (block.input !== undefined) {
		try {
			parts.push(`Arguments: ${JSON.stringify(block.input)}`)
		} catch {
			parts.push(`Arguments: [serialization error]`)
		}
	}
	return parts.join("\n")
}

/**
 * Serialize tool_result block for token counting
 */
function serializeToolResult(block: Anthropic.Messages.ToolResultBlockParam): string {
	const parts = [`Tool Result (${block.tool_use_id})`]

	if (block.is_error) {
		parts.push(`[Error]`)
	}

	const content = block.content
	if (typeof content === "string") {
		parts.push(content)
	} else if (Array.isArray(content)) {
		for (const item of content) {
			if (item.type === "text") {
				parts.push(item.text || "")
			} else if (item.type === "image") {
				parts.push("[Image content]")
			}
		}
	}

	return parts.join("\n")
}

/**
 * Infer encoder from model ID
 */
export function inferEncoderFromModelId(modelId: string): TiktokenEncoder {
	for (const rule of AUTO_INFERENCE_RULES) {
		if (rule.pattern.test(modelId)) {
			return rule.encoder
		}
	}
	return DEFAULT_ENCODER
}

/**
 * Get encoder for a model, considering config and auto-inference
 */
export function getEncoderForModel(modelId: string, config?: TiktokenEncoderConfig): TiktokenEncoder {
	// Priority 1: Config specified
	if (config?.[modelId]) {
		return config[modelId]
	}

	// Priority 2: Auto-inference
	const inferred = inferEncoderFromModelId(modelId)
	if (inferred !== DEFAULT_ENCODER) {
		return inferred
	}

	// Priority 3: Default
	return DEFAULT_ENCODER
}

/**
 * Create a TokenCounter for a specific model
 */
export function createTokenCounterForModel(
	modelId: string,
	config?: TiktokenEncoderConfig,
	options?: TokenCounterOptions,
): TokenCounter {
	const encoder = getEncoderForModel(modelId, config)
	return new TokenCounter({ ...options, encoder })
}
