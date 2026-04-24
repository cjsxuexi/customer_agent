import Anthropic from "@anthropic-ai/sdk"
import { Message, ApiFormat } from "../../types/index.js"
import type { CustomProviderConfig } from "../config/custom-provider-manager.js"
import { getCustomProviderSettings } from "../config/provider.js"

export interface AIProviderConfig {
	provider: string
	model: string
	apiKey: string
	baseUrl?: string
	apiFormat?: ApiFormat
	customProviderConfig?: CustomProviderConfig
}

export class AIProvider {
	private apiKey: string
	private model: string
	private apiFormat: ApiFormat
	private anthropicClient?: Anthropic
	private baseUrl?: string
	private customProviderConfig?: CustomProviderConfig

	constructor(config: AIProviderConfig) {
		this.apiKey = config.apiKey
		this.model = config.model
		this.baseUrl = config.baseUrl
		this.apiFormat = config.apiFormat || "anthropic"
		this.customProviderConfig = config.customProviderConfig

		if (this.apiFormat === "anthropic") {
			this.anthropicClient = new Anthropic({
				apiKey: this.apiKey,
				baseURL: this.baseUrl,
			})
		}
	}

	private getDefaultModel(): string {
		return "claude-3-sonnet-20240229"
	}

	async sendMessage(messages: Message[]): Promise<string> {
		switch (this.apiFormat) {
			case "anthropic":
				return this.sendAnthropicMessage(messages)
			case "openai":
				return this.sendOpenAIMessage(messages)
			default:
				throw new Error(`Unsupported API format: ${this.apiFormat}`)
		}
	}

	private async sendAnthropicMessage(messages: Message[]): Promise<string> {
		if (!this.anthropicClient) {
			throw new Error("Anthropic client not initialized")
		}

		const systemMessage = messages.find((m) => m.role === "system")
		const conversationMessages = messages
			.filter((m) => m.role !== "system")
			.map((m) => ({
				role: m.role as "user" | "assistant",
				content: m.content,
			}))

		try {
			const response = await this.anthropicClient.messages.create({
				model: this.model,
				max_tokens: 4096,
				system: systemMessage?.content,
				messages: conversationMessages,
			})

			const content = response.content[0]
			if (content && content.type === "text") {
				return content.text
			}

			throw new Error("Unexpected response format from Anthropic")
		} catch (error) {
			if (error instanceof Error) {
				const anthropicError = error as { status?: number }
				if (anthropicError.status === 403) {
					throw new Error(
						`API Key 无效或没有权限访问该模型。\n` +
							`请检查:\n` +
							`1. API Key 是否正确\n` +
							`2. 账户是否有足够余额\n` +
							`3. 是否有访问模型 ${this.model} 的权限`,
					)
				}
				if (anthropicError.status === 401) {
					throw new Error(`API Key 认证失败。\n` + `请检查 ~/.roo/custom-providers.json 中的 API Key 配置`)
				}
				if (anthropicError.status === 429) {
					throw new Error(`请求过于频繁，请稍后再试`)
				}
			}
			throw error
		}
	}

