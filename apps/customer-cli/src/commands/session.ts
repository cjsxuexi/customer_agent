/**
 * Session Command
 *
 * 管理会话相关命令
 */

import { SessionManager } from "../lib/storage/session.js"

const sessionManager = new SessionManager()

export const sessionCommand = {
	async list() {
		try {
			const sessions = await sessionManager.listSessions()

			if (sessions.length === 0) {
				console.log("\nNo sessions found.\n")
				return
			}

			console.log("\nSessions:")
			console.log("=========\n")

			sessions.forEach((session) => {
				const date = new Date(session.updatedAt).toLocaleString()
				const messageCount = session.messages.length
				console.log(`  ${session.id}`)
				console.log(`    Name: ${session.name}`)
				console.log(`    Messages: ${messageCount}`)
				console.log(`    Updated: ${date}`)
				console.log()
			})
		} catch (error) {
			console.error("Failed to list sessions:", error instanceof Error ? error.message : String(error))
			process.exit(1)
		}
	},

	async show(id: string) {
		try {
			const session = await sessionManager.getSession(id)

			if (!session) {
				console.error(`\nSession not found: ${id}\n`)
				process.exit(1)
			}

			console.log("\nSession Details:")
			console.log("================\n")
			console.log(`ID: ${session.id}`)
			console.log(`Name: ${session.name}`)
			console.log(`Created: ${new Date(session.createdAt).toLocaleString()}`)
			console.log(`Updated: ${new Date(session.updatedAt).toLocaleString()}`)
			console.log(`\nMessages (${session.messages.length}):\n`)

			session.messages.forEach((msg, index) => {
				const role = msg.role.padEnd(10)
				const preview = msg.content.length > 50 ? msg.content.substring(0, 50) + "..." : msg.content
				console.log(`  [${index + 1}] ${role} ${preview}`)
			})

			console.log()
		} catch (error) {
			console.error("Failed to show session:", error instanceof Error ? error.message : String(error))
			process.exit(1)
		}
	},

	async delete(id: string) {
		try {
			const success = await sessionManager.deleteSession(id)

			if (success) {
				console.log(`\nSession deleted: ${id}\n`)
			} else {
				console.error(`\nSession not found: ${id}\n`)
				process.exit(1)
			}
		} catch (error) {
			console.error("Failed to delete session:", error instanceof Error ? error.message : String(error))
			process.exit(1)
		}
	},
}
