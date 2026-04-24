import React from "react"
import { Box, Text } from "ink"

interface StatusBarProps {
	isLoading: boolean
	messageCount: number
	workspace: string
	provider?: string
}

export function StatusBar({ isLoading, messageCount, workspace, provider }: StatusBarProps) {
	return (
		<Box flexDirection="row" justifyContent="space-between" paddingX={1} paddingY={1} backgroundColor="gray">
			<Box>{isLoading ? <Text color="yellow">Thinking...</Text> : <Text color="white">Ready</Text>}</Box>
			<Box>
				<Text color="white">
					Msgs: {messageCount}
					{provider && ` | ${provider}`}
					{` | ${workspace}`}
				</Text>
			</Box>
		</Box>
	)
}
