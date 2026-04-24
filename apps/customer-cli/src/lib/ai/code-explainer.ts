import { AIProvider, type AIProviderConfig } from "./provider.js"
import type { Message } from "../../types/index.js"

export interface CodeExplanationOptions {
	language?: string
	detailLevel?: "brief" | "detailed" | "comprehensive"
}

export class CodeExplainer {
	private provider: AIProvider

	constructor(config: AIProviderConfig) {
		this.provider = new AIProvider(config)
	}

	async explain(code: string, options: CodeExplanationOptions = {}): Promise<string> {
		const { language = "typescript", detailLevel = "detailed" } = options

		const systemPrompt = this.buildSystemPrompt(detailLevel, language)
		const userPrompt = this.buildUserPrompt(code, language)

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

	async *explainStream(code: string, options: CodeExplanationOptions = {}): AsyncGenerator<string> {
		const { language = "typescript", detailLevel = "detailed" } = options

		const systemPrompt = this.buildSystemPrompt(detailLevel, language)
		const userPrompt = this.buildUserPrompt(code, language)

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

	private buildSystemPrompt(detailLevel: string, language: string): string {
		let prompt = `You are an expert ${language} developer and educator. `

		switch (detailLevel) {
			case "brief":
				prompt += `Provide a brief, high-level explanation of the code. Focus on the main purpose and key operations. Keep it concise. `
				break
			case "detailed":
				prompt += `Provide a detailed explanation of the code. Break down the logic, explain the purpose of each section, and highlight important patterns or techniques. `
				break
			case "comprehensive":
				prompt += `Provide a comprehensive explanation of the code. Include: 1) Overall purpose and architecture, 2) Detailed breakdown of each function/component, 3) Data flow analysis, 4) Design patterns used, 5) Potential improvements or considerations. `
				break
		}

		prompt += `Use clear, professional language and format the explanation with appropriate sections and bullet points for readability. `

		return prompt
	}

	private buildUserPrompt(code: string, language: string): string {
		return `Please explain the following ${language} code:\n\n\`\`\`${language}\n${code}\n\`\`\``
	}
}
