/**
 * Context Manager
 *
 * Core class for managing conversation context in Customer CLI.
 * Handles token counting, context window tracking, and automatic truncation.
 *
 * Features:
 * - Automatic context management when approaching window limits
 * - Token counting with caching
 * - Statistics tracking
 * - Integration with custom-providers.json config
 */

import type {
	ContextMessage,
	ContextStats,
	ContextManagerConfig,
	TruncationResult,
	TiktokenEncoderConfig,
	DEFAULT_CONTEXT_CONFIG,
} from "./types.js"
import { TokenCounter, createTokenCounterForModel } from "./token-counter.js"
import {
	truncateConversation,
	shouldTruncate,
	getVisibleMessages,
	getTruncatedMessages,
	getTruncationOptionsFromConfig,
	TruncationOptions,
} from "./truncation.js"
import { getCustomProviderManager } from "@/lib/storage/custom-provider-manager.js"
import type { CustomerCliConfig } from "./types.js"

/** Default context window size (200K tokens) */
const DEFAULT_CONTEXT_WINDOW = 200_000

/**
 * Context Manager class
 *
 * Manages conversation context including:
 * - Token counting and caching
 * - Context window tracking
 * - Automatic truncation when limits are reached
 */
export class ContextManager {
	private config: ContextManagerConfig
	private tokenCounter: TokenCounter
	private contextWindow: number
	private modelId: string

	/**
	 * Create a new ContextManager
	 *
	 * @param modelId - The model ID for token counting
	 * @param contextWindow - Context window size (defaults to 200K)
	 * @param config - Optional context management config
	 * @param encoderConfig - Optional tiktoken encoder config
	 */
	constructor(
		modelId: string,
		contextWindow: number = DEFAULT_CONTEXT_WINDOW,
		config?: Partial<ContextManagerConfig>,
		encoderConfig?: TiktokenEncoderConfig,
	) {
		this.modelId = modelId
		this.contextWindow = contextWindow
		this.config = {
			enabled: config?.enabled ?? true,
			strategy: config?.strategy ?? "truncation",
			bufferPercentage: config?.bufferPercentage ?? 0.1,
			maxHistoryMessages: config?.maxHistoryMessages ?? 50,
		}
		this.tokenCounter = createTokenCounterForModel(modelId, encoderConfig)
	}

	/**
	 * Update the model (e.g., when user switches models)
	 *
	 * @param modelId - New model ID
	 * @param contextWindow - New context window size
	 * @param encoderConfig - Optional encoder config
	 */
	setModel(modelId: string, contextWindow?: number, encoderConfig?: TiktokenEncoderConfig): void {
		this.modelId = modelId
		if (contextWindow !== undefined) {
			this.contextWindow = contextWindow
		}
		// Recreate token counter for new model
		this.tokenCounter.dispose()
		this.tokenCounter = createTokenCounterForModel(modelId, encoderConfig)
	}

	/**
	 * Update configuration
	 *
	 * @param config - New config (partial)
	 */
	setConfig(config: Partial<ContextManagerConfig>): void {
		this.config = { ...this.config, ...config }
	}

	/**
	 * Get current configuration
	 */
	getConfig(): ContextManagerConfig {
		return { ...this.config }
	}

	/**
	 * Get current context window size
	 */
	getContextWindow(): number {
		return this.contextWindow
	}

	/**
	 * Update context window size
	 */
	setContextWindow(contextWindow: number): void {
		this.contextWindow = contextWindow
	}

	/**
	 * Count tokens for a message
	 */
	countMessageTokens(message: ContextMessage): number {
		return this.tokenCounter.countMessageTokens(message)
	}

	/**
	 * Count tokens for multiple messages
	 */
	countMessagesTokens(messages: ContextMessage[]): number {
		return this.tokenCounter.countMessagesTokens(messages)
	}

