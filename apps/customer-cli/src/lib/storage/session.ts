import { readFile, writeFile, mkdir, access, readdir, unlink } from "fs/promises"
import { join } from "path"
import { homedir } from "os"
import type { Session, Message, MessageRole } from "../../types/index.js"
import { SessionNotFoundError } from "../../types/index.js"

export interface CreateMessageInput {
	role: MessageRole
	content: string
}

export class SessionManager {
	private readonly sessionsDir: string

	constructor(customDir?: string) {
		this.sessionsDir = customDir ?? join(homedir(), ".customer-cli", "sessions")
	}

	private async ensureSessionsDir(): Promise<void> {
		try {
			await access(this.sessionsDir)
		} catch {
			await mkdir(this.sessionsDir, { recursive: true })
		}
	}

	private getSessionPath(sessionId: string): string {
		return join(this.sessionsDir, `${sessionId}.json`)
	}

	async createSession(name: string): Promise<Session> {
		if (!name || typeof name !== "string" || name.trim().length === 0) {
			throw new Error("Session name must be a non-empty string")
		}

		await this.ensureSessionsDir()

		const now = Date.now()
		const session: Session = {
			id: this.generateSessionId(),
			name: name.trim(),
			createdAt: now,
			updatedAt: now,
			messages: [],
		}

		await this.saveSession(session)
		return session
	}

	async getSession(sessionId: string): Promise<Session | null> {
		if (!sessionId || typeof sessionId !== "string") {
			return null
		}

		try {
			const data = await readFile(this.getSessionPath(sessionId), "utf-8")
			const parsed = JSON.parse(data) as Session
			return this.validateSession(parsed)
		} catch {
			return null
		}
	}

	private validateSession(data: unknown): Session | null {
		if (typeof data !== "object" || data === null) {
			return null
		}

		const session = data as Record<string, unknown>

		if (
			typeof session.id !== "string" ||
			typeof session.name !== "string" ||
			typeof session.createdAt !== "number" ||
			typeof session.updatedAt !== "number" ||
			!Array.isArray(session.messages)
		) {
			return null
		}

		return {
			id: session.id,
			name: session.name,
			createdAt: session.createdAt,
			updatedAt: session.updatedAt,
			messages: session.messages as Message[],
		}
	}

	async saveSession(session: Session): Promise<void> {
		if (!session || typeof session !== "object") {
			throw new Error("Invalid session object")
		}

		await this.ensureSessionsDir()
		const sessionToSave = {
			...session,
			updatedAt: Date.now(),
		}
		await writeFile(this.getSessionPath(session.id), JSON.stringify(sessionToSave, null, 2))
	}

	async deleteSession(sessionId: string): Promise<boolean> {
		if (!sessionId || typeof sessionId !== "string") {
			return false
		}

		try {
			await unlink(this.getSessionPath(sessionId))
			return true
		} catch {
			return false
		}
	}

	async listSessions(): Promise<Session[]> {
		try {
			await this.ensureSessionsDir()
			const files = await readdir(this.sessionsDir)
			const sessions: Session[] = []

			for (const file of files) {
				if (file.endsWith(".json")) {
					const sessionId = file.slice(0, -5)
					const session = await this.getSession(sessionId)
					if (session) {
						sessions.push(session)
					}
				}
			}

			return sessions.sort((a, b) => b.updatedAt - a.updatedAt)
		} catch {
			return []
		}
	}

	async addMessage(sessionId: string, messageInput: CreateMessageInput): Promise<Message> {
		if (!sessionId || typeof sessionId !== "string") {
			throw new Error("Session ID must be a non-empty string")
		}

		if (!messageInput || typeof messageInput !== "object") {
			throw new Error("Message input must be a valid object")
		}

		if (!messageInput.content || typeof messageInput.content !== "string") {
			throw new Error("Message content must be a non-empty string")
		}

		const session = await this.getSession(sessionId)
		if (!session) {
			throw new SessionNotFoundError(sessionId)
		}

		const newMessage: Message = {
			...messageInput,
			id: this.generateMessageId(),
			timestamp: Date.now(),
		}

		session.messages.push(newMessage)
		await this.saveSession(session)
		return newMessage
	}

	async clearMessages(sessionId: string): Promise<void> {
		if (!sessionId || typeof sessionId !== "string") {
			throw new Error("Session ID must be a non-empty string")
		}

		const session = await this.getSession(sessionId)
		if (!session) {
			throw new SessionNotFoundError(sessionId)
		}

		session.messages = []
		await this.saveSession(session)
	}

	private generateSessionId(): string {
		return `session_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
	}

	private generateMessageId(): string {
		return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
	}
}
