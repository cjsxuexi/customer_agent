/**
 * Context Statistics
 *
 * This module provides utilities for formatting and displaying
 * context usage statistics in the CLI UI.
 */

import type { ContextStats } from "./types.js"

/**
 * Usage level based on percentage
 */
export type UsageLevel = "low" | "medium" | "high" | "critical"

/**
 * Color for UI display based on usage level
 */
export type UsageColor = "green" | "yellow" | "red" | "magenta"

/**
 * Thresholds for usage levels (percentage)
 */
const USAGE_THRESHOLDS = {
	low: 50,
	medium: 75,
	high: 90,
	critical: 100,
}

/**
 * Get usage level from percentage
 *
 * @param percentage - Usage percentage (0-100+)
 * @returns UsageLevel
 */
export function getUsageLevel(percentage: number): UsageLevel {
	if (percentage >= USAGE_THRESHOLDS.critical) {
		return "critical"
	}
	if (percentage >= USAGE_THRESHOLDS.high) {
		return "high"
	}
	if (percentage >= USAGE_THRESHOLDS.medium) {
		return "medium"
	}
	return "low"
}

/**
 * Get color for usage level
 *
 * @param level - Usage level
 * @returns Color name for UI
 */
export function getUsageColor(level: UsageLevel): UsageColor {
	switch (level) {
		case "low":
			return "green"
		case "medium":
			return "yellow"
		case "high":
			return "red"
		case "critical":
			return "magenta"
	}
}

/**
 * Get color directly from percentage
 *
 * @param percentage - Usage percentage
 * @returns Color name
 */
export function getColorForPercentage(percentage: number): UsageColor {
	return getUsageColor(getUsageLevel(percentage))
}

/**
 * Format context stats for display
 *
 * @param stats - Context statistics
 * @returns Formatted string
 */
export function formatContextStats(stats: ContextStats): string {
	const level = getUsageLevel(stats.usagePercentage)
	const color = getUsageColor(level)

	let status: string
	switch (level) {
		case "critical":
			status = "CRITICAL"
			break
		case "high":
			status = "HIGH"
			break
		case "medium":
			status = "MEDIUM"
			break
		default:
			status = "OK"
	}

	return `Context: ${stats.usagePercentage}% (${formatNumber(stats.visibleTokens)}/${formatNumber(stats.contextWindow)}) [${status}]`
}

/**
 * Format context stats compact (for status bar)
 *
 * @param stats - Context statistics
 * @returns Compact formatted string
 */
export function formatContextStatsCompact(stats: ContextStats): string {
	return `${stats.usagePercentage}%`
}

/**
 * Format context stats with hidden message count
 *
 * @param stats - Context statistics
 * @returns Formatted string with hidden count
 */
export function formatContextStatsWithHidden(stats: ContextMessage[]): string {
	const visible = stats.filter((m) => !m.truncationParent && !m.isTruncationMarker).length
	const hidden = stats.filter((m) => m.truncationParent).length

	if (hidden > 0) {
		return `${visible} msgs (${hidden} hidden)`
	}
	return `${visible} msgs`
}

import type { ContextMessage } from "./types.js"

/**
 * Format a number with K/M suffix for large values
 *
 * @param num - Number to format
 * @returns Formatted string
 */
function formatNumber(num: number): string {
	if (num >= 1_000_000) {
		return `${(num / 1_000_000).toFixed(1)}M`
	}
	if (num >= 1_000) {
		return `${(num / 1_000).toFixed(1)}K`
	}
	return num.toString()
}

/**
 * Get detailed stats breakdown
 *
 * @param stats - Context statistics
 * @returns Array of stat lines
 */
export function getDetailedStatsBreakdown(stats: ContextStats): string[] {
	const level = getUsageLevel(stats.usagePercentage)
	const color = getUsageColor(level)

	return [
		`Context Window: ${formatNumber(stats.contextWindow)} tokens`,
		`Visible: ${formatNumber(stats.visibleTokens)} tokens (${stats.visibleMessages} messages)`,
		`Hidden: ${stats.hiddenMessages > 0 ? formatNumber(stats.totalTokens - stats.visibleTokens) : "0"} tokens (${stats.hiddenMessages} messages)`,
		`Usage: ${stats.usagePercentage}%`,
		`Status: ${level.toUpperCase()}`,
	]
}

/**
 * Check if stats indicate truncation occurred
 *
 * @param stats - Context statistics
 * @returns true if messages are hidden
 */
export function hasTruncationOccurred(stats: ContextStats): boolean {
	return stats.hiddenMessages > 0
}

/**
 * Get warning message if usage is high
 *
 * @param stats - Context statistics
 * @returns Warning message or undefined
 */
export function getUsageWarning(stats: ContextStats): string | undefined {
	const level = getUsageLevel(stats.usagePercentage)

	switch (level) {
		case "critical":
			return "Context window full! Old messages are being hidden."
		case "high":
			return "Context usage is high. Truncation may occur soon."
		case "medium":
			return "Context usage is increasing."
		default:
			return undefined
	}
}
