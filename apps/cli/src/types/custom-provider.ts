/**
 * Custom Provider Configuration Types
 *
 * This module defines types for configuring custom API providers
 * that are compatible with OpenAI or Anthropic API formats.
 */

import { execSync } from "child_process"

/**
 * API format types supported by custom providers
 */
export type ApiFormat = "openai" | "anthropic"

/**
 * Custom provider configuration
 * apiKey is optional if globalApiKey is set in CustomProvidersConfig
 */
export interface CustomProviderConfig {
	/** Provider identifier (e.g., "siliconflow", "deepseek", "custom") */
	id: string
	/** Display name for the provider */
	name: string
	/** API format: "openai" or "anthropic" */
	format: ApiFormat
	/** Base URL for the API */
	baseUrl: string
	/** API key (can use env var placeholder like "${ENV_VAR_NAME}", optional if globalApiKey is set) */
	apiKey?: string
	/** Default model to use */
	defaultModel: string
	/** Available models from this provider */
	models?: string[]
	/** Custom headers to include in requests */
	headers?: Record<string, string>
	/** Whether to enable streaming by default */
	streamingEnabled?: boolean
}

/**
 * Supported config versions
 * Add new versions here when introducing breaking changes
 */
export type ConfigVersion = "1.0"

/**
 * Version compatibility and validation rules
 * Define which versions are supported and their validation behavior
 */
interface VersionConfig {
	/** Whether this version is supported */
	supported: boolean
	/** Description of this version */
	description: string
	/** 
	 * Version-specific validation logic
	 * @param root - The parsed config object
	 * @returns true if valid, false otherwise
	 */
	validate?: (root: Record<string, unknown>) => boolean
}

/**
 * Version registry - central place to manage all config versions
 * 
 * EXTENSION POINT 1: Add new versions here
 * When adding a new version:
 * 1. Add to ConfigVersion type above
 * 2. Add entry here with validation logic
 * 3. Implement version-specific validation if needed
 */
const VERSION_REGISTRY: Record<ConfigVersion, VersionConfig> = {
	"1.0": {
		supported: true,
		description: "Initial version with globalApiKey support",
		// Default validation is sufficient for 1.0
	},
}

/**
 * Config migration interface for future auto-migration support
 * 
 * EXTENSION POINT 2: Auto-migration infrastructure
 * When implementing migration (方案3):
 * 1. Implement migrators array
 * 2. Add migrateConfig function
 * 3. Call migrateConfig before validation
 */
interface ConfigMigrator {
	/** Source version */
	fromVersion: string
	/** Target version */
	toVersion: ConfigVersion
	/** Migration function */
	migrate: (config: unknown) => unknown
}

/**
 * Migration registry - placeholder for future migration support
 * Currently empty, can be populated when migration is needed
 */
const MIGRATORS: ConfigMigrator[] = [
	// Example (not implemented):
	// {
	//     fromVersion: "0.9",
	//     toVersion: "1.0",
	//     migrate: (config) => { /* ... */ }
	// }
]

/**
 * Attempt to migrate config to the latest supported version
 * @param config - The config object to migrate
 * @returns The migrated config, or original if no migration needed
 */
function migrateConfig(config: Record<string, unknown>): Record<string, unknown> {
	let current = config
	let migrated = false

	while (true) {
		const currentVersion = current.version as string
		const migrator = MIGRATORS.find((m) => m.fromVersion === currentVersion)

		if (!migrator) {
			break
		}

		console.log(`[CLI] Migrating config from ${migrator.fromVersion} to ${migrator.toVersion}`)
		current = migrator.migrate(current) as Record<string, unknown>
		migrated = true
	}

	if (migrated) {
		console.log(`[CLI] Config migration completed`)
	}

	return current
}

/**
 * Custom providers configuration file structure
 */
export interface CustomProvidersConfig {
	/** Version of the config format */
	version: ConfigVersion
	/** Global API key for all providers (can use env var placeholder, individual provider apiKey will override this) */
	globalApiKey?: string
	/** List of custom providers */
	providers: CustomProviderConfig[]
}

/**
 * Resolved custom provider with actual API key
 */
export interface ResolvedCustomProvider extends Omit<CustomProviderConfig, "apiKey"> {
	/** Resolved API key (env vars expanded) */
	resolvedApiKey: string
}

/**
 * Check if a string is a valid API format
 */
export function isValidApiFormat(format: string): format is ApiFormat {
	return format === "openai" || format === "anthropic"
}

/**
 * Validate custom provider configuration
 * @param config - The provider config to validate
 * @param hasGlobalApiKey - Whether a globalApiKey is set at the root level
 */
