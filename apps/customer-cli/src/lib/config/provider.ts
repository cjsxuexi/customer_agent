import { type RooCodeSettings } from "@roo-code/types"
import type { CustomProviderConfig } from "./custom-provider-manager.js"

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

	if (customProvider.headers && Object.keys(customProvider.headers).length > 0) {
		if (customProvider.format === "openai") {
			config.openAiHeaders = customProvider.headers
		}
	}

	return config
}

function getEnvVar(name: string): string | undefined {
	return process.env[name]
}

function expandEnvVars(str: string): string {
	let result = str.replace(/\$\{([^}]+)\}/g, (_, envVar) => {
		return getEnvVar(envVar) || ""
	})

	result = result.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (match, envVar) => {
		const value = getEnvVar(envVar)
		if (value !== undefined) {
			return value
		}
		return match
	})

	return result
}
