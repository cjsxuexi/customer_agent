import { describe, it, expect, beforeEach } from "vitest"
import { ConfigManager } from "../config.js"
import { rmSync, mkdirSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"
import { ConfigError } from "../../../types/index.js"

describe("ConfigManager", () => {
	let testConfigDir: string
	let target: ConfigManager

	beforeEach(() => {
		// Arrange: Create a unique temp directory for each test
		testConfigDir = join(
			tmpdir(),
			`customer-cli-test-config-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
		)

		// Clean up if exists
		try {
			rmSync(testConfigDir, { recursive: true, force: true })
		} catch {
			// Ignore if doesn't exist
		}

		// Create fresh directory
		mkdirSync(testConfigDir, { recursive: true })

		target = new ConfigManager(testConfigDir)
	})

	describe("getApiKey", () => {
		it("should return API key when provider exists", async () => {
			// Arrange
			const provider = "anthropic"
			const expectedApiKey = "test-api-key"
			await target.setApiKey(provider, expectedApiKey)

			// Act
			const result = await target.getApiKey(provider)

			// Assert
			expect(result).toBe(expectedApiKey)
		})

		it("should return undefined when provider does not exist", async () => {
			// Arrange
			const provider = "non-existent"

			// Act
			const result = await target.getApiKey(provider)

			// Assert
			expect(result).toBeUndefined()
		})

		it("should throw ConfigError when provider is empty string", async () => {
			// Act & Assert
			await expect(target.getApiKey("")).rejects.toThrow(ConfigError)
		})

		it("should throw ConfigError when provider is not a string", async () => {
			// Act & Assert
			await expect(target.getApiKey(123 as unknown as string)).rejects.toThrow(ConfigError)
		})
	})

	describe("setApiKey", () => {
		it("should store API key for provider", async () => {
			// Arrange
			const provider = "anthropic"
			const apiKey = "test-api-key"

			// Act
			await target.setApiKey(provider, apiKey)

			// Assert
			const result = await target.getApiKey(provider)
			expect(result).toBe(apiKey)
		})

		it("should update existing API key", async () => {
			// Arrange
			const provider = "anthropic"
			await target.setApiKey(provider, "old-key")

			// Act
			await target.setApiKey(provider, "new-key")

			// Assert
			const result = await target.getApiKey(provider)
			expect(result).toBe("new-key")
		})

		it("should throw ConfigError when provider is empty", async () => {
			// Act & Assert
			await expect(target.setApiKey("", "api-key")).rejects.toThrow(ConfigError)
		})

		it("should throw ConfigError when API key is empty", async () => {
			// Act & Assert
			await expect(target.setApiKey("anthropic", "")).rejects.toThrow(ConfigError)
		})
	})

	describe("clearApiKey", () => {
		it("should remove API key for provider", async () => {
			// Arrange
			const provider = "anthropic"
			await target.setApiKey(provider, "test-key")

			// Act
			await target.clearApiKey(provider)

			// Assert
			const result = await target.getApiKey(provider)
			expect(result).toBeUndefined()
		})

		it("should not throw when clearing non-existent provider", async () => {
			// Act & Assert
			await expect(target.clearApiKey("non-existent")).resolves.not.toThrow()
		})

		it("should throw ConfigError when provider is empty", async () => {
			// Act & Assert
			await expect(target.clearApiKey("")).rejects.toThrow(ConfigError)
		})
	})

	describe("clearAllApiKeys", () => {
		it("should remove all API keys", async () => {
			// Arrange
			await target.setApiKey("anthropic", "key1")
			await target.setApiKey("openai", "key2")

			// Act
			await target.clearAllApiKeys()

			// Assert
			expect(await target.getApiKey("anthropic")).toBeUndefined()
			expect(await target.getApiKey("openai")).toBeUndefined()
		})

		it("should work when no API keys exist", async () => {
			// Act & Assert
			await expect(target.clearAllApiKeys()).resolves.not.toThrow()
		})
	})

	describe("getDefaultProvider", () => {
		it("should return default provider when not set", async () => {
			// Act
			const result = await target.getDefaultProvider()

			// Assert
			expect(result).toBe("anthropic")
		})

		it("should return custom default provider when set", async () => {
			// Arrange
			await target.setDefaultProvider("openai")

			// Act
			const result = await target.getDefaultProvider()

			// Assert
			expect(result).toBe("openai")
		})
	})

	describe("setDefaultProvider", () => {
		it("should update default provider", async () => {
			// Arrange
			const newProvider = "openai"

			// Act
			await target.setDefaultProvider(newProvider)

			// Assert
			const result = await target.getDefaultProvider()
			expect(result).toBe(newProvider)
		})

		it("should throw ConfigError when provider is empty", async () => {
			// Act & Assert
			await expect(target.setDefaultProvider("" as unknown as "anthropic")).rejects.toThrow(ConfigError)
		})
	})

	describe("getDefaultModel", () => {
		it("should return undefined when not set", async () => {
			// Act
			const result = await target.getDefaultModel()

			// Assert
			expect(result).toBeUndefined()
		})

		it("should return default model when set", async () => {
			// Arrange
			const model = "claude-3-opus"
			await target.setDefaultModel(model)

			// Act
			const result = await target.getDefaultModel()

			// Assert
			expect(result).toBe(model)
		})
	})

	describe("setDefaultModel", () => {
		it("should update default model", async () => {
			// Arrange
			const model = "gpt-4"

			// Act
			await target.setDefaultModel(model)

			// Assert
			const result = await target.getDefaultModel()
			expect(result).toBe(model)
		})

		it("should throw ConfigError when model is empty", async () => {
			// Act & Assert
			await expect(target.setDefaultModel("")).rejects.toThrow(ConfigError)
		})
	})
})
