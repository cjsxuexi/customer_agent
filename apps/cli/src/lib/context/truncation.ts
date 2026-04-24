/**
 * Sliding Window Truncation
 *
 * This module implements sliding window truncation for context management.
 * It reuses the algorithm from src/core/context-management/index.ts's truncateConversation,
 * adapted for CLI context messages.
 *
 * Key features:
 * - Non-destructive: messages are marked, not removed
 * - Preserves system prompt (first message)
 * - Preserves recent conversation history
 * - Supports rewinding to restore truncated messages
 */

import crypto from "crypto"

import type { ContextMessage, TruncationResult, ContextManagerConfig } from "./types.js"
import { TokenCounter } from "./token-counter.js"

/** Default fraction of visible messages to remove when truncating */
const DEFAULT_FRAC_TO_REMOVE = 0.5

/**
 * Sliding window truncation options
 */
export interface TruncationOptions {
	/** Fraction of messages to remove (0-1) */
	fracToRemove?: number

	/** Task ID for telemetry/tracking */
	taskId?: string

	/** Maximum messages to keep (overrides fracToRemove if specified) */
	maxMessagesToKeep?: number

	/** Whether to preserve the first message (usually system prompt) */
	preserveFirstMessage?: boolean
}

/**
 * Truncates a conversation by marking messages as hidden instead of removing them.
 *
 * This is a non-destructive operation - messages can be restored by clearing
their truncationParent field.
 *
 * Algorithm (based on src/core/context-management/index.ts):
 * 1. Filter to visible messages (those without truncationParent and not markers)
 * 2. Calculate how many messages to remove
 * 3. Mark messages with truncationParent (pointing to truncation event ID)
 * 4. Insert a truncation marker message at the boundary
 *
 * @param messages - The conversation messages
 * @param options - Truncation options
 * @returns TruncationResult with updated messages and metadata
 */
export function truncateConversation(messages: ContextMessage[], options: TruncationOptions = {}): TruncationResult {
	const {
		fracToRemove = DEFAULT_FRAC_TO_REMOVE,
		taskId = "unknown",
		maxMessagesToKeep,
		preserveFirstMessage = true,
	} = options

	const truncationId = crypto.randomUUID()

	// Filter to only visible messages (those not already truncated)
	const visibleIndices: number[] = []
	messages.forEach((msg, index) => {
		if (!msg.truncationParent && !msg.isTruncationMarker) {
			visibleIndices.push(index)
		}
	})

	const visibleCount = visibleIndices.length

	// Calculate how many messages to remove
	let messagesToRemove: number

	if (maxMessagesToKeep !== undefined && maxMessagesToKeep > 0) {
		// Use maxMessagesToKeep if specified
		messagesToRemove = Math.max(0, visibleCount - maxMessagesToKeep)
	} else {
		// Use fraction-based calculation
		// If preserving first message, exclude it from calculation
		const effectiveVisibleCount = preserveFirstMessage ? visibleCount - 1 : visibleCount
		const rawMessagesToRemove = Math.floor(effectiveVisibleCount * fracToRemove)
		// Round to even number to maintain user/assistant pairs
		messagesToRemove = rawMessagesToRemove - (rawMessagesToRemove % 2)
	}

	// Ensure we don't remove all messages
	const minMessagesToKeep = preserveFirstMessage ? 1 : 2
	if (visibleCount - messagesToRemove < minMessagesToKeep) {
		messagesToRemove = visibleCount - minMessagesToKeep
	}

	if (messagesToRemove <= 0) {
		return {
			messages,
			truncatedCount: 0,
			truncatedTokenCount: 0,
			truncationId,
		}
	}

	// Determine which visible messages to truncate
	// Skip first visible message if preserveFirstMessage is true
	const startIndex = preserveFirstMessage ? 1 : 0
	const indicesToTruncate = new Set(visibleIndices.slice(startIndex, startIndex + messagesToRemove))

	// Calculate token count of truncated messages
	const tokenCounter = new TokenCounter()
	let truncatedTokenCount = 0

	// Tag messages that are being truncated
	const taggedMessages = messages.map((msg, index) => {
		if (indicesToTruncate.has(index)) {
			truncatedTokenCount += msg.tokenCount ?? tokenCounter.countMessageTokens(msg)
			return { ...msg, truncationParent: truncationId }
		}
		return msg
	})

	tokenCounter.dispose()

	// Find the boundary for inserting the marker
	const lastTruncatedVisibleIndex = visibleIndices[startIndex + messagesToRemove - 1]
	const firstKeptVisibleIndex = visibleIndices[startIndex + messagesToRemove] ?? taggedMessages.length

	// Create truncation marker
	const firstKeptTs = messages[firstKeptVisibleIndex]?.ts ?? Date.now()
	const truncationMarker: ContextMessage = {
		type: "say",
		say: "text",
		text: `[Sliding window truncation: ${messagesToRemove} messages hidden to reduce context]`,
		ts: firstKeptTs - 1,
		isTruncationMarker: true,
		truncationId,
	}

	// Insert marker at the boundary position
	const insertPosition = firstKeptVisibleIndex
	const result = [
		...taggedMessages.slice(0, insertPosition),
		truncationMarker,
		...taggedMessages.slice(insertPosition),
	]

	return {
		messages: result,
		truncatedCount: messagesToRemove,
		truncatedTokenCount,
		truncationId,
	}
}

/**
 * Check if truncation is needed based on token count
 *
 * @param totalTokens - Current token count
 * @param contextWindow - Context window size
 * @param bufferPercentage - Buffer percentage (0-1)
 * @returns true if truncation is needed
 */
export function shouldTruncate(totalTokens: number, contextWindow: number, bufferPercentage: number): boolean {
	const threshold = contextWindow * (1 - bufferPercentage)
	return totalTokens > threshold
}

/**
 * Get visible messages (excluding truncated and markers)
 *
 * @param messages - All messages
 * @returns Visible messages only
 */
export function getVisibleMessages(messages: ContextMessage[]): ContextMessage[] {
	return messages.filter((msg) => !msg.truncationParent && !msg.isTruncationMarker)
}

/**
 * Get truncated messages (those with truncationParent)
 *
 * @param messages - All messages
 * @returns Truncated messages only
 */
export function getTruncatedMessages(messages: ContextMessage[]): ContextMessage[] {
	return messages.filter((msg) => msg.truncationParent)
}

/**
 * Restore truncated messages by clearing their truncationParent
 *
 * @param messages - Messages with potential truncation
 * @param truncationId - Optional specific truncation ID to restore, or all if not specified
 * @returns Messages with restoration applied
 */
export function restoreTruncatedMessages(messages: ContextMessage[], truncationId?: string): ContextMessage[] {
	return messages.map((msg) => {
		if (msg.truncationParent && (truncationId === undefined || msg.truncationParent === truncationId)) {
			const { truncationParent: _, ...rest } = msg
			return rest
		}
		return msg
	})
}

/**
 * Remove truncation markers from messages
 *
 * @param messages - Messages that may contain markers
 * @returns Messages without markers
 */
export function removeTruncationMarkers(messages: ContextMessage[]): ContextMessage[] {
	return messages.filter((msg) => !msg.isTruncationMarker)
}

/**
 * Calculate truncation parameters based on config
 *
 * @param config - Context manager config
 * @returns TruncationOptions
 */
export function getTruncationOptionsFromConfig(config: ContextManagerConfig): Omit<TruncationOptions, "taskId"> {
	return {
		fracToRemove: 0.5,
		preserveFirstMessage: true,
		maxMessagesToKeep: config.maxHistoryMessages,
	}
}
