/**
 * Config Command
 *
 * 管理配置相关命令
 */

import { resolveConfig, validateConfig, getCustomProviderManager, getAvailableProviders } from "../lib/config/index.js"
import { AIProvider } from "../lib/ai/provider.js"

export const configCommand = {
	async show() {
		try {
			const config = await resolveConfig()
			const manager = getCustomProviderManager()
			const configPath = manager.getConfigPath()

			console.log("\nCustomer CLI Configuration")
			console.log("==========================\n")
			console.log(`Config file: ${configPath}\n`)

			console.log("Resolved configuration:")
			console.log(`  Provider: ${config.provider}`)
			console.log(`  Model: ${config.model}`)
			console.log(`  Mode: ${config.mode}`)
			console.log(`  Workspace: ${config.workspace}`)
			console.log(`  API Key: ${config.apiKey ? "***" + config.apiKey.slice(-4) : "Not set"}`)
			console.log(`  Base URL: ${config.baseUrl || "Default"}`)
			console.log(`  API Format: ${config.apiFormat}`)
			console.log(`  Theme: ${config.theme}`)
			console.log(`  Exit on Complete: ${config.exitOnComplete}`)

			const providers = await getAvailableProviders()
			console.log(`\nAvailable providers: ${providers.map((p) => p.id).join(", ")}`)
			console.log()
		} catch (error) {
			console.error("Failed to show configuration:", error instanceof Error ? error.message : String(error))
			process.exit(1)
		}
	},

	async test() {
		try {
			const config = await resolveConfig()
			const validation = validateConfig(config)

			console.log("\nTesting API Connection")
			console.log("======================\n")

			if (!validation.valid) {
				console.log("❌ Configuration is invalid:")
				validation.errors.forEach((err) => console.log(`  - ${err}`))
				console.log()
				process.exit(1)
			}

			console.log(`Provider: ${config.provider}`)
			console.log(`Model: ${config.model}`)
			console.log(`API Format: ${config.apiFormat}`)
			console.log(`Base URL: ${config.baseUrl || "Default"}`)
			console.log(`API Key: ${config.apiKey ? "***" + config.apiKey.slice(-4) : "Not set"}`)

			// 计算实际的 API URL
			let baseUrl = config.baseUrl?.replace(/\/$/, "") || "https://api.openai.com"
			// 如果 baseUrl 已包含 /v1，则不再添加
			if (baseUrl.endsWith("/v1")) {
				baseUrl = baseUrl.slice(0, -3)
			}
			const apiUrl = `${baseUrl}/v1/chat/completions`
			console.log(`API URL: ${apiUrl}`)

			console.log("\nTesting connection...")

			const provider = new AIProvider({
				provider: config.provider,
				model: config.model,
				apiKey: config.apiKey,
				baseUrl: config.baseUrl,
				apiFormat: config.apiFormat,
			})

			const result = await provider.testConnection()

			if (result.success) {
				console.log("\n✅ Connection successful!")
				console.log("You can now use the interactive mode.")
			} else {
				console.log("\n❌ Connection failed:")
				console.log(result.message)
				console.log("\nPlease check your configuration in ~/.roo/custom-providers.json")
			}
			console.log()
		} catch (error) {
			console.error("\n❌ Failed to test connection:", error instanceof Error ? error.message : String(error))
			process.exit(1)
		}
	},
}
