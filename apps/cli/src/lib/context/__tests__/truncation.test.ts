/**
 * Truncation Tests
 */

import { describe, it, expect } from "vitest"

import {
	truncateConversation,
	shouldTruncate,
	getVisibleMessages,
	getTruncatedMessages,
	restoreTruncatedMessages,
	removeTruncationMarkers,
} from "../truncation.js"
import type { ContextMessage } from "../types.js"

function createMessage(partial: Partial<ContextMessage> & { ts: number }): ContextMessage {
	return {
		type: "say",
		say: "text",
		text: "",
		...partial,
	} as ContextMessage
}

describe("truncateConversation", () => {
	const createMessages = (count: number): ContextMessage[] => {
		const messages: ContextMessage[] = [
			createMessage({ type: "say", say: "text", text: "You are a helpful assistant", ts: Date.now() }),
		]
		for (let i = 0; i < count; i++) {
			messages.push(
				createMessage({
					type: i % 2 === 0 ? "ask" : "say",
					ask: i % 2 === 0 ? "followup" : undefined,
					say: i % 2 === 0 ? undefined : "text",
					text: `Message ${i + 1}`,
					ts: Date.now() + i,
				}),
			)
		}
		return messages
	}

	it("should not truncate when there are very few messages", () => {
		// With only 2 messages (system + 1 user), nothing should be truncated
		const messages = createMessages(1)
		const result = truncateConversation(messages, { fracToRemove: 0.5 })

		expect(result.truncatedCount).toBe(0)
		expect(result.messages.length).toBe(messages.length)
	})

	it("should preserve system message (first message)", () => {
		const messages = createMessages(20)
		const result = truncateConversation(messages, { fracToRemove: 0.5 })

		// First message should not have truncationParent
		expect(result.messages[0]?.truncationParent).toBeUndefined()
		expect(result.messages[0]?.type).toBe("say")
	})

	it("should mark truncated messages with truncationParent", () => {
		const messages = createMessages(20)
		const result = truncateConversation(messages, { fracToRemove: 0.5 })

		// Some messages should be truncated
		expect(result.truncatedCount).toBeGreaterThan(0)

		// Check that truncated messages have truncationParent
		const truncatedMessages = result.messages.filter((m) => m.truncationParent)
		expect(truncatedMessages.length).toBe(result.truncatedCount)
	})

	it("should insert a truncation marker", () => {
		const messages = createMessages(20)
		const result = truncateConversation(messages, { fracToRemove: 0.5 })

		const marker = result.messages.find((m) => m.isTruncationMarker)
		expect(marker).toBeDefined()
		expect(marker?.type).toBe("say")
		expect(marker?.text).toContain("truncation")
	})

	it("should use maxMessagesToKeep when specified", () => {
		const messages = createMessages(20)
		const result = truncateConversation(messages, { maxMessagesToKeep: 10 })

		// Should keep system + 10 messages = 11 visible
		const visibleCount = result.messages.filter((m) => !m.truncationParent && !m.isTruncationMarker).length
		expect(visibleCount).toBeLessThanOrEqual(11)
	})

	it("should generate unique truncation IDs", () => {
		const messages1 = createMessages(20)
		const messages2 = createMessages(20)

		const result1 = truncateConversation(messages1, { fracToRemove: 0.5 })
		const result2 = truncateConversation(messages2, { fracToRemove: 0.5 })

		expect(result1.truncationId).not.toBe(result2.truncationId)
	})

	it("should not truncate when messagesToRemove is 0", () => {
		const messages = createMessages(2)
		const result = truncateConversation(messages, { fracToRemove: 0.5 })

		expect(result.truncatedCount).toBe(0)
		expect(result.messages.length).toBe(messages.length)
	})
})

