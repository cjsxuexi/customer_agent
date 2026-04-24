/**
 * useContextManager Hook
 *
 * This hook provides context management functionality to the CLI UI.
 * It integrates with the ContextManager class and provides reactive
 * updates to context statistics.
 */

import { useState, useEffect, useCallback, useRef } from "react"

import type { ContextMessage, ContextStats, ContextManagerConfig } from "@/lib/context/types.js"
import { ContextManager, createContextManager } from "@/lib/context/context-manager.js"
import { formatContextStats, getUsageLevel, getUsageColor } from "@/lib/context/stats.js"
import type { UsageLevel, UsageColor } from "@/lib/context/stats.js"

interface UseContextManagerOptions {
	modelId: string
	contextWindow: number
	config?: Partial<ContextManagerConfig>
}

interface UseContextManagerReturn {
	/** Context statistics */
	stats: ContextStats | null
	/** Whether truncation is needed */
	shouldTruncate: boolean
	/** Formatted stats string */
	formattedStats: string
	/** Usage level (low/medium/high/critical) */
	usageLevel: UsageLevel
	/** Color for UI display */
	usageColor: UsageColor
	/** Add a message with automatic context management */
	addMessage: (message: ContextMessage) => Promise<ContextMessage[]>
	/** Get messages for API (excluding truncated) */
	getMessagesForApi: (messages: ContextMessage[]) => ContextMessage[]
	/** Manually trigger truncation */
	truncate: (messages: ContextMessage[]) => Promise<ContextMessage[]>
	/** Get current stats (recalculated) */
	refreshStats: (messages: ContextMessage[]) => Promise<ContextStats>
	/** Whether the manager is initialized */
	isInitialized: boolean
}

/**
 * Hook for managing conversation context
 *
 * @param options - Configuration options
 * @returns Context management utilities
 */
export function useContextManager(options: UseContextManagerOptions): UseContextManagerReturn {
	const { modelId, contextWindow, config } = options

	const [stats, setStats] = useState<ContextStats | null>(null)
	const [shouldTruncateState, setShouldTruncate] = useState(false)
	const [isInitialized, setIsInitialized] = useState(false)

	const managerRef = useRef<ContextManager | null>(null)

	// Initialize context manager
	useEffect(() => {
		let isMounted = true

		const init = async () => {
			const manager = await createContextManager(modelId, contextWindow)
			if (config) {
				manager.setConfig(config)
			}
			if (isMounted) {
				managerRef.current = manager
				setIsInitialized(true)
			}
		}

		init()

		return () => {
			isMounted = false
			if (managerRef.current) {
				managerRef.current.dispose()
				managerRef.current = null
			}
		}
	}, [modelId, contextWindow])

	// Update config when it changes
	useEffect(() => {
		if (managerRef.current && config) {
			managerRef.current.setConfig(config)
		}
	}, [config])

	// Calculate derived values
	const usageLevel = stats ? getUsageLevel(stats.usagePercentage) : "low"
	const usageColor = stats ? getUsageColor(usageLevel) : "green"
	const formattedStats = stats ? formatContextStats(stats) : "Context: --"

	/**
	 * Add a message with automatic context management
	 */
	const addMessage = useCallback(async (message: ContextMessage): Promise<ContextMessage[]> => {
		if (!managerRef.current) {
			return [message]
		}

		// This is a simplified version - in practice, you'd pass the full message array
		// For now, just return the single message
		const updated = await managerRef.current.addMessage([], message)
		const newStats = await managerRef.current.getStats(updated)
		setStats(newStats)
		setShouldTruncate(await managerRef.current.shouldTruncate(updated))
		return updated
	}, [])

	/**
	 * Get messages for API (excluding truncated)
	 */
	const getMessagesForApi = useCallback((messages: ContextMessage[]): ContextMessage[] => {
		if (!managerRef.current) {
			return messages
		}
		return managerRef.current.getMessagesForApi(messages)
	}, [])

	/**
	 * Manually trigger truncation
	 */
	const truncate = useCallback(async (messages: ContextMessage[]): Promise<ContextMessage[]> => {
		if (!managerRef.current) {
			return messages
		}

		const result = await managerRef.current.truncate(messages)
		const newStats = await managerRef.current.getStats(result.messages)
		setStats(newStats)
		setShouldTruncate(await managerRef.current.shouldTruncate(result.messages))
		return result.messages
	}, [])

	/**
	 * Refresh stats calculation
	 */
	const refreshStats = useCallback(
		async (messages: ContextMessage[]): Promise<ContextStats> => {
			if (!managerRef.current) {
				return {
					totalMessages: messages.length,
					visibleMessages: messages.length,
					hiddenMessages: 0,
					totalTokens: 0,
					visibleTokens: 0,
					contextWindow,
					usagePercentage: 0,
				}
			}

			const newStats = await managerRef.current.getStats(messages)
			const shouldTruncateValue = await managerRef.current.shouldTruncate(messages)
			setStats(newStats)
			setShouldTruncate(shouldTruncateValue)
			return newStats
		},
		[contextWindow],
	)

	return {
		stats,
		shouldTruncate: shouldTruncateState,
		formattedStats,
		usageLevel,
		usageColor,
		addMessage,
		getMessagesForApi,
		truncate,
		refreshStats,
		isInitialized,
	}
}