export function validateCustomProvider(config: unknown, hasGlobalApiKey = false): config is CustomProviderConfig {
	if (typeof config !== "object" || config === null) {
		return false
	}

	const provider = config as Record<string, unknown>

	// Required fields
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
	// apiKey is required unless hasGlobalApiKey is true
	if (!hasGlobalApiKey) {
		if (typeof provider.apiKey !== "string" || provider.apiKey.length === 0) {
			return false
		}
	} else {
		// If hasGlobalApiKey, apiKey is optional but must be string if provided
		if (provider.apiKey !== undefined && (typeof provider.apiKey !== "string" || provider.apiKey.length === 0)) {
			return false
		}
	}
	if (typeof provider.defaultModel !== "string" || provider.defaultModel.length === 0) {
		return false
	}

	// Optional fields validation
	if (provider.models !== undefined && !Array.isArray(provider.models)) {
		return false
	}
	if (provider.headers !== undefined && typeof provider.headers !== "object") {
		return false
	}

	return true
}

/**
 * Validate version string is a supported ConfigVersion
 */
function isSupportedVersion(version: unknown): version is ConfigVersion {
	return typeof version === "string" && version in VERSION_REGISTRY && VERSION_REGISTRY[version as ConfigVersion].supported
}

/**
 * Validate custom providers configuration file
 * Supports version migration and version-specific validation
 */
export function validateCustomProvidersConfig(config: unknown): config is CustomProvidersConfig {
	if (typeof config !== "object" || config === null) {
		return false
	}

	let root = config as Record<string, unknown>

	// Step 1: Attempt migration if needed (EXTENSION POINT 2)
	root = migrateConfig(root)

	// Step 2: Check version
	const version = root.version
	if (!isSupportedVersion(version)) {
		const supportedVersions = Object.entries(VERSION_REGISTRY)
			.filter(([, v]) => v.supported)
			.map(([k]) => k)
			.join(", ")
		console.error(`[CLI] Error: Unsupported config version "${version}". Supported versions: ${supportedVersions}`)
		return false
	}

	// Step 3: Version-specific validation (EXTENSION POINT 1)
	const versionConfig = VERSION_REGISTRY[version]
	if (versionConfig.validate && !versionConfig.validate(root)) {
		console.error(`[CLI] Error: Config failed version-specific validation for ${version}`)
		return false
	}

	// Step 4: Common validation (applies to all versions)
	// Check globalApiKey if provided
	if (root.globalApiKey !== undefined && (typeof root.globalApiKey !== "string" || root.globalApiKey.length === 0)) {
		console.error("[CLI] Error: globalApiKey must be a non-empty string")
		return false
	}

	// Check providers array
	if (!Array.isArray(root.providers)) {
		console.error("[CLI] Error: providers must be an array")
		return false
	}

	const hasGlobalApiKey = typeof root.globalApiKey === "string" && root.globalApiKey.length > 0

	// Validate each provider
	for (let i = 0; i < root.providers.length; i++) {
		if (!validateCustomProvider(root.providers[i], hasGlobalApiKey)) {
			console.warn(`[CLI] Warning: Invalid custom provider at index ${i}`)
			return false
		}
	}

	return true
}

/**
 * Get environment variable from process.env or system environment
 * Works on Windows, macOS, and Linux
 */
function getEnvVar(name: string): string | undefined {
	// First try process.env (works for env vars set in current session)
	if (process.env[name] !== undefined) {
		return process.env[name]
	}

	// On Windows, try to read from system/user environment variables
	if (process.platform === "win32") {
		try {
			// Use PowerShell to get the environment variable
			const result = execSync(
				`powershell.exe -NoProfile -Command "[Environment]::GetEnvironmentVariable('${name}', 'User')"`,
				{ encoding: "utf-8", stdio: ["pipe", "pipe", "ignore"] },
			)
			const value = result.trim()
			return value || undefined
		} catch {
			// Fall through to return undefined
		}
	}

	return undefined
}

/**
 * Expand environment variables in a string
 * Supports ${ENV_VAR} and $ENV_VAR syntax
 */
export function expandEnvVars(str: string): string {
	// Replace ${ENV_VAR} syntax
	let result = str.replace(/\$\{([^}]+)\}/g, (_, envVar) => {
		return getEnvVar(envVar) || ""
	})

	// Replace $ENV_VAR syntax (for simple cases)
	result = result.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (match, envVar) => {
		// Don't replace if it's part of a larger word or already processed
		const value = getEnvVar(envVar)
		if (value !== undefined) {
			return value
		}
		return match
	})

	return result
}
