import { render } from "ink"
import React from "react"
import { App } from "../ui/App.js"
import { resolveConfig, validateConfig, CliOptions } from "../lib/config/index.js"
import { CodeGenerator } from "../lib/ai/code-generator.js"
import { CodeExplainer } from "../lib/ai/code-explainer.js"

interface RunOptions extends CliOptions {
	session?: string
	print?: boolean
	mode?: string
}

export async function runCommand(prompt: string | RunOptions, options?: RunOptions): Promise<void> {
	// 处理参数：支持直接传入 prompt 字符串或 options 对象
	let actualPrompt: string | undefined
	let actualOptions: RunOptions

	if (typeof prompt === "string") {
		actualPrompt = prompt
		actualOptions = options || {}
	} else {
		actualPrompt = undefined
		actualOptions = prompt
	}

	// 解析配置（合并 CLI 参数和配置文件）
	let config
	try {
		config = await resolveConfig({
			provider: actualOptions.provider,
			model: actualOptions.model,
			apiKey: actualOptions.apiKey,
			workspace: actualOptions.workspace,
			mode: actualOptions.mode,
			exitOnComplete: actualOptions.print,
		})
	} catch (error) {
		console.error("\n✗ Configuration Error:\n")
		console.error(error instanceof Error ? error.message : String(error))
		console.error()
		process.exit(1)
	}

	// 验证配置
	const validation = validateConfig(config)
	if (!validation.valid) {
		console.error("\nConfiguration error:\n")
		validation.errors.forEach((err) => console.error(`  - ${err}`))
		console.error("\nPlease configure your API key in ~/.roo/custom-providers.json")
		console.error("Or use --api-key to provide it directly.\n")
		process.exit(1)
	}

	// 打印模式（非交互式）
	if (actualOptions.print && actualPrompt) {
		await runPrintMode(actualPrompt, config, actualOptions.mode || "code")
		return
	}

	// 交互式模式
	const app = render(
		React.createElement(App, {
			provider: config.provider,
			model: config.model,
			apiKey: config.apiKey,
			baseUrl: config.baseUrl,
			apiFormat: config.apiFormat,
			workspace: config.workspace,
			sessionId: actualOptions.session,
			mode: actualOptions.mode || config.mode,
			theme: config.theme,
		}),
	)

	await app.waitUntilExit()
}

async function runPrintMode(
	prompt: string,
	config: Awaited<ReturnType<typeof resolveConfig>>,
	mode: string,
): Promise<void> {
	console.log(`\n[${config.provider}/${config.model}] ${mode} mode\n`)
	console.log("Prompt:", prompt)
	console.log("\n---\n")

	try {
		if (mode === "explain") {
			// 代码解释模式
			const explainer = new CodeExplainer({
				provider: config.provider,
				model: config.model,
				apiKey: config.apiKey,
				baseUrl: config.baseUrl,
				apiFormat: config.apiFormat,
			})
			const explanation = await explainer.explain(prompt)
			console.log(explanation)
		} else {
			// 代码生成模式（默认）
			const generator = new CodeGenerator({
				provider: config.provider,
				model: config.model,
				apiKey: config.apiKey,
				baseUrl: config.baseUrl,
				apiFormat: config.apiFormat,
			})
			const code = await generator.generate(prompt)
			console.log(code)
		}
		console.log()
	} catch (error) {
		console.error("\nError:", error instanceof Error ? error.message : String(error))
		process.exit(1)
	}
}
