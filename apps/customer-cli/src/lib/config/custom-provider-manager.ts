/**
 * Custom Provider Manager
 *
 * 复用 Roo Code 主项目的 custom-providers.json 配置管理逻辑
 * 配置文件位置: C:\Users\PC\.roo\custom-providers.json
 */

import fs from "fs/promises"
import path from "path"
import os from "os"

export type ApiFormat = "openai" | "anthropic"

export interface CustomProviderConfig {
	id: string
	name: string
	format: ApiFormat
	baseUrl: string
	apiKey?: string
	defaultModel: string
	models?: string[]
	headers?: Record<string, string>
	streamingEnabled?: boolean
}

export type ConfigVersion = "1.0"

/**
 * Customer-CLI 专属配置
 */
export interface CustomerCliConfig {
	/** 默认 AI 提供商 */
	defaultProvider?: string
	/** 默认模型 */
	defaultModel?: string
	/** CLI 默认选项 */
	cliOptions?: {
		/** 默认模式: code, architect, ask, debug */
		mode?: string
		/** 默认工作区路径 */
		workspace?: string
		/** 是否自动退出 */
		exitOnComplete?: boolean
	}
	/** UI 偏好设置 */
	uiPreferences?: {
		/** 主题: dark, light */
		theme?: string
		/** 颜色方案 */
		colorScheme?: string
		/** 是否启用动画 */
		animations?: boolean
	}
	/** 会话默认设置 */
	sessionDefaults?: {
		/** 会话保存路径 */
		savePath?: string
		/** 最大历史消息数 */
		maxHistory?: number
		/** 是否自动保存 */
		autoSave?: boolean
	}
}

export interface CustomProvidersConfig {
	/** Version of the config format */
	version: ConfigVersion
	/** Global API key for all providers (can use env var placeholder, individual provider apiKey will override this) */
	globalApiKey?: string
	/** List of custom providers */
	providers: CustomProviderConfig[]
	/** Customer-CLI 专属配置 */
	customerCli?: CustomerCliConfig
}

export interface ResolvedCustomProvider extends Omit<CustomProviderConfig, "apiKey"> {
	/** Resolved API key (env vars expanded) */
	resolvedApiKey: string
}

/**
 * 获取配置目录路径
 */
function getConfigDir(): string {
	const homeDir = os.homedir()
	return path.join(homeDir, ".roo")
}

/**
 * 获取环境变量值
 * 支持 Windows 系统环境变量
 */
function getEnvVar(name: string): string | undefined {
	// 首先尝试 process.env
	if (process.env[name] !== undefined) {
		return process.env[name]
	}

	// Windows 系统环境变量通过 process.env 已经可访问
	// 不需要额外处理
	return undefined
}

/**
 * 展开环境变量
 * 支持 ${ENV_VAR} 和 $ENV_VAR 语法
 */
export function expandEnvVars(str: string): string {
	// 替换 ${ENV_VAR} 语法
	let result = str.replace(/\$\{([^}]+)\}/g, (_, envVar) => {
		return getEnvVar(envVar) || ""
	})

	// 替换 $ENV_VAR 语法
	result = result.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (match, envVar) => {
		const value = getEnvVar(envVar)
		if (value !== undefined) {
			return value
		}
		return match
	})

	return result
}

/**
 * 验证 API 格式
 */
export function isValidApiFormat(format: string): format is ApiFormat {
	return format === "openai" || format === "anthropic"
}

/**
 * 验证自定义提供商配置
 */
export function validateCustomProvider(config: unknown, hasGlobalApiKey = false): config is CustomProviderConfig {
	if (typeof config !== "object" || config === null) {
		return false
	}

	const provider = config as Record<string, unknown>

	// 必填字段
	if (typeof provider.id !== "string" || provider.id.length === 0) {
		return false
	}
	if (typeof provider.name !== "string" || provider.name.length === 0) {
		return false
	}
	if (!isValidApiFormat(provider.format as string)) {
		return false
	}
	if (typeof provider.baseUrl !== "string" || provider.baseUrl.length === 0) {
		return false
	}
	// 如果没有 globalApiKey，则 apiKey 必填
	if (!hasGlobalApiKey) {
		if (typeof provider.apiKey !== "string" || provider.apiKey.length === 0) {
			return false
		}
	} else {
		// 如果有 globalApiKey，apiKey 可选，但如果提供必须是字符串
		if (provider.apiKey !== undefined && (typeof provider.apiKey !== "string" || provider.apiKey.length === 0)) {
			return false
		}
	}
	if (typeof provider.defaultModel !== "string" || provider.defaultModel.length === 0) {
		return false
	}

	// 可选字段验证
	if (provider.models !== undefined && !Array.isArray(provider.models)) {
		return false
	}
	if (provider.headers !== undefined && typeof provider.headers !== "object") {
		return false
	}

	return true
}

/**
 * 验证 CustomerCliConfig
 */
