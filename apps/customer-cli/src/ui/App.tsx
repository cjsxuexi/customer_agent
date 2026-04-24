import React, { useEffect, useState } from "react"
import { Box, Text, useApp, useInput } from "ink"
import { useAppStore } from "./stores/appStore.js"
import { SessionManager } from "../lib/storage/session.js"
import { MessageList } from "./components/MessageList.js"
import { InputBox } from "./components/InputBox.js"
import { Header } from "./components/Header.js"
import { StatusBar } from "./components/StatusBar.js"
import { AIProvider } from "../lib/ai/provider.js"
import { ApiFormat, Message } from "../types/index.js"

interface AppProps {
	provider: string
	model: string
	apiKey: string
	baseUrl?: string
	apiFormat?: ApiFormat
	workspace: string
	sessionId?: string
	mode?: string
	theme?: string
}

export function App({
	provider,
	model,
	apiKey,
	baseUrl,
	apiFormat = "anthropic",
	workspace,
	sessionId,
	mode = "code",
	theme = "dark",
}: AppProps) {
	const { exit } = useApp()
	const [isInitialized, setIsInitialized] = useState(false)
	const [aiProvider, setAiProvider] = useState<AIProvider | null>(null)

	const {
		session,
		messages,
		isLoading,
		error,
		inputValue,
		setSession,
		addMessage,
		setIsLoading,
		setError,
		setInputValue,
	} = useAppStore()

	// Initialize session and AI provider
	useEffect(() => {
		async function initialize() {
			try {
				const sessionManager = new SessionManager()

				// Load or create session
				let currentSession
				if (sessionId) {
					currentSession = await sessionManager.getSession(sessionId)
				}

				if (!currentSession) {
					currentSession = await sessionManager.createSession("New Session")
				}

				setSession(currentSession)

				// Initialize AI provider with config
				if (!apiKey) {
					setError(`No API key found for ${provider}. Please configure it in ~/.roo/custom-providers.json`)
					return
				}

				const ai = new AIProvider({
					provider,
					model,
					apiKey,
					baseUrl,
					apiFormat,
				})
				setAiProvider(ai)

				setIsInitialized(true)
			} catch (err) {
				setError(err instanceof Error ? err.message : "Failed to initialize")
			}
		}

		initialize()
	}, [sessionId, provider, model, apiKey, baseUrl, apiFormat, setSession, setError])

	// Handle user input submission
	const handleSubmit = async () => {
		if (!inputValue.trim() || !aiProvider || !session) return

		const userMessage: Message = {
			id: `msg_${Date.now()}`,
			role: "user",
			content: inputValue.trim(),
			timestamp: Date.now(),
		}

		addMessage(userMessage)
		setInputValue("")
		setIsLoading(true)
		setError(null)

		try {
			const sessionManager = new SessionManager()
			await sessionManager.addMessage(session.id, {
				role: userMessage.role,
				content: userMessage.content,
			})

			// Get AI response
			const response = await aiProvider.sendMessage([...messages, userMessage])

			const assistantMessage: Message = {
				id: `msg_${Date.now()}`,
				role: "assistant",
				content: response,
				timestamp: Date.now(),
			}

			addMessage(assistantMessage)
			await sessionManager.addMessage(session.id, {
				role: assistantMessage.role,
				content: assistantMessage.content,
			})
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to get response")
		} finally {
			setIsLoading(false)
		}
	}

	// Handle keyboard input
	useInput((input, key) => {
		if (key.escape) {
			exit()
		}
	})

	if (!isInitialized) {
		return (
			<Box flexDirection="column" padding={1}>
				<Text color="cyan">Initializing Customer CLI...</Text>
				{error && <Text color="red">Error: {error}</Text>}
			</Box>
		)
	}

	return (
		<Box flexDirection="column" height="100%">
			<Header sessionName={session?.name} provider={provider} model={model} mode={mode} />

			<Box flexDirection="column" flexGrow={1}>
				<MessageList messages={messages} />
			</Box>

			{error && (
				<Box paddingX={1}>
					<Text color="red">Error: {error}</Text>
				</Box>
			)}

			<InputBox value={inputValue} onChange={setInputValue} onSubmit={handleSubmit} isLoading={isLoading} />

			<StatusBar isLoading={isLoading} messageCount={messages.length} workspace={workspace} provider={provider} />
		</Box>
	)
}
