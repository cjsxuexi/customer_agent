/**
 * Configuration Management Module
 *
 * 统一从 custom-providers.json 读取配置
 * 支持配置优先级：CLI 参数 > 配置文件 > 环境变量 > 默认值
 */

import {
	getCustomProviderManager,
	getCustomProvider,
	isCustomProvider,
	getCustomProviderIds,
	resolveCustomProvider,
	getCustomerCliConfig,
	expandEnvVars,
	CustomProviderManager,
} from "./custom-provider-manager.js"
import type {
	CustomProviderConfig,
	CustomProvidersConfig,
	CustomerCliConfig,
	ResolvedCustomProvider,
	ApiFormat,
} from "./custom-provider-manager.js"

export interface CliOptions {
	/** AI 提供商 */
	provider?: string
	/** AI 模型 */
	model?: string
	/** 运行模式 */
	mode?: string
	/** 工作区路径 */
	workspace?: string
	/** API Key */
	apiKey?: string
	/** 是否自动退出 */
	exitOnComplete?: boolean
}

export interface ResolvedConfig {
	/** AI 提供商 */
	provider: string
	/** AI 模型 */
	model: string
	/** 运行模式 */
	mode: string
	/** 工作区路径 */
	workspace: string
	/** API Key */
	apiKey: string
	/** API Base URL */
	baseUrl: string
	/** API 格式 */
	apiFormat: ApiFormat
	/** 是否自动退出 */
	exitOnComplete: boolean
	/** UI 主题 */
	theme: string
}

// 默认配置
const DEFAULT_CONFIG: ResolvedConfig = {
	provider: "anthropic",
	model: "claude-3-opus-4-6",
	mode: "code",
	workspace: process.cwd(),
	apiKey: "",
	baseUrl: "",
	apiFormat: "anthropic",
	exitOnComplete: false,
	theme: "dark",
}

/**
 * 从环境变量获取 API Key
 */
function getApiKeyFromEnv(provider: string): string | undefined {
	const envVarMap: Record<string, string> = {
		anthropic: "ANTHROPIC_API_KEY",
		openai: "OPENAI_API_KEY",
		siliconflow: "SILICONFLOW_API_KEY",
		deepseek: "DEEPSEEK_API_KEY",
	}

	const envVar = envVarMap[provider]
	if (envVar) {
		return process.env[envVar]
	}

	// 尝试通用格式
	const genericEnvVar = `${provider.toUpperCase()}_API_KEY`
	return process.env[genericEnvVar]
}

/**
 * 合并配置
 * 优先级：CLI 参数 > 配置文件 > 环境变量 > 默认值
 */
export async function resolveConfig(cliOptions: CliOptions = {}): Promise<ResolvedConfig> {
	const manager = getCustomProviderManager()

	// 1. 获取配置文件
	const config = await manager.getConfig()
	const customerCliConfig = config.customerCli

	// 2. 确定 provider（优先级：CLI > customerCli.defaultProvider > providers[0] > 默认值）
	let providerId: string | undefined

	if (cliOptions.provider) {
		// CLI 参数最高优先级
		providerId = cliOptions.provider
	} else if (customerCliConfig?.defaultProvider) {
		// customerCli 配置次之
		providerId = customerCliConfig.defaultProvider
	} else if (config.providers.length > 0 && config.providers[0]) {
		// 使用 providers 列表中的第一个
		providerId = config.providers[0]!.id
	}

	// 3. 获取 provider 配置
	let providerConfig: ResolvedCustomProvider | undefined
	if (providerId) {
		providerConfig = await manager.resolveProvider(providerId)
	}

	// 4. 确定 API Key（优先级：CLI > Provider 配置 > Global API Key > 环境变量）
	let apiKey = ""
	if (cliOptions.apiKey) {
		apiKey = cliOptions.apiKey
	} else if (providerConfig?.resolvedApiKey) {
		apiKey = providerConfig.resolvedApiKey
	} else {
		const globalApiKey = await manager.getGlobalApiKey()
		if (globalApiKey) {
			apiKey = expandEnvVars(globalApiKey)
		}
	}

	// 如果仍然没有 apiKey，尝试从环境变量获取
	if (!apiKey && providerId) {
		apiKey = getApiKeyFromEnv(providerId) || ""
	}

	// 检查 API Key 是否有效（如果 globalApiKey 和 apiKey 都无效，则报错）
	if (!apiKey || apiKey.trim() === "") {
		throw new Error(
			`API Key 未配置或无效。\n` +
				`请检查以下配置之一:\n` +
				`1. 在 custom-providers.json 的 providers 中设置 apiKey\n` +
				`2. 在 custom-providers.json 中设置有效的 globalApiKey（不是环境变量引用）\n` +
				`3. 设置环境变量 ${providerId ? providerId.toUpperCase() + "_API_KEY" : "PROVIDER_API_KEY"}\n` +
				`4. 使用 --api-key 参数提供 API Key\n` +
				`\n配置文件路径: ~/.roo/custom-providers.json`,
		)
	}

	// 5. 合并配置
	const resolved: ResolvedConfig = {
		provider: providerId || DEFAULT_CONFIG.provider,
		model:
			cliOptions.model || customerCliConfig?.defaultModel || providerConfig?.defaultModel || DEFAULT_CONFIG.model,
		mode: cliOptions.mode || customerCliConfig?.cliOptions?.mode || DEFAULT_CONFIG.mode,
		workspace: cliOptions.workspace || customerCliConfig?.cliOptions?.workspace || DEFAULT_CONFIG.workspace,
		apiKey: apiKey || DEFAULT_CONFIG.apiKey,
		baseUrl: providerConfig?.baseUrl || DEFAULT_CONFIG.baseUrl,
		apiFormat: providerConfig?.format || DEFAULT_CONFIG.apiFormat,
		exitOnComplete:
			cliOptions.exitOnComplete ?? customerCliConfig?.cliOptions?.exitOnComplete ?? DEFAULT_CONFIG.exitOnComplete,
		theme: customerCliConfig?.uiPreferences?.theme || DEFAULT_CONFIG.theme,
	}

	return resolved
}

/**
 * 获取可用的 providers 列表
 */
export async function getAvailableProviders(): Promise<Array<{ id: string; name: string; models?: string[] }>> {
	const manager = getCustomProviderManager()
	const providers = await manager.getProviders()

	return providers.map((p) => ({
		id: p.id,
		name: p.name,
		models: p.models,
	}))
}

/**
 * 验证配置是否完整
 */
export function validateConfig(config: ResolvedConfig): { valid: boolean; errors: string[] } {
	const errors: string[] = []

	if (!config.provider) {
		errors.push("Provider is required")
	}

	if (!config.model) {
		errors.push("Model is required")
	}

	if (!config.apiKey) {
		errors.push("API Key is required. Please configure it in custom-providers.json or set environment variable.")
	}

	if (!config.baseUrl && config.provider !== "anthropic" && config.provider !== "openai") {
		errors.push("Base URL is required for custom providers")
	}

	return {
		valid: errors.length === 0,
		errors,
	}
}

export {
	getCustomProviderManager,
	getCustomProvider,
	isCustomProvider,
	getCustomProviderIds,
	resolveCustomProvider,
	getCustomerCliConfig,
	expandEnvVars,
	CustomProviderManager,
}

export type { CustomProviderConfig, CustomProvidersConfig, CustomerCliConfig, ResolvedCustomProvider, ApiFormat }
