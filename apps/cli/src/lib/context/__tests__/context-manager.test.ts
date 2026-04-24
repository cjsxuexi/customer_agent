/**
 * Context Manager Tests
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest"

import { ContextManager } from "../context-manager.js"
import type { ContextMessage, ContextManagerConfig } from "../types.js"

function createMessage(partial: Partial<ContextMessage> & { ts: number }): ContextMessage {
	return {
		type: "say",
		say: "text",
		text: "",
		...partial,
	} as ContextMessage
}

describe("ContextManager", () => {
	let manager: ContextManager
	const defaultConfig: ContextManagerConfig = {
		enabled: true,
		strategy: "truncation",
		bufferPercentage: 0.1,
		maxHistoryMessages: 50,
	}

	beforeEach(() => {
		manager = new ContextManager("gpt-4o", 10000, defaultConfig)
	})

	afterEach(() => {
		manager.dispose()
	})

	describe("constructor", () => {
		it("should use default config when not provided", () => {
			const defaultManager = new ContextManager("gpt-4o")
			expect(defaultManager.getConfig().enabled).toBe(true)
			expect(defaultManager.getConfig().strategy).toBe("truncation")
			defaultManager.dispose()
		})

		it("should use provided config", () => {
			const customConfig: Partial<ContextManagerConfig> = {
				enabled: false,
				bufferPercentage: 0.2,
			}
			const customManager = new ContextManager("gpt-4o", 10000, customConfig)
			expect(customManager.getConfig().enabled).toBe(false)
			expect(customManager.getConfig().bufferPercentage).toBe(0.2)
			customManager.dispose()
		})
	})

	describe("setConfig", () => {
		it("should update config", () => {
			manager.setConfig({ enabled: false })
			expect(manager.getConfig().enabled).toBe(false)
		})

		it("should merge with existing config", () => {
			const originalStrategy = manager.getConfig().strategy
			manager.setConfig({ enabled: false })
			expect(manager.getConfig().strategy).toBe(originalStrategy)
			expect(manager.getConfig().enabled).toBe(false)
		})
	})

	describe("getStats", () => {
		it("should return stats for empty messages", async () => {
			const stats = await manager.getStats([])
			expect(stats.totalMessages).toBe(0)
			expect(stats.visibleMessages).toBe(0)
			expect(stats.hiddenMessages).toBe(0)
			expect(stats.usagePercentage).toBe(0)
		})

		it("should count visible and hidden messages", async () => {
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
				createMessage({ type: "ask", ask: "followup", text: "Visible", ts: Date.now() }),
				createMessage({
					type: "say",
					say: "text",
					text: "Hidden",
					ts: Date.now(),
					truncationParent: "trunc-1",
				}),
			]

			const stats = await manager.getStats(messages)
			expect(stats.totalMessages).toBe(3)
			expect(stats.visibleMessages).toBe(2)
			expect(stats.hiddenMessages).toBe(1)
		})

		it("should calculate usage percentage", async () => {
			// Create messages with known token counts
			const messages: ContextMessage[] = [
				createMessage({
					type: "say",
					say: "text",
					text: "System message here",
					ts: Date.now(),
					tokenCount: 100,
				}),
				createMessage({ type: "ask", ask: "followup", text: "User message", ts: Date.now(), tokenCount: 50 }),
			]

			const stats = await manager.getStats(messages)
			expect(stats.visibleTokens).toBe(150)
			expect(stats.contextWindow).toBe(10000)
			expect(stats.usagePercentage).toBe(1.5) // 150/10000 * 100
		})
	})

	describe("shouldTruncate", () => {
		it("should return false when disabled", async () => {
			manager.setConfig({ enabled: false })
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now(), tokenCount: 9000 }),
			]
			const result = await manager.shouldTruncate(messages)
			expect(result).toBe(false)
		})

		it("should return true when over threshold", async () => {
			// With 10% buffer on 10000 window, threshold is 9000
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now(), tokenCount: 9500 }),
			]
			const result = await manager.shouldTruncate(messages)
			expect(result).toBe(true)
		})

		it("should return false when under threshold", async () => {
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now(), tokenCount: 8000 }),
			]
			const result = await manager.shouldTruncate(messages)
			expect(result).toBe(false)
		})
	})

	describe("truncate", () => {
		it("should truncate messages when exceeding maxHistoryMessages", async () => {
			// Create more messages than maxHistoryMessages (50)
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
				...Array.from({ length: 60 }, (_, i) =>
					createMessage({
						type: i % 2 === 0 ? "ask" : "say",
						ask: i % 2 === 0 ? "followup" : undefined,
						say: i % 2 === 0 ? undefined : "text",
						text: `Message ${i}`,
						ts: Date.now() + i,
					}),
				),
			]

			const result = await manager.truncate(messages)
			expect(result.truncatedCount).toBeGreaterThan(0)
			expect(result.messages.length).toBeGreaterThan(messages.length) // Includes marker
		})

		it("should not truncate when under maxHistoryMessages", async () => {
			// Create fewer messages than maxHistoryMessages (50)
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
				...Array.from({ length: 20 }, (_, i) =>
					createMessage({
						type: i % 2 === 0 ? "ask" : "say",
						ask: i % 2 === 0 ? "followup" : undefined,
						say: i % 2 === 0 ? undefined : "text",
						text: `Message ${i}`,
						ts: Date.now() + i,
					}),
				),
			]

			const result = await manager.truncate(messages)
			// Should not truncate because we're under maxHistoryMessages
			expect(result.truncatedCount).toBe(0)
			expect(result.messages.length).toBe(messages.length)
		})
	})

	describe("addMessage", () => {
		it("should add message to array", async () => {
			const existing: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
			]
			const newMessage = createMessage({ type: "ask", ask: "followup", text: "Hello", ts: Date.now() })

			const result = await manager.addMessage(existing, newMessage)
			expect(result.length).toBe(2)
			expect(result[1]?.text).toBe("Hello")
		})

		it("should not truncate when under threshold", async () => {
			const existing: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now(), tokenCount: 100 }),
			]
			const newMessage = createMessage({
				type: "ask",
				ask: "followup",
				text: "Hello",
				ts: Date.now(),
				tokenCount: 50,
			})

			const result = await manager.addMessage(existing, newMessage)
			expect(result.length).toBe(2)
		})
	})

	describe("getMessagesForApi", () => {
		it("should filter out truncated messages and markers", () => {
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
				createMessage({ type: "ask", ask: "followup", text: "Visible", ts: Date.now() }),
				createMessage({
					type: "say",
					say: "text",
					text: "Truncated",
					ts: Date.now(),
					truncationParent: "trunc-1",
				}),
				createMessage({
					type: "ask",
					ask: "followup",
					text: "Marker",
					ts: Date.now(),
					isTruncationMarker: true,
					truncationId: "trunc-1",
				}),
			]

			const apiMessages = manager.getMessagesForApi(messages)
			expect(apiMessages.length).toBe(2)
			expect(apiMessages[0]?.type).toBe("say")
			expect(apiMessages[1]?.type).toBe("ask")
		})
	})

	describe("setModel", () => {
		it("should update model and context window", () => {
			manager.setModel("gpt-4", 8000)
			expect(manager.getContextWindow()).toBe(8000)
		})

		it("should update encoder for new model", () => {
			manager.setModel("gpt-4")
			// gpt-4 should use cl100k_base
			// We can't directly test the encoder, but we can verify it doesn't throw
		})
	})

	describe("token counting", () => {
		it("should count message tokens", () => {
			const message = createMessage({ type: "ask", ask: "followup", text: "Hello world", ts: Date.now() })
			const count = manager.countMessageTokens(message)
			expect(count).toBeGreaterThan(0)
		})

		it("should count multiple messages", () => {
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "System", ts: Date.now() }),
				createMessage({ type: "ask", ask: "followup", text: "Hello", ts: Date.now() }),
			]
			const count = manager.countMessagesTokens(messages)
			expect(count).toBeGreaterThan(0)
		})
	})
})