	/**
	 * Get statistics for the current context
	 *
	 * @param messages - All messages in the conversation
	 * @returns ContextStats with usage information
	 */
	async getStats(messages: ContextMessage[]): Promise<ContextStats> {
		const totalMessages = messages.length
		const visibleMessages = getVisibleMessages(messages)
		const truncatedMessages = getTruncatedMessages(messages)

		// Count tokens
		const totalTokens = this.countMessagesTokens(messages)
		const visibleTokens = this.countMessagesTokens(visibleMessages)

		const usagePercentage = (visibleTokens / this.contextWindow) * 100

		return {
			totalMessages,
			visibleMessages: visibleMessages.length,
			hiddenMessages: truncatedMessages.length,
			totalTokens,
			visibleTokens,
			contextWindow: this.contextWindow,
			usagePercentage: Math.round(usagePercentage * 100) / 100,
		}
	}

	/**
	 * Check if truncation is needed based on current token usage
	 *
	 * @param messages - Current messages
	 * @returns true if truncation should be performed
	 */
	async shouldTruncate(messages: ContextMessage[]): Promise<boolean> {
		if (!this.config.enabled) {
			return false
		}

		const visibleMessages = getVisibleMessages(messages)
		const visibleTokens = this.countMessagesTokens(visibleMessages)

		return shouldTruncate(visibleTokens, this.contextWindow, this.config.bufferPercentage)
	}

	/**
	 * Perform truncation on messages
	 *
	 * @param messages - Messages to truncate
	 * @param taskId - Optional task ID for tracking
	 * @returns TruncationResult
	 */
	async truncate(messages: ContextMessage[], taskId?: string): Promise<TruncationResult> {
		const options: TruncationOptions = {
			...getTruncationOptionsFromConfig(this.config),
			taskId,
		}

		return truncateConversation(messages, options)
	}

	/**
	 * Add a message with automatic context management
	 *
	 * This method:
	 * 1. Adds the new message
	 * 2. Checks if truncation is needed
	 * 3. Performs truncation if necessary
	 *
	 * @param messages - Existing messages
	 * @param newMessage - Message to add
	 * @param taskId - Optional task ID
	 * @returns Updated messages array
	 */
	async addMessage(
		messages: ContextMessage[],
		newMessage: ContextMessage,
		taskId?: string,
	): Promise<ContextMessage[]> {
		// Add the new message
		const updatedMessages = [...messages, newMessage]

		// Check if truncation is needed
		if (await this.shouldTruncate(updatedMessages)) {
			const result = await this.truncate(updatedMessages, taskId)
			return result.messages
		}

		return updatedMessages
	}

	/**
	 * Get messages to send to the API (visible messages only)
	 *
	 * @param messages - All messages
	 * @returns Messages without truncation markers
	 */
	getMessagesForApi(messages: ContextMessage[]): ContextMessage[] {
		return getVisibleMessages(messages)
	}

	/**
	 * Clear the token cache
	 */
	clearCache(): void {
		this.tokenCounter.clearCache()
	}

	/**
	 * Dispose of resources
	 */
	dispose(): void {
		this.tokenCounter.dispose()
	}
}

/**
 * Load context management config from custom-providers.json
 *
 * @returns Partial config or undefined
 */
export async function loadContextConfigFromFile(): Promise<Partial<ContextManagerConfig> | undefined> {
	try {
		const manager = getCustomProviderManager()
		const config = await manager.getConfig()

		// Access customerCli config (if exists)
		const customerCli = (config as unknown as { customerCli?: CustomerCliConfig }).customerCli
		return customerCli?.contextManagement
	} catch {
		return undefined
	}
}

/**
 * Load tiktoken encoder config from custom-providers.json
 *
 * @returns Encoder config or undefined
 */
export async function loadEncoderConfigFromFile(): Promise<TiktokenEncoderConfig | undefined> {
	try {
		const manager = getCustomProviderManager()
		const config = await manager.getConfig()

		const customerCli = (config as unknown as { customerCli?: CustomerCliConfig }).customerCli
		return customerCli?.tiktokenEncoders
	} catch {
		return undefined
	}
}

/**
 * Create a ContextManager with config loaded from file
 *
 * @param modelId - Model ID
 * @param contextWindow - Context window size
 * @returns Configured ContextManager
 */
export async function createContextManager(
	modelId: string,
	contextWindow: number = DEFAULT_CONTEXT_WINDOW,
): Promise<ContextManager> {
	const contextConfig = await loadContextConfigFromFile()
	const encoderConfig = await loadEncoderConfigFromFile()

	return new ContextManager(modelId, contextWindow, contextConfig, encoderConfig)
}