export function validateCustomerCliConfig(config: unknown): config is CustomerCliConfig {
	if (typeof config !== "object" || config === null) {
		return false
	}

	const cli = config as Record<string, unknown>

	// 验证 cliOptions
	if (cli.cliOptions !== undefined) {
		if (typeof cli.cliOptions !== "object") {
			return false
		}
		const options = cli.cliOptions as Record<string, unknown>
		if (options.mode !== undefined && typeof options.mode !== "string") {
			return false
		}
		if (options.workspace !== undefined && typeof options.workspace !== "string") {
			return false
		}
		if (options.exitOnComplete !== undefined && typeof options.exitOnComplete !== "boolean") {
			return false
		}
	}

	// 验证 uiPreferences
	if (cli.uiPreferences !== undefined) {
		if (typeof cli.uiPreferences !== "object") {
			return false
		}
		const prefs = cli.uiPreferences as Record<string, unknown>
		if (prefs.theme !== undefined && typeof prefs.theme !== "string") {
			return false
		}
		if (prefs.colorScheme !== undefined && typeof prefs.colorScheme !== "string") {
			return false
		}
		if (prefs.animations !== undefined && typeof prefs.animations !== "boolean") {
			return false
		}
	}

	// 验证 sessionDefaults
	if (cli.sessionDefaults !== undefined) {
		if (typeof cli.sessionDefaults !== "object") {
			return false
		}
		const defaults = cli.sessionDefaults as Record<string, unknown>
		if (defaults.savePath !== undefined && typeof defaults.savePath !== "string") {
			return false
		}
		if (defaults.maxHistory !== undefined && typeof defaults.maxHistory !== "number") {
			return false
		}
		if (defaults.autoSave !== undefined && typeof defaults.autoSave !== "boolean") {
			return false
		}
	}

	return true
}

/**
 * 验证配置文件
 */
export function validateCustomProvidersConfig(config: unknown): config is CustomProvidersConfig {
	if (typeof config !== "object" || config === null) {
		return false
	}

	const root = config as Record<string, unknown>

	// 检查版本
	if (root.version !== "1.0") {
		return false
	}

	// 检查 globalApiKey
	if (root.globalApiKey !== undefined && (typeof root.globalApiKey !== "string" || root.globalApiKey.length === 0)) {
		return false
	}

	// 检查 providers 数组
	if (!Array.isArray(root.providers)) {
		return false
	}

	const hasGlobalApiKey = typeof root.globalApiKey === "string" && root.globalApiKey.length > 0

	// 验证每个 provider
	for (let i = 0; i < root.providers.length; i++) {
		if (!validateCustomProvider(root.providers[i], hasGlobalApiKey)) {
			console.warn(`[CustomerCLI] Warning: Invalid custom provider at index ${i}`)
			return false
		}
	}

	// 验证 customerCli 配置（如果存在）
	if (root.customerCli !== undefined && !validateCustomerCliConfig(root.customerCli)) {
		console.warn("[CustomerCLI] Warning: Invalid customerCli configuration")
		return false
	}

	return true
}

/**
 * Custom Provider Manager
 * 采用单例模式 + 缓存设计
 */
export class CustomProviderManager {
	private static instance: CustomProviderManager | null = null

	/** 缓存的配置 */
	private cachedConfig: CustomProvidersConfig | null = null

	/** 配置文件路径 */
	private readonly configPath: string

	private constructor() {
		this.configPath = path.join(getConfigDir(), "custom-providers.json")
	}

	/**
	 * 获取单例实例
	 */
	public static getInstance(): CustomProviderManager {
		if (!CustomProviderManager.instance) {
			CustomProviderManager.instance = new CustomProviderManager()
		}
		return CustomProviderManager.instance
	}

	/**
	 * 重置单例（主要用于测试）
	 */
	public static resetInstance(): void {
		CustomProviderManager.instance = null
	}

	/**
	 * 获取配置文件路径
	 */
	public getConfigPath(): string {
		return this.configPath
	}

	/**
	 * 检查缓存是否有效
	 */
	private isCacheValid(): boolean {
		return this.cachedConfig !== null
	}

