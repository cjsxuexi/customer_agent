import { RooCodeSettings } from "@roo-code/types"

import type { SupportedProvider, CustomProviderConfig } from "@/types/index.js"
import { expandEnvVars } from "@/types/custom-provider.js"

const envVarMap: Record<SupportedProvider, string> = {
	anthropic: "ANTHROPIC_API_KEY",
	"openai-native": "OPENAI_API_KEY",
	gemini: "GOOGLE_API_KEY",
	openrouter: "OPENROUTER_API_KEY",
	"vercel-ai-gateway": "VERCEL_AI_GATEWAY_API_KEY",
	roo: "ROO_API_KEY",
}

export function getEnvVarName(provider: SupportedProvider): string {
	return envVarMap[provider]
}

export function getApiKeyFromEnv(provider: SupportedProvider): string | undefined {
	const envVar = getEnvVarName(provider)
	return process.env[envVar]
}

export function getProviderSettings(
	provider: SupportedProvider,
	apiKey: string | undefined,
	model: string | undefined,
): RooCodeSettings {
	const config: RooCodeSettings = { apiProvider: provider }

	switch (provider) {
		case "anthropic":
			if (apiKey) config.apiKey = apiKey
			if (model) config.apiModelId = model
			break
		case "openai-native":
			if (apiKey) config.openAiNativeApiKey = apiKey
			if (model) config.apiModelId = model
			break
		case "gemini":
			if (apiKey) config.geminiApiKey = apiKey
			if (model) config.apiModelId = model
			break
		case "openrouter":
			if (apiKey) config.openRouterApiKey = apiKey
			if (model) config.openRouterModelId = model
			break
		case "vercel-ai-gateway":
			if (apiKey) config.vercelAiGatewayApiKey = apiKey
			if (model) config.vercelAiGatewayModelId = model
			break
		case "roo":
			if (apiKey) config.rooApiKey = apiKey
			if (model) config.apiModelId = model
			break
		default:
			if (apiKey) config.apiKey = apiKey
			if (model) config.apiModelId = model
	}

	return config
}

/**
 * Convert custom provider configuration to RooCodeSettings
 */
export function getCustomProviderSettings(customProvider: CustomProviderConfig): RooCodeSettings {
	const resolvedApiKey = expandEnvVars(customProvider.apiKey ?? "")
	const config: RooCodeSettings = {}

	switch (customProvider.format) {
		case "openai":
			config.apiProvider = "openai"
			config.openAiBaseUrl = customProvider.baseUrl
			config.openAiApiKey = resolvedApiKey
			config.openAiModelId = customProvider.defaultModel
			if (customProvider.streamingEnabled !== undefined) {
				config.openAiStreamingEnabled = customProvider.streamingEnabled
			}
			break

		case "anthropic":
			config.apiProvider = "anthropic"
			config.anthropicBaseUrl = customProvider.baseUrl
			config.apiKey = resolvedApiKey
			config.apiModelId = customProvider.defaultModel
			break
	}

	return config
}

/**
 * Merge custom provider headers into settings if supported
 */
export function applyCustomHeaders(
	settings: RooCodeSettings,
	customProvider: CustomProviderConfig,
): RooCodeSettings {
	if (!customProvider.headers || Object.keys(customProvider.headers).length === 0) {
		return settings
	}

	// For OpenAI format, we can use openAiHeaders
	if (customProvider.format === "openai") {
		return {
			...settings,
			openAiHeaders: customProvider.headers,
		}
	}

	return settings
}
