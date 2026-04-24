import { readFile, writeFile, mkdir, access } from "fs/promises"
import { join } from "path"
import { homedir } from "os"
import type { ConfigData, AIProvider } from "../../types/index.js"
import { ConfigError } from "../../types/index.js"

export class ConfigManager {
	private readonly configDir: string
	private readonly configFile: string

	constructor(customDir?: string) {
		this.configDir = customDir ?? join(homedir(), ".customer-cli")
		this.configFile = join(this.configDir, "config.json")
	}

	private async ensureConfigDir(): Promise<void> {
		try {
			await access(this.configDir)
		} catch {
			await mkdir(this.configDir, { recursive: true })
		}
	}

	private async readConfig(): Promise<ConfigData> {
		try {
			await this.ensureConfigDir()
			const data = await readFile(this.configFile, "utf-8")
			const parsed = JSON.parse(data) as ConfigData
			return this.validateConfigData(parsed)
		} catch (error) {
			if (error instanceof ConfigError) {
				throw error
			}
			return {
				apiKeys: {},
				defaultProvider: "anthropic",
			}
		}
	}

	private validateConfigData(data: unknown): ConfigData {
		if (typeof data !== "object" || data === null) {
			throw new ConfigError("Invalid config format: expected object")
		}

		const config = data as Record<string, unknown>

		if (config.apiKeys !== undefined && typeof config.apiKeys !== "object") {
			throw new ConfigError("Invalid config format: apiKeys must be an object")
		}

		const defaultProvider = config.defaultProvider ?? "anthropic"
		if (typeof defaultProvider !== "string") {
			throw new ConfigError("Invalid config format: defaultProvider must be a string")
		}

		return {
			apiKeys: (config.apiKeys as Record<string, string>) ?? {},
			defaultProvider: defaultProvider as AIProvider,
			defaultModel: typeof config.defaultModel === "string" ? config.defaultModel : undefined,
		}
	}

	private async writeConfig(config: ConfigData): Promise<void> {
		await this.ensureConfigDir()
		await writeFile(this.configFile, JSON.stringify(config, null, 2))
	}

	async getApiKey(provider: string): Promise<string | undefined> {
		if (!provider || typeof provider !== "string") {
			throw new ConfigError("Provider must be a non-empty string")
		}

		const config = await this.readConfig()
		return config.apiKeys[provider]
	}

	async setApiKey(provider: string, apiKey: string): Promise<void> {
		if (!provider || typeof provider !== "string") {
			throw new ConfigError("Provider must be a non-empty string")
		}

		if (!apiKey || typeof apiKey !== "string") {
			throw new ConfigError("API key must be a non-empty string")
		}

		const config = await this.readConfig()
		config.apiKeys[provider] = apiKey
		await this.writeConfig(config)
	}

	async clearApiKey(provider: string): Promise<void> {
		if (!provider || typeof provider !== "string") {
			throw new ConfigError("Provider must be a non-empty string")
		}

		const config = await this.readConfig()
		delete config.apiKeys[provider]
		await this.writeConfig(config)
	}

	async clearAllApiKeys(): Promise<void> {
		const config = await this.readConfig()
		config.apiKeys = {}
		await this.writeConfig(config)
	}

	async getDefaultProvider(): Promise<AIProvider> {
		const config = await this.readConfig()
		return config.defaultProvider
	}

	async setDefaultProvider(provider: AIProvider): Promise<void> {
		if (!provider || typeof provider !== "string") {
			throw new ConfigError("Provider must be a non-empty string")
		}

		const config = await this.readConfig()
		config.defaultProvider = provider
		await this.writeConfig(config)
	}

	async getDefaultModel(): Promise<string | undefined> {
		const config = await this.readConfig()
		return config.defaultModel
	}

	async setDefaultModel(model: string): Promise<void> {
		if (!model || typeof model !== "string") {
			throw new ConfigError("Model must be a non-empty string")
		}

		const config = await this.readConfig()
		config.defaultModel = model
		await this.writeConfig(config)
	}
}
