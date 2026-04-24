import { describe, it, expect, beforeEach } from "vitest"
import { SessionManager, CreateMessageInput } from "../session.js"
import { rmSync, mkdirSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"
import { SessionNotFoundError } from "../../../types/index.js"

describe("SessionManager", () => {
	let testSessionsDir: string
	let target: SessionManager

	beforeEach(() => {
		// Arrange: Create a unique temp directory for each test
		testSessionsDir = join(tmpdir(), `customer-cli-test-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`)

		// Clean up if exists
		try {
			rmSync(testSessionsDir, { recursive: true, force: true })
		} catch {
			// Ignore if doesn't exist
		}

		// Create fresh directory
		mkdirSync(testSessionsDir, { recursive: true })

		target = new SessionManager(testSessionsDir)
	})

	describe("createSession", () => {
		it("should create session with given name", async () => {
			// Arrange
			const sessionName = "Test Session"

			// Act
			const result = await target.createSession(sessionName)

			// Assert
			expect(result.name).toBe(sessionName)
			expect(result.id).toBeDefined()
			expect(result.messages).toEqual([])
			expect(result.createdAt).toBeDefined()
			expect(result.updatedAt).toBeDefined()
		})

		it("should trim session name", async () => {
			// Arrange
			const sessionName = "  Test Session  "

			// Act
			const result = await target.createSession(sessionName)

			// Assert
			expect(result.name).toBe("Test Session")
		})

		it("should throw error when name is empty", async () => {
			// Act & Assert
			await expect(target.createSession("")).rejects.toThrow("Session name must be a non-empty string")
		})

		it("should throw error when name is whitespace only", async () => {
			// Act & Assert
			await expect(target.createSession("   ")).rejects.toThrow("Session name must be a non-empty string")
		})

		it("should throw error when name is not a string", async () => {
			// Act & Assert
			await expect(target.createSession(123 as unknown as string)).rejects.toThrow(
				"Session name must be a non-empty string",
			)
		})
	})

	describe("getSession", () => {
		it("should return session when it exists", async () => {
			// Arrange
			const created = await target.createSession("Test Session")

			// Act
			const result = await target.getSession(created.id)

			// Assert
			expect(result).not.toBeNull()
			expect(result?.id).toBe(created.id)
			expect(result?.name).toBe(created.name)
			expect(result?.messages).toEqual(created.messages)
		})

		it("should return null when session does not exist", async () => {
			// Arrange
			const sessionId = "non-existent"

			// Act
			const result = await target.getSession(sessionId)

			// Assert
			expect(result).toBeNull()
		})

		it("should return null when sessionId is empty", async () => {
			// Act
			const result = await target.getSession("")

			// Assert
			expect(result).toBeNull()
		})

		it("should return null when sessionId is not a string", async () => {
			// Act
			const result = await target.getSession(123 as unknown as string)

			// Assert
			expect(result).toBeNull()
		})

		it("should return null for invalid session data", async () => {
			// Arrange - Create a file with invalid JSON structure
			const fs = await import("fs/promises")
			const invalidSessionPath = join(testSessionsDir, "invalid.json")
			await fs.writeFile(invalidSessionPath, JSON.stringify({ invalid: "data" }))

			// Act
			const result = await target.getSession("invalid")

			// Assert
			expect(result).toBeNull()
		})
	})

	describe("deleteSession", () => {
		it("should delete existing session", async () => {
			// Arrange
			const session = await target.createSession("Test Session")

			// Act
			const result = await target.deleteSession(session.id)

			// Assert
			expect(result).toBe(true)
			const retrieved = await target.getSession(session.id)
			expect(retrieved).toBeNull()
		})

		it("should return false when session does not exist", async () => {
			// Act
			const result = await target.deleteSession("non-existent")

			// Assert
			expect(result).toBe(false)
		})

		it("should return false when sessionId is empty", async () => {
			// Act
			const result = await target.deleteSession("")

			// Assert
			expect(result).toBe(false)
		})
	})

	describe("listSessions", () => {
		it("should return empty array when no sessions exist", async () => {
			// Act
			const result = await target.listSessions()

			// Assert
			expect(result).toEqual([])
		})

		it("should return all sessions sorted by updatedAt descending", async () => {
			// Arrange
			const session1 = await target.createSession("Session 1")
			await new Promise((resolve) => setTimeout(resolve, 10)) // Small delay
			const session2 = await target.createSession("Session 2")

			// Act
			const result = await target.listSessions()

			// Assert
			expect(result).toHaveLength(2)
			expect(result[0]?.id).toBe(session2.id) // Most recent first
			expect(result[1]?.id).toBe(session1.id)
		})

		it("should skip invalid session files", async () => {
			// Arrange
			await target.createSession("Valid Session")
			const fs = await import("fs/promises")
			const invalidPath = join(testSessionsDir, "invalid.json")
			await fs.writeFile(invalidPath, "not valid json")

			// Act
			const result = await target.listSessions()

			// Assert
			expect(result).toHaveLength(1)
			expect(result[0]?.name).toBe("Valid Session")
		})
	})

	describe("addMessage", () => {
		it("should add message to existing session", async () => {
			// Arrange
			const session = await target.createSession("Test Session")
			const messageInput: CreateMessageInput = {
				role: "user",
				content: "Hello",
			}

			// Act
			const result = await target.addMessage(session.id, messageInput)

			// Assert
			expect(result.content).toBe("Hello")
			expect(result.role).toBe("user")
			expect(result.id).toBeDefined()
			expect(result.timestamp).toBeDefined()

			const updated = await target.getSession(session.id)
			expect(updated?.messages).toHaveLength(1)
			expect(updated?.messages[0]?.content).toBe("Hello")
		})

		it("should add multiple messages to session", async () => {
			// Arrange
			const session = await target.createSession("Test Session")

			// Act
			await target.addMessage(session.id, { role: "user", content: "Hello" })
			await target.addMessage(session.id, { role: "assistant", content: "Hi there" })

			// Assert
			const updated = await target.getSession(session.id)
			expect(updated?.messages).toHaveLength(2)
			expect(updated?.messages[0]?.content).toBe("Hello")
			expect(updated?.messages[1]?.content).toBe("Hi there")
		})

		it("should throw SessionNotFoundError when session does not exist", async () => {
			// Arrange
			const messageInput: CreateMessageInput = {
				role: "user",
				content: "Hello",
			}

			// Act & Assert
			await expect(target.addMessage("non-existent", messageInput)).rejects.toThrow(SessionNotFoundError)
		})

		it("should throw error when sessionId is empty", async () => {
			// Act & Assert
			await expect(target.addMessage("", { role: "user", content: "Hello" })).rejects.toThrow(
				"Session ID must be a non-empty string",
			)
		})

		it("should throw error when message content is empty", async () => {
			// Arrange
			const session = await target.createSession("Test Session")

			// Act & Assert
			await expect(target.addMessage(session.id, { role: "user", content: "" })).rejects.toThrow(
				"Message content must be a non-empty string",
			)
		})

		it("should throw error when message input is invalid", async () => {
			// Arrange
			const session = await target.createSession("Test Session")

			// Act & Assert
			await expect(target.addMessage(session.id, null as unknown as CreateMessageInput)).rejects.toThrow(
				"Message input must be a valid object",
			)
		})
	})

	describe("clearMessages", () => {
		it("should clear all messages from session", async () => {
			// Arrange
			const session = await target.createSession("Test Session")
			await target.addMessage(session.id, { role: "user", content: "Hello" })
			await target.addMessage(session.id, { role: "assistant", content: "Hi" })

			// Act
			await target.clearMessages(session.id)

			// Assert
			const updated = await target.getSession(session.id)
			expect(updated?.messages).toEqual([])
		})

		it("should work when session has no messages", async () => {
			// Arrange
			const session = await target.createSession("Test Session")

			// Act & Assert
			await expect(target.clearMessages(session.id)).resolves.not.toThrow()

			const updated = await target.getSession(session.id)
			expect(updated?.messages).toEqual([])
		})

		it("should throw SessionNotFoundError when session does not exist", async () => {
			// Act & Assert
			await expect(target.clearMessages("non-existent")).rejects.toThrow(SessionNotFoundError)
		})

		it("should throw error when sessionId is empty", async () => {
			// Act & Assert
			await expect(target.clearMessages("")).rejects.toThrow("Session ID must be a non-empty string")
		})
	})
})
