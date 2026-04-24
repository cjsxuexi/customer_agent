import { AIProvider, type AIProviderConfig } from "./provider.js"
import type { Message } from "../../types/index.js"

export interface CodeGenerationOptions {
	language?: string
	context?: string
	framework?: string
}

export class CodeGenerator {
	private provider: AIProvider

	constructor(config: AIProviderConfig) {
		this.provider = new AIProvider(config)
	}

	async generate(prompt: string, options: CodeGenerationOptions = {}): Promise<string> {
		const { language = "typescript", context, framework } = options

		const systemPrompt = this.buildSystemPrompt("generate", language, framework)
		const userPrompt = this.buildUserPrompt(prompt, context)

		const messages: Message[] = [
			{
				id: "system",
				role: "system",
				content: systemPrompt,
				timestamp: Date.now(),
			},
			{
				id: "user",
				role: "user",
				content: userPrompt,
				timestamp: Date.now(),
			},
		]

		return this.provider.sendMessage(messages)
	}

	async *generateStream(prompt: string, options: CodeGenerationOptions = {}): AsyncGenerator<string> {
		const { language = "typescript", context, framework } = options

		const systemPrompt = this.buildSystemPrompt("generate", language, framework)
		const userPrompt = this.buildUserPrompt(prompt, context)

		const messages: Message[] = [
			{
				id: "system",
				role: "system",
				content: systemPrompt,
				timestamp: Date.now(),
			},
			{
				id: "user",
				role: "user",
				content: userPrompt,
				timestamp: Date.now(),
			},
		]

		yield* this.provider.streamMessage(messages)
	}

	private buildSystemPrompt(task: "generate" | "explain", language: string, framework?: string): string {
		let prompt = `You are an expert ${language} developer. `

		if (task === "generate") {
			prompt += `Your task is to generate high-quality, production-ready ${language} code. `
			prompt += `Follow best practices, include proper error handling, and write clean, maintainable code. `
			prompt += `Include comments to explain complex logic. `
			prompt += `Only return the code, no explanations unless specifically asked. `
		} else {
			prompt += `Your task is to explain code in a clear and concise manner. `
			prompt += `Break down the logic, explain the purpose of each section, and highlight any important patterns or techniques used. `
		}

		if (framework) {
			prompt += `Use ${framework} framework conventions and patterns. `
		}

		return prompt
	}

	private buildUserPrompt(prompt: string, context?: string): string {
		let userPrompt = prompt

		if (context) {
			userPrompt = `Context:\n${context}\n\nRequest:\n${prompt}`
		}

		return userPrompt
	}
}
