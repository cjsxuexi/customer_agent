import React from "react"
import { Box, Text, useInput } from "ink"

interface InputBoxProps {
	value: string
	onChange: (value: string) => void
	onSubmit: () => void
	isLoading: boolean
}

export function InputBox({ value, onChange, onSubmit, isLoading }: InputBoxProps) {
	useInput((input, key) => {
		if (key.return) {
			onSubmit()
		} else if (key.backspace || key.delete) {
			onChange(value.slice(0, -1))
		} else if (!key.ctrl && !key.meta && input) {
			onChange(value + input)
		}
	})

	return (
		<Box flexDirection="column" borderStyle="single" borderTop paddingX={1} paddingY={1}>
			<Box flexDirection="row">
				<Text color="green">&gt; </Text>
				<Text>{value}</Text>
				{isLoading && (
					<Box marginLeft={1}>
						<Text color="yellow">...</Text>
					</Box>
				)}
			</Box>
			<Box marginTop={1}>
				<Text color="gray" dimColor>
					Press Enter to send, Escape to exit
				</Text>
			</Box>
		</Box>
	)
}
