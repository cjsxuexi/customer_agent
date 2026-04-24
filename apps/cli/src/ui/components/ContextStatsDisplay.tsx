/**
 * ContextStatsDisplay Component
 *
 * Displays context usage statistics in the CLI UI.
 * Shows usage percentage with color-coded indicators.
 */

import React from "react"
import { Box, Text } from "ink"

import type { ContextStats } from "@/lib/context/types.js"
import { getUsageLevel, getUsageColor, formatContextStatsCompact } from "@/lib/context/stats.js"

interface ContextStatsDisplayProps {
	/** Context statistics */
	stats: ContextStats | null
	/** Whether to show compact format */
	compact?: boolean
	/** Whether to show detailed breakdown */
	detailed?: boolean
}

/**
 * Display context usage statistics
 */
export const ContextStatsDisplay: React.FC<ContextStatsDisplayProps> = ({
	stats,
	compact = false,
	detailed = false,
}) => {
	if (!stats) {
		return (
			<Box>
				<Text dimColor>Context: --</Text>
			</Box>
		)
	}

	const level = getUsageLevel(stats.usagePercentage)
	const color = getUsageColor(level)

	// Compact format: just percentage
	if (compact) {
		return (
			<Box>
				<Text color={color}>{formatContextStatsCompact(stats)}</Text>
			</Box>
		)
	}

	// Detailed format: full breakdown
	if (detailed) {
		return (
			<Box flexDirection="column">
				<Box>
					<Text>Context Window: </Text>
					<Text color={color}>{stats.contextWindow.toLocaleString()} tokens</Text>
				</Box>
				<Box>
					<Text>Visible: </Text>
					<Text color={color}>
						{stats.visibleTokens.toLocaleString()} tokens ({stats.visibleMessages} messages)
					</Text>
				</Box>
				{stats.hiddenMessages > 0 && (
					<Box>
						<Text>Hidden: </Text>
						<Text dimColor>
							{(stats.totalTokens - stats.visibleTokens).toLocaleString()} tokens ({stats.hiddenMessages}{" "}
							messages)
						</Text>
					</Box>
				)}
				<Box>
					<Text>Usage: </Text>
					<Text color={color}>{stats.usagePercentage}%</Text>
				</Box>
			</Box>
		)
	}

	// Standard format: percentage with indicator
	return (
		<Box>
			<Text>Context: </Text>
			<Text color={color}>{stats.usagePercentage}%</Text>
			{stats.hiddenMessages > 0 && <Text dimColor> ({stats.hiddenMessages} hidden)</Text>}
		</Box>
	)
}

export default ContextStatsDisplay
