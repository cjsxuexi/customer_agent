import fs from "fs/promises"
import path from "path"

import type {
	CustomProvidersConfig,
	CustomProviderConfig,
	ResolvedCustomProvider,
} from "@/types/custom-provider.js"
import { validateCustomProvidersConfig, expandEnvVars } from "@/types/custom-provider.js"

import { getConfigDir } from "./index.js"

/**
 * Custom Provider Manager
 * 
 * 采用单例模式 + 缓存设计，类似 Spring MVC 的 Bean 管理方式
 * - 首次访问时懒加载配置
 * - 提供缓存机制避免重复读取文件
 * - 支持手动刷新配置
 * - 支持配置变更监听（可选扩展）
 */
export class CustomProviderManager {
	private static instance: CustomProviderManager | null = null

	/** 缓存的配置 */
	private cachedConfig: CustomProvidersConfig | null = null

	/** 配置文件路径 */
	private readonly configPath: string

	/**
	 * 私有构造函数，防止外部直接实例化
	 */
	private constructor() {
		this.configPath = path.join(getConfigDir(), "custom-providers.json")
	}

	/**
	 * 获取单例实例（全局唯一入口）
	 * 类似 Spring 的 @Autowired 或 getBean()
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
	 * 缓存永久有效，除非手动刷新或保存配置
	 */
	private isCacheValid(): boolean {
		return this.cachedConfig !== null
	}

	/**
	 * 从文件加载配置（内部方法）
	 */
	private async loadFromFile(): Promise<CustomProvidersConfig | null> {
		try {
			const data = await fs.readFile(this.configPath, "utf-8")
			const config = JSON.parse(data) as CustomProvidersConfig

			if (!validateCustomProvidersConfig(config)) {
				console.warn("[CLI] Warning: Invalid custom providers config file")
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
	 * 懒加载：首次调用时从文件读取，后续从缓存获取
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
	 * 强制刷新配置（清除缓存并重新加载）
	 * 类似 Spring 的 @RefreshScope
	 */
	public async refresh(): Promise<CustomProvidersConfig> {
		this.cachedConfig = null
		return this.getConfig()
	}

	/**
	 * 获取所有 providers（从缓存）
	 */
	public async getProviders(): Promise<CustomProviderConfig[]> {
		const config = await this.getConfig()
		return config.providers || []
	}

	/**
	 * 获取全局 API Key（从缓存）
	 */
	public async getGlobalApiKey(): Promise<string | undefined> {
		const config = await this.getConfig()
		return config.globalApiKey
	}

	/**
	 * 根据 ID 获取 provider（从缓存）
	 * 自动应用 globalApiKey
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
	 * 保存配置（会清除缓存）
	 */
	public async saveConfig(config: CustomProvidersConfig): Promise<void> {
		const configDir = path.dirname(this.configPath)
		await fs.mkdir(configDir, { recursive: true })

		await fs.writeFile(this.configPath, JSON.stringify(config, null, 2), {
			mode: 0o600,
		})

		// 清除缓存，下次读取时重新加载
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
	 * 清除缓存（不重新加载）
	 */
	public clearCache(): void {
		this.cachedConfig = null
	}
}

/**
 * 便捷函数：获取 Manager 实例
 * 类似 Spring 的 getBean()
 */
export function getCustomProviderManager(): CustomProviderManager {
	return CustomProviderManager.getInstance()
}

/**
 * 便捷函数：获取 provider（使用缓存）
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
