#!/usr/bin/env node

import { program } from "commander"
import { runCommand } from "./commands/run.js"
import { authCommand } from "./commands/auth.js"
import { configCommand } from "./commands/config.js"
import { sessionCommand } from "./commands/session.js"
import { resolveConfig, validateConfig, getAvailableProviders } from "./lib/config/index.js"

program.name("ccode").description("Customer CLI - A Claude Code-like CLI tool for AI-assisted coding").version("0.1.0")

// 默认命令：启动交互式会话
program
	.command("run", { isDefault: true })
	.description("Start an interactive AI coding session")
	.option("-p, --provider <provider>", "AI provider (uses config file if not specified)")
	.option("-m, --model <model>", "Model name (uses config file if not specified)")
	.option("-k, --api-key <key>", "API key for the provider (uses config file if not specified)")
	.option("-w, --workspace <path>", "Workspace directory (uses config file if not specified)")
	.option("--mode <mode>", "Mode: code, architect, ask, debug", "code")
	.option("-s, --session <id>", "Resume from a specific session")
	.option("--print", "Print mode (non-interactive)")
	.action(runCommand)

// Auth 命令组
const auth = program.command("auth").description("Manage authentication")

auth.command("login")
	.description("Login to the AI provider")
	.option("-p, --provider <provider>", "AI provider")
	.option("-k, --api-key <key>", "API key")
	.action(authCommand.login)

auth.command("logout").description("Logout from the AI provider").action(authCommand.logout)

auth.command("status").description("Check authentication status").action(authCommand.status)

// Config 命令组
const config = program.command("config").description("Manage configuration")

config.command("show").description("Show current configuration").action(configCommand.show)

config
	.command("list-providers")
	.description("List available AI providers")
	.action(async () => {
		const providers = await getAvailableProviders()
		console.log("\nAvailable AI Providers:")
		console.log("======================\n")
		providers.forEach((p) => {
			console.log(`  ${p.id}: ${p.name}`)
			if (p.models && p.models.length > 0) {
				console.log(`    Models: ${p.models.join(", ")}`)
			}
		})
		console.log()
	})

config
	.command("validate")
	.description("Validate configuration")
	.action(async () => {
		try {
			const cfg = await resolveConfig()
			const validation = validateConfig(cfg)

			if (validation.valid) {
				console.log("\n✓ Configuration is valid\n")
				console.log("Current configuration:")
				console.log(`  Provider: ${cfg.provider}`)
				console.log(`  Model: ${cfg.model}`)
				console.log(`  Mode: ${cfg.mode}`)
				console.log(`  Workspace: ${cfg.workspace}`)
				console.log(`  API Key: ${cfg.apiKey ? "***" + cfg.apiKey.slice(-4) : "Not set"}`)
				console.log()
			} else {
				console.error("\n✗ Configuration is invalid:\n")
				validation.errors.forEach((err) => console.error(`  - ${err}`))
				console.error()
				process.exit(1)
			}
		} catch (error) {
			console.error(
				"\n✗ Failed to validate configuration:",
				error instanceof Error ? error.message : String(error),
			)
			process.exit(1)
		}
	})

config.command("test").description("Test API connection").action(configCommand.test)

// Session 命令组
const session = program.command("session").description("Manage sessions")

session.command("list").description("List all sessions").action(sessionCommand.list)

session.command("show <id>").description("Show session details").action(sessionCommand.show)

session.command("delete <id>").description("Delete a session").action(sessionCommand.delete)

// 直接执行模式（非交互式）
program
	.argument("[prompt]", "Prompt to send to AI (direct mode)")
	.option("-p, --provider <provider>", "AI provider")
	.option("-m, --model <model>", "Model name")
	.option("-k, --api-key <key>", "API key")
	.option("--mode <mode>", "Mode: code, architect, ask, debug", "code")
	.option("--print", "Print response and exit (non-interactive)")
	.action(async (prompt, options) => {
		if (prompt) {
			// 直接执行模式
			options.print = true
			await runCommand(prompt, options)
		}
	})

program.parse()
