/**
 * Token Counter Tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"

import {
	TokenCounter,
	createTokenCounterForModel,
	inferEncoderFromModelId,
	getEncoderForModel,
} from "../token-counter.js"
import { loadEncoderConfigFromFile, createContextManager } from "../context-manager.js"
import type { ContextMessage, TiktokenEncoderConfig } from "../types.js"
import { getCustomProviderManager } from "@/lib/storage/custom-provider-manager.js"

// Mock the custom-provider-manager module
vi.mock("@/lib/storage/custom-provider-manager.js", () => ({
	getCustomProviderManager: vi.fn(),
}))

function createMessage(partial: Partial<ContextMessage> & { ts: number }): ContextMessage {
	return {
		type: "say",
		say: "text",
		text: "",
		...partial,
	} as ContextMessage
}

describe("TokenCounter", () => {
	let counter: TokenCounter

	beforeEach(() => {
		counter = new TokenCounter()
	})

	afterEach(() => {
		counter.dispose()
	})

	describe("countTokens", () => {
		it("should return 0 for empty string", () => {
			expect(counter.countTokens("")).toBe(0)
		})

		it("should count tokens for simple text", () => {
			const text = "Hello world"
			const count = counter.countTokens(text)
			// Should be > 0 and reasonable for the text length
			expect(count).toBeGreaterThan(0)
			expect(count).toBeLessThan(50)
		})

		it("should count tokens for longer text", () => {
			const text = "This is a longer piece of text that should have more tokens."
			const count = counter.countTokens(text)
			expect(count).toBeGreaterThan(5)
		})

		it("should be consistent for same text", () => {
			const text = "Test consistency"
			const count1 = counter.countTokens(text)
			const count2 = counter.countTokens(text)
			expect(count1).toBe(count2)
		})
	})

	describe("countMessageTokens", () => {
		it("should count tokens for string content", () => {
			const message = createMessage({ type: "ask", ask: "followup", text: "Hello world", ts: Date.now() })
			const count = counter.countMessageTokens(message)
			expect(count).toBeGreaterThan(0)
		})

		it("should use cached tokenCount if available", () => {
			const message = createMessage({
				type: "ask",
				ask: "followup",
				text: "Hello world",
				ts: Date.now(),
				tokenCount: 42,
			})
			const count = counter.countMessageTokens(message)
			expect(count).toBe(42)
		})
	})

	describe("countMessagesTokens", () => {
		it("should sum tokens for multiple messages", () => {
			const messages: ContextMessage[] = [
				createMessage({ type: "say", say: "text", text: "You are a helpful assistant", ts: Date.now() }),
				createMessage({ type: "ask", ask: "followup", text: "Hello", ts: Date.now() }),
				createMessage({ type: "say", say: "text", text: "Hi there!", ts: Date.now() }),
			]
			const count = counter.countMessagesTokens(messages)
			expect(count).toBeGreaterThan(0)
		})

		it("should return 0 for empty array", () => {
			const count = counter.countMessagesTokens([])
			expect(count).toBe(0)
		})
	})

	describe("caching", () => {
		it("should cache token counts", () => {
			const text = "Test caching"
			const count1 = counter.countTokens(text)
			const count2 = counter.countTokens(text)
			expect(count1).toBe(count2)
		})

		it("should clear cache when requested", () => {
			const text = "Test clear cache"
			counter.countTokens(text)
			counter.clearCache()
			// After clearing, should still work
			const count = counter.countTokens(text)
			expect(count).toBeGreaterThan(0)
		})
	})

	describe("encoder switching", () => {
		it("should allow changing encoder", () => {
			counter.setEncoder("cl100k_base")
			expect(counter.getEncoderName()).toBe("cl100k_base")
		})

		it("should clear cache when encoder changes", () => {
			const text = "Test encoder switch"
			counter.countTokens(text)
			counter.setEncoder("cl100k_base")
			// Cache should be cleared
			expect(counter.getEncoderName()).toBe("cl100k_base")
		})
	})
})

describe("inferEncoderFromModelId", () => {
	it("should infer o200k_base for gpt-4o models", () => {
		expect(inferEncoderFromModelId("gpt-4o")).toBe("o200k_base")
		expect(inferEncoderFromModelId("gpt-4o-mini")).toBe("o200k_base")
		expect(inferEncoderFromModelId("gpt-4o-2024-08-06")).toBe("o200k_base")
	})

	it("should infer cl100k_base for gpt-4 models", () => {
		expect(inferEncoderFromModelId("gpt-4")).toBe("cl100k_base")
		expect(inferEncoderFromModelId("gpt-4-turbo")).toBe("cl100k_base")
	})

	it("should infer cl100k_base for gpt-3.5 models", () => {
		expect(inferEncoderFromModelId("gpt-3.5-turbo")).toBe("cl100k_base")
		expect(inferEncoderFromModelId("gpt-3.5-turbo-16k")).toBe("cl100k_base")
	})

	it("should default to o200k_base for unknown models", () => {
		expect(inferEncoderFromModelId("unknown-model")).toBe("o200k_base")
		expect(inferEncoderFromModelId("claude-3-opus")).toBe("o200k_base")
	})
})

describe("getEncoderForModel", () => {
	it("should use config when model is specified", () => {
		const config: TiktokenEncoderConfig = {
			"custom-model": "cl100k_base",
		}
		expect(getEncoderForModel("custom-model", config)).toBe("cl100k_base")
	})

	it("should fall back to auto-inference when not in config", () => {
		const config: TiktokenEncoderConfig = {
			"other-model": "cl100k_base",
		}
		expect(getEncoderForModel("gpt-4o", config)).toBe("o200k_base")
	})

	it("should use default when no config and no match", () => {
		expect(getEncoderForModel("unknown-model", {})).toBe("o200k_base")
	})
})

describe("createTokenCounterForModel", () => {
	it("should create counter with inferred encoder", () => {
		const counter = createTokenCounterForModel("gpt-4o")
		expect(counter.getEncoderName()).toBe("o200k_base")
		counter.dispose()
	})

	it("should create counter with config-specified encoder", () => {
		const config: TiktokenEncoderConfig = {
			"my-model": "cl100k_base",
		}
		const counter = createTokenCounterForModel("my-model", config)
		expect(counter.getEncoderName()).toBe("cl100k_base")
		counter.dispose()
	})
})

describe("loadEncoderConfigFromFile", () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("should load tiktokenEncoders from custom-providers.json", async () => {
		const mockConfig = {
			version: "1.0",
			providers: [],
			customerCli: {
				tiktokenEncoders: {
					"custom-model-1": "cl100k_base",
					"custom-model-2": "o200k_base",
				},
			},
		}

		vi.mocked(getCustomProviderManager).mockReturnValue({
			getConfig: vi.fn().mockResolvedValue(mockConfig),
		} as unknown as ReturnType<typeof getCustomProviderManager>)

		const result = await loadEncoderConfigFromFile()

		expect(result).toEqual({
			"custom-model-1": "cl100k_base",
			"custom-model-2": "o200k_base",
		})
	})

	it("should return undefined when customerCli is not configured", async () => {
		const mockConfig = {
			version: "1.0",
			providers: [],
		}

		vi.mocked(getCustomProviderManager).mockReturnValue({
			getConfig: vi.fn().mockResolvedValue(mockConfig),
		} as unknown as ReturnType<typeof getCustomProviderManager>)

		const result = await loadEncoderConfigFromFile()

		expect(result).toBeUndefined()
	})

	it("should return undefined when tiktokenEncoders is not configured", async () => {
		const mockConfig = {
			version: "1.0",
			providers: [],
			customerCli: {
				contextManagement: {
					enabled: true,
				},
			},
		}

		vi.mocked(getCustomProviderManager).mockReturnValue({
			getConfig: vi.fn().mockResolvedValue(mockConfig),
		} as unknown as ReturnType<typeof getCustomProviderManager>)

		const result = await loadEncoderConfigFromFile()

		expect(result).toBeUndefined()
	})

	it("should return undefined when file read fails", async () => {
		vi.mocked(getCustomProviderManager).mockReturnValue({
			getConfig: vi.fn().mockRejectedValue(new Error("File not found")),
		} as unknown as ReturnType<typeof getCustomProviderManager>)

		const result = await loadEncoderConfigFromFile()

		expect(result).toBeUndefined()
	})
})

describe("createContextManager with custom-providers.json", () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	afterEach(() => {
		vi.clearAllMocks()
	})

	it("should create ContextManager with encoder config from file", async () => {
		const mockConfig = {
			version: "1.0",
			providers: [],
			customerCli: {
				tiktokenEncoders: {
					"my-custom-model": "cl100k_base",
				},
			},
		}

		vi.mocked(getCustomProviderManager).mockReturnValue({
			getConfig: vi.fn().mockResolvedValue(mockConfig),
		} as unknown as ReturnType<typeof getCustomProviderManager>)

		const manager = await createContextManager("my-custom-model", 10000)

		// Verify that the manager was created with the correct encoder
		expect(manager).toBeDefined()
		// The encoder should be cl100k_base as specified in the config
		expect(
			manager.countMessageTokens(createMessage({ type: "say", say: "text", text: "test", ts: Date.now() })),
		).toBeGreaterThan(0)

		manager.dispose()
	})

	it("should use auto-inference when model not in config", async () => {
		const mockConfig = {
			version: "1.0",
			providers: [],
			customerCli: {
				tiktokenEncoders: {
					"other-model": "cl100k_base",
				},
			},
		}

		vi.mocked(getCustomProviderManager).mockReturnValue({
			getConfig: vi.fn().mockResolvedValue(mockConfig),
		} as unknown as ReturnType<typeof getCustomProviderManager>)

		// gpt-4o should use o200k_base via auto-inference, not from config
		const manager = await createContextManager("gpt-4o", 10000)

		expect(manager).toBeDefined()
		manager.dispose()
	})

	it("should work when custom-providers.json has no customerCli section", async () => {
		const mockConfig = {
			version: "1.0",
			providers: [],
		}

		vi.mocked(getCustomProviderManager).mockReturnValue({
			getConfig: vi.fn().mockResolvedValue(mockConfig),
		} as unknown as ReturnType<typeof getCustomProviderManager>)

		const manager = await createContextManager("gpt-4o", 10000)

		expect(manager).toBeDefined()
		manager.dispose()
	})
})
