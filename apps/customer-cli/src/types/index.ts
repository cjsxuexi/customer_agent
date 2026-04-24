export type MessageRole = "user" | "assistant" | "system"
export type AIProvider = "anthropic" | "openai"
export type ApiFormat = "openai" | "anthropic"

export interface Session {
	id: string
	name: string
	createdAt: number
	updatedAt: number
	messages: Message[]
}

export interface Message {
	id: string
	role: MessageRole
	content: string
	timestamp: number
}

export interface Config {
	provider: AIProvider
	model: string
	apiKey?: string
	apiBaseUrl?: string
	maxTokens?: number
	temperature?: number
}

export interface ConfigData {
	apiKeys: Record<string, string>
	defaultProvider: AIProvider
	defaultModel?: string
}

export interface CodeGenerationRequest {
	prompt: string
	language?: string
	context?: string
}

export interface CodeExplanationRequest {
	code: string
	language?: string
}

export interface CLIOptions {
	provider?: string
	model?: string
	apiKey?: string
	workspace?: string
	session?: string
	mode?: string
	print?: boolean
}

export interface AIConfig {
	provider: string
	model: string
	apiKey: string
	baseUrl?: string
	apiFormat: ApiFormat
}

export class SessionNotFoundError extends Error {
	constructor(sessionId: string) {
		super(`Session ${sessionId} not found`)
		this.name = "SessionNotFoundError"
	}
}

export class ConfigError extends Error {
	constructor(message: string) {
		super(message)
		this.name = "ConfigError"
	}
}

export class AIProviderError extends Error {
	constructor(
		message: string,
		public readonly provider: string,
	) {
		super(message)
		this.name = "AIProviderError"
	}
}