	private async sendOpenAIMessage(messages: Message[]): Promise<string> {
		let baseUrl = this.baseUrl?.replace(/\/$/, "") || "https://api.openai.com"

		if (baseUrl.endsWith("/v1")) {
			baseUrl = baseUrl.slice(0, -3)
		}

		const url = `${baseUrl}/v1/chat/completions`

		try {
			const response = await fetch(url, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${this.apiKey}`,
				},
				body: JSON.stringify({
					model: this.model,
					messages: messages.map((m) => ({
						role: m.role,
						content: m.content,
					})),
					max_tokens: 4096,
				}),
			})

			if (!response.ok) {
				const errorText = await response.text()
				let errorMessage = `API error: ${response.status}`
				let errorDetails = ""

				try {
					const errorJson = JSON.parse(errorText)
					errorMessage = errorJson.error?.message || errorMessage
					errorDetails = JSON.stringify(errorJson, null, 2)
				} catch {
					errorMessage = errorText || errorMessage
					errorDetails = errorText
				}

				if (response.status === 401) {
					throw new Error(`API Key 认证失败。\n` + `请检查 ~/.roo/custom-providers.json 中的 API Key 配置`)
				}
				if (response.status === 403) {
					throw new Error(
						`API Key 无效或没有权限。\n` +
							`请检查:\n` +
							`1. API Key 是否正确\n` +
							`2. 账户是否有足够余额\n` +
							`3. 是否有访问模型 ${this.model} 的权限`,
					)
				}
				if (response.status === 404) {
					throw new Error(
						`模型未找到: ${this.model}\n` +
							`请检查:\n` +
							`1. 模型名称是否正确\n` +
							`2. 该模型是否在该提供商可用\n` +
							`3. 可能需要使用不同的模型名称格式\n` +
							`\n详细错误信息:\n${errorDetails}`,
					)
				}
				if (response.status === 429) {
					throw new Error(`请求过于频繁，请稍后再试`)
				}

				throw new Error(`${errorMessage}\n\n详细错误信息:\n${errorDetails}`)
			}

			const data = (await response.json()) as { choices: Array<{ message: { content: string } }> }
			return data.choices[0]?.message?.content || ""
		} catch (error) {
			if (error instanceof Error) {
				// 显示详细的原始错误信息
				const errorMessage = error.message
				const errorCause = (error as { cause?: Error }).cause

				if (errorMessage.includes("fetch failed")) {
					throw new Error(
						`无法连接到 API 服务器。\n` +
							`请检查:\n` +
							`1. 网络连接是否正常\n` +
							`2. Base URL 是否正确: ${url}\n` +
							`\n原始错误: ${errorMessage}` +
							(errorCause ? `\n错误原因: ${errorCause.message}` : ""),
					)
				}
			}
			throw error
		}
	}

	async *streamMessage(messages: Message[]): AsyncGenerator<string> {
		if (this.apiFormat === "anthropic") {
			yield* this.streamAnthropicMessage(messages)
		} else {
			throw new Error(`Streaming not yet implemented for API format: ${this.apiFormat}`)
		}
	}

	private async *streamAnthropicMessage(messages: Message[]): AsyncGenerator<string> {
		if (!this.anthropicClient) {
			throw new Error("Anthropic client not initialized")
		}

		const systemMessage = messages.find((m) => m.role === "system")
		const conversationMessages = messages
			.filter((m) => m.role !== "system")
			.map((m) => ({
				role: m.role as "user" | "assistant",
				content: m.content,
			}))

		try {
			const stream = await this.anthropicClient.messages.create({
				model: this.model,
				max_tokens: 4096,
				system: systemMessage?.content,
				messages: conversationMessages,
				stream: true,
			})

			for await (const chunk of stream) {
				if (chunk.type === "content_block_delta" && chunk.delta.type === "text_delta") {
					yield chunk.delta.text
				}
			}
		} catch (error) {
			if (error instanceof Error) {
				const anthropicError = error as { status?: number }
				if (anthropicError.status === 403) {
					throw new Error(
						`API Key 无效或没有权限访问该模型。\n` +
							`请检查:\n` +
							`1. API Key 是否正确\n` +
							`2. 账户是否有足够余额\n` +
							`3. 是否有访问模型 ${this.model} 的权限`,
					)
				}
			}
			throw error
		}
	}

	async testConnection(): Promise<{ success: boolean; message: string }> {
		try {
			const testMessages: Message[] = [
				{
					id: "test",
					role: "user",
					content: "Hi",
					timestamp: Date.now(),
				},
			]
			await this.sendMessage(testMessages)
			return { success: true, message: "API 连接正常" }
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error)
			return { success: false, message }
		}
	}

	getRooCodeSettings() {
		if (this.customProviderConfig) {
			return getCustomProviderSettings(this.customProviderConfig)
		}
		return {
			apiProvider: this.apiFormat === "anthropic" ? "anthropic" : "openai",
			...(this.apiFormat === "anthropic"
				? {
						anthropicBaseUrl: this.baseUrl,
						apiKey: this.apiKey,
						apiModelId: this.model,
					}
				: {
						openAiBaseUrl: this.baseUrl,
						openAiApiKey: this.apiKey,
						openAiModelId: this.model,
					}),
		}
	}
}
