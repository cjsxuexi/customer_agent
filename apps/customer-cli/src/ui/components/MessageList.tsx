import React from "react"
import { Box, Text } from "ink"
import { Message } from "../../types/index.js"

interface MessageListProps {
	messages: Message[]
}

export function MessageList({ messages }: MessageListProps) {
	if (messages.length === 0) {
		return (
			<Box flexDirection="column" padding={1}>
				<Text color="gray">Welcome to Customer CLI!</Text>
				<Text color="gray">Type your message below to start chatting with AI.</Text>
				<Text color="gray">Press Escape to exit.</Text>
			</Box>
		)
	}

	return (
		<Box flexDirection="column" paddingX={1} flexGrow={1}>
			{messages.map((message, index) => (
				<MessageItem key={message.id || index} message={message} />
			))}
		</Box>
	)
}

interface MessageItemProps {
	message: Message
}

function MessageItem({ message }: MessageItemProps) {
	const isUser = message.role === "user"
	const isAssistant = message.role === "assistant"

	return (
		<Box flexDirection="column" marginY={1}>
			<Box flexDirection="row">
				<Text bold color={isUser ? "green" : isAssistant ? "blue" : "gray"}>
					{isUser ? "You" : isAssistant ? "Assistant" : "System"}:{" "}
				</Text>
			</Box>
			<Box marginLeft={2}>
				<Text>{message.content}</Text>
			</Box>
		</Box>
	)
}