	/**
	 * 从文件加载配置
	 */
	private async loadFromFile(): Promise<CustomProvidersConfig | null> {
		try {
			const data = await fs.readFile(this.configPath, "utf-8")
			const config = JSON.parse(data) as CustomProvidersConfig

			if (!validateCustomProvidersConfig(config)) {
				console.warn("[CustomerCLI] Warning: Invalid custom providers config file")
				return null
			}

			return config
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === "ENOENT") {
				// 文件不存在，返回空配置
				return { version: "1.0", providers: [] }
			}
			throw error
		}
	}

	/**
	 * 获取配置（带缓存）
	 */
	public async getConfig(): Promise<CustomProvidersConfig> {
		if (this.isCacheValid() && this.cachedConfig) {
			return this.cachedConfig
		}

		const config = await this.loadFromFile()
		if (config) {
			this.cachedConfig = config
		}

		return this.cachedConfig || { version: "1.0", providers: [] }
	}

	/**
	 * 强制刷新配置
	 */
	public async refresh(): Promise<CustomProvidersConfig> {
		this.cachedConfig = null
		return this.getConfig()
	}

	/**
	 * 获取所有 providers
	 */
	public async getProviders(): Promise<CustomProviderConfig[]> {
		const config = await this.getConfig()
		return config.providers || []
	}

	/**
	 * 获取全局 API Key
	 */
	public async getGlobalApiKey(): Promise<string | undefined> {
		const config = await this.getConfig()
		return config.globalApiKey
	}

	/**
	 * 根据 ID 获取 provider
	 */
	public async getProvider(id: string): Promise<CustomProviderConfig | undefined> {
		const config = await this.getConfig()
		const provider = config.providers?.find((p) => p.id === id)

		if (!provider) {
			return undefined
		}

		// 如果 provider 没有 apiKey，使用 globalApiKey
		if (!provider.apiKey && config.globalApiKey) {
			return {
				...provider,
				apiKey: config.globalApiKey,
			}
		}

		return provider
	}

	/**
	 * 检查 provider 是否存在
	 */
	public async hasProvider(id: string): Promise<boolean> {
		const provider = await this.getProvider(id)
		return provider !== undefined
	}

	/**
	 * 获取所有 provider IDs
	 */
	public async getProviderIds(): Promise<string[]> {
		const providers = await this.getProviders()
		return providers.map((p) => p.id)
	}

	/**
	 * 解析 provider（展开环境变量）
	 */
	public async resolveProvider(id: string): Promise<ResolvedCustomProvider | undefined> {
		const provider = await this.getProvider(id)
		if (!provider) {
			return undefined
		}

		return {
			...provider,
			resolvedApiKey: expandEnvVars(provider.apiKey || ""),
		}
	}

	/**
	 * 获取 Customer-CLI 专属配置
	 */
	public async getCustomerCliConfig(): Promise<CustomerCliConfig | undefined> {
		const config = await this.getConfig()
		return config.customerCli
	}

	/**
	 * 保存配置
	 */
	public async saveConfig(config: CustomProvidersConfig): Promise<void> {
		const configDir = path.dirname(this.configPath)
		await fs.mkdir(configDir, { recursive: true })

		await fs.writeFile(this.configPath, JSON.stringify(config, null, 2), {
			mode: 0o600,
		})

		// 清除缓存
		this.cachedConfig = null
	}

	/**
	 * 添加或更新 provider
	 */
	public async upsertProvider(provider: CustomProviderConfig): Promise<void> {
		const config = await this.getConfig()
		const providers = [...(config.providers || [])]
		const existingIndex = providers.findIndex((p) => p.id === provider.id)

		if (existingIndex >= 0) {
			providers[existingIndex] = provider
		} else {
			providers.push(provider)
		}

		await this.saveConfig({
			...config,
			providers,
		})
	}

	/**
	 * 删除 provider
	 */
	public async removeProvider(id: string): Promise<boolean> {
		const config = await this.getConfig()
		const providers = config.providers || []
		const filtered = providers.filter((p) => p.id !== id)

		if (filtered.length === providers.length) {
			return false
		}

		await this.saveConfig({
			...config,
			providers: filtered,
		})
		return true
	}

	/**
	 * 更新 Customer-CLI 专属配置
	 */
	public async updateCustomerCliConfig(customerCli: CustomerCliConfig): Promise<void> {
		const config = await this.getConfig()
		await this.saveConfig({
			...config,
			customerCli,
		})
	}

	/**
	 * 清除缓存
	 */
	public clearCache(): void {
		this.cachedConfig = null
	}
}

/**
 * 便捷函数：获取 Manager 实例
 */
export function getCustomProviderManager(): CustomProviderManager {
	return CustomProviderManager.getInstance()
}

/**
 * 便捷函数：获取 provider
 */
export async function getCustomProvider(id: string): Promise<CustomProviderConfig | undefined> {
	return getCustomProviderManager().getProvider(id)
}

/**
 * 便捷函数：检查是否为自定义 provider
 */
export async function isCustomProvider(id: string): Promise<boolean> {
	return getCustomProviderManager().hasProvider(id)
}

/**
 * 便捷函数：获取所有 provider IDs
 */
export async function getCustomProviderIds(): Promise<string[]> {
	return getCustomProviderManager().getProviderIds()
}

/**
 * 便捷函数：解析 provider
 */
export async function resolveCustomProvider(id: string): Promise<ResolvedCustomProvider | undefined> {
	return getCustomProviderManager().resolveProvider(id)
}

/**
 * 便捷函数：获取 Customer-CLI 配置
 */
export async function getCustomerCliConfig(): Promise<CustomerCliConfig | undefined> {
	return getCustomProviderManager().getCustomerCliConfig()
}