describe("shouldTruncate", () => {
	it("should return true when tokens exceed threshold", () => {
		// With 10% buffer on 10000 window, threshold is 9000
		// So 9500 tokens should trigger truncation
		const result = shouldTruncate(9500, 10000, 0.1)
		expect(result).toBe(true)
	})

	it("should return false when tokens are below threshold", () => {
		// With 10% buffer on 10000 window, threshold is 9000
		// So 8500 tokens should NOT trigger truncation
		const result = shouldTruncate(8500, 10000, 0.1)
		expect(result).toBe(false)
	})

	it("should handle different buffer percentages", () => {
		// With 20% buffer, threshold is 8000
		expect(shouldTruncate(8500, 10000, 0.2)).toBe(true)
		expect(shouldTruncate(7500, 10000, 0.2)).toBe(false)
	})
})

describe("getVisibleMessages", () => {
	it("should filter out truncated messages", () => {
		const messages: ContextMessage[] = [
			createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
			createMessage({ type: "ask", ask: "followup", text: "Visible 1", ts: Date.now() }),
			createMessage({ type: "say", say: "text", text: "Truncated", ts: Date.now(), truncationParent: "trunc-1" }),
			createMessage({ type: "ask", ask: "followup", text: "Visible 2", ts: Date.now() }),
		]

		const visible = getVisibleMessages(messages)
		expect(visible.length).toBe(3)
		expect(visible.every((m) => !m.truncationParent)).toBe(true)
	})

	it("should filter out truncation markers", () => {
		const messages: ContextMessage[] = [
			createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
			createMessage({ type: "ask", ask: "followup", text: "Visible", ts: Date.now() }),
			createMessage({
				type: "say",
				say: "text",
				text: "Marker",
				ts: Date.now(),
				isTruncationMarker: true,
				truncationId: "trunc-1",
			}),
		]

		const visible = getVisibleMessages(messages)
		expect(visible.length).toBe(2)
		expect(visible.every((m) => !m.isTruncationMarker)).toBe(true)
	})
})

describe("getTruncatedMessages", () => {
	it("should return only truncated messages", () => {
		const messages: ContextMessage[] = [
			createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
			createMessage({ type: "ask", ask: "followup", text: "Visible", ts: Date.now() }),
			createMessage({ type: "say", say: "text", text: "Truncated", ts: Date.now(), truncationParent: "trunc-1" }),
		]

		const truncated = getTruncatedMessages(messages)
		expect(truncated.length).toBe(1)
		expect(truncated[0]?.text).toBe("Truncated")
	})
})

describe("restoreTruncatedMessages", () => {
	it("should clear truncationParent from all truncated messages", () => {
		const messages: ContextMessage[] = [
			createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
			createMessage({
				type: "ask",
				ask: "followup",
				text: "Truncated",
				ts: Date.now(),
				truncationParent: "trunc-1",
			}),
		]

		const restored = restoreTruncatedMessages(messages)
		expect(restored[1]?.truncationParent).toBeUndefined()
	})

	it("should only restore messages with matching truncationId when specified", () => {
		const messages: ContextMessage[] = [
			createMessage({
				type: "ask",
				ask: "followup",
				text: "Truncated 1",
				ts: Date.now(),
				truncationParent: "trunc-1",
			}),
			createMessage({
				type: "ask",
				ask: "followup",
				text: "Truncated 2",
				ts: Date.now(),
				truncationParent: "trunc-2",
			}),
		]

		const restored = restoreTruncatedMessages(messages, "trunc-1")
		expect(restored[0]?.truncationParent).toBeUndefined()
		expect(restored[1]?.truncationParent).toBe("trunc-2")
	})
})

describe("removeTruncationMarkers", () => {
	it("should remove all truncation markers", () => {
		const messages: ContextMessage[] = [
			createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
			createMessage({
				type: "say",
				say: "text",
				text: "Marker",
				ts: Date.now(),
				isTruncationMarker: true,
				truncationId: "trunc-1",
			}),
			createMessage({ type: "ask", ask: "followup", text: "Normal", ts: Date.now() }),
		]

		const cleaned = removeTruncationMarkers(messages)
		expect(cleaned.length).toBe(2)
		expect(cleaned.every((m) => !m.isTruncationMarker)).toBe(true)
	})
})
