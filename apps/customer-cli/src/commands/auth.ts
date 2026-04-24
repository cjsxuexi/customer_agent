import { getCustomProviderManager, getAvailableProviders, expandEnvVars } from "../lib/config/index.js"
import chalk from "chalk"

export const authCommand = {
	async login(options: { provider?: string; apiKey?: string }): Promise<void> {
		const { provider, apiKey } = options
		const manager = getCustomProviderManager()

		// 如果没有指定 provider，显示可用选项
		if (!provider) {
			const providers = await getAvailableProviders()
			if (providers.length === 0) {
				console.log(chalk.red("Error: No providers configured"))
				console.log(chalk.yellow("Please configure providers in ~/.roo/custom-providers.json"))
				process.exit(1)
			}
			console.log(chalk.blue("Available providers:"))
			providers.forEach((p) => {
				console.log(`  - ${p.id}: ${p.name}`)
			})
			console.log(chalk.yellow("\nUsage: ccode auth login --provider <provider-id> --api-key <your-api-key>"))
			process.exit(1)
		}

		// 检查 provider 是否存在
		const existingProvider = await manager.getProvider(provider)
		if (!existingProvider) {
			console.log(chalk.red(`Error: Provider '${provider}' not found in configuration`))
			console.log(chalk.yellow("Please add it to ~/.roo/custom-providers.json"))
			process.exit(1)
		}

		// 如果没有提供 apiKey，显示当前配置
		if (!apiKey) {
			console.log(chalk.blue(`Provider: ${existingProvider.name} (${provider})`))
			console.log(chalk.blue(`Model: ${existingProvider.defaultModel}`))
			console.log(chalk.blue(`Base URL: ${existingProvider.baseUrl}`))

			const config = await manager.getConfig()
			const effectiveApiKey = existingProvider.apiKey || config.globalApiKey

			if (effectiveApiKey) {
				const expandedKey = expandEnvVars(effectiveApiKey)
				if (expandedKey) {
					console.log(
						chalk.green(
							`\n✓ API Key is configured (${effectiveApiKey.startsWith("$") ? "env var" : "direct"})`,
						),
					)
				} else {
					console.log(
						chalk.yellow(`\n⚠ API Key is set but environment variable is not found: ${effectiveApiKey}`),
					)
				}
			} else {
				console.log(chalk.red("\n✗ No API Key configured"))
				console.log(chalk.yellow("Usage: ccode auth login --provider <provider> --api-key <your-api-key>"))
			}
			return
		}

		// 更新 provider 配置
		await manager.upsertProvider({
			...existingProvider,
			apiKey,
		})

		console.log(chalk.green(`✓ Successfully updated API key for ${existingProvider.name}`))
	},

	async logout(): Promise<void> {
		const manager = getCustomProviderManager()
		const config = await manager.getConfig()

		// 清除所有 provider 的 apiKey
		for (const provider of config.providers) {
			if (provider.apiKey) {
				await manager.upsertProvider({
					...provider,
					apiKey: undefined,
				})
			}
		}

		// 清除 globalApiKey
		if (config.globalApiKey) {
			await manager.saveConfig({
				...config,
				globalApiKey: undefined,
			})
		}

		console.log(chalk.green("✓ Successfully logged out from all providers"))
	},

	async status(): Promise<void> {
		const manager = getCustomProviderManager()
		const configPath = manager.getConfigPath()
		const providers = await getAvailableProviders()
		const config = await manager.getConfig()

		console.log(chalk.blue("\nAuthentication Status"))
		console.log(chalk.gray(`Config: ${configPath}\n`))

		if (providers.length === 0) {
			console.log(chalk.yellow("No providers configured"))
			console.log(chalk.gray("Add providers to ~/.roo/custom-providers.json"))
			return
		}

		for (const provider of providers) {
			const p = await manager.getProvider(provider.id)
			const effectiveKey = p?.apiKey || config.globalApiKey

			if (effectiveKey) {
				const expandedKey = expandEnvVars(effectiveKey)
				if (expandedKey) {
					const keySource = p?.apiKey ? "provider" : "global"
					const maskedKey = "***" + expandedKey.slice(-4)
					console.log(`  ${chalk.green("✓")} ${provider.name} (${provider.id})`)
					console.log(`      Key: ${maskedKey} (${keySource})`)
					console.log(`      Model: ${p?.defaultModel || "N/A"}`)
				} else {
					console.log(`  ${chalk.yellow("⚠")} ${provider.name} (${provider.id})`)
					console.log(`      Key: Environment variable not set`)
				}
			} else {
				console.log(`  ${chalk.red("✗")} ${provider.name} (${provider.id})`)
				console.log(`      Key: Not configured`)
			}
			console.log()
		}
	},
}
