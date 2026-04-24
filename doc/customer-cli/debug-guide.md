# Customer CLI 调试指南

本文档介绍如何在 VS Code 中调试 Customer CLI 应用程序。

## 目录

- [方法 1：使用终端调试（推荐）](#方法-1使用终端调试推荐)
- [方法 2：先编译再调试（断点最稳定）](#方法-2先编译再调试断点最稳定)

---

## 方法 1：使用终端调试（推荐）

这种方法最简单，适合快速调试。使用 Node.js 的 `--inspect` 或 `--inspect-brk` 参数启动调试。

### 步骤

#### 1. 在终端启动调试

打开终端，进入 `customer-cli` 目录：

```bash
cd apps/customer-cli
```

使用以下任一命令启动调试：

**方式 A：使用 `tsx`（推荐，支持 TypeScript 直接运行）**

```bash
# 在首行暂停，等待调试器连接
npx tsx --inspect-brk src/index.ts

# 或者启动后不停留在首行
npx tsx --inspect src/index.ts
```

**方式 B：使用 `node` + `tsx`**

```bash
node --loader tsx --inspect-brk src/index.ts
```

启动后，终端会显示类似以下的信息：

```
Debugger listening on ws://127.0.0.1:9229/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
For help, see: https://nodejs.org/en/docs/inspector
```

#### 2. 在 VS Code 中附加调试器

在 VS Code 中，按 `Ctrl+Shift+P`（或 `Cmd+Shift+P` on Mac）打开命令面板，然后：

1. 输入并选择 `Debug: Attach to Node Process`
2. 在列表中选择对应的 Node 进程（通常显示为 `tsx src/index.ts` 或 `node --loader tsx`）

或者，你可以直接在浏览器中调试：

- 打开 Chrome 或 Edge
- 访问 `chrome://inspect` 或 `edge://inspect`
- 点击 "Open dedicated DevTools for Node"

#### 3. 设置断点

在 VS Code 中打开源文件（如 `src/index.ts`），在代码左侧点击行号设置断点。

#### 4. 触发断点

在终端中操作 CLI，当执行到断点位置时，VS Code 会自动暂停，你可以：

- 查看变量值
- 单步执行（F10/F11）
- 继续运行（F5）
- 查看调用堆栈

### 带参数调试

如果需要传递参数给 CLI：

```bash
npx tsx --inspect-brk src/index.ts --provider roo "你的提示词"
```

### 带环境变量调试

```bash
ROO_AUTH_BASE_URL=https://app.roocode.com npx tsx --inspect-brk src/index.ts
```

---

## 方法 2：先编译再调试（断点最稳定）

这种方法先生成 JavaScript 和 source map 文件，调试时断点映射最准确，显示为红点而非灰点。

### 为什么使用这种方法？

- **断点稳定**：VS Code 可以正确映射 `.js.map` 到 `.ts` 源文件
- **红点显示**：断点会显示为红色，表示已成功绑定
- **无路径映射问题**：不需要额外的 source map 路径配置

### 步骤

#### 1. 编译 TypeScript

进入 `customer-cli` 目录并编译：

```bash
cd apps/customer-cli

# 编译 TypeScript（生成 dist/ 目录和 .js.map 文件）
npx tsc

# 或者使用 build 脚本
npm run build
```

编译成功后，会生成 `dist/` 目录，包含：

- `.js` 文件：编译后的 JavaScript
- `.js.map` 文件：Source map，用于调试映射

#### 2. 使用编译后的文件启动调试

```bash
# 使用 node 直接运行编译后的文件
node --inspect-brk dist/index.js
```

#### 3. 在 VS Code 中附加调试器

与方法 1 相同：

1. 按 `Ctrl+Shift+P` 打开命令面板
2. 选择 `Debug: Attach to Node Process`
3. 选择 `node dist/index.js` 进程

#### 4. 在源文件中设置断点

在 VS Code 中打开 **TypeScript 源文件**（如 `src/index.ts`），设置断点。

由于有 source map，VS Code 会自动将断点映射到编译后的 JavaScript 文件。

### 调试配置（可选）

你可以在 `.vscode/launch.json` 中添加以下配置，一键启动调试：

```json
{
	"version": "0.2.0",
	"configurations": [
		{
			"name": "Debug Customer CLI (Compiled)",
			"type": "node",
			"request": "launch",
			"program": "${workspaceFolder}/apps/customer-cli/dist/index.js",
			"preLaunchTask": "tsc: build - apps/customer-cli/tsconfig.json",
			"sourceMaps": true,
			"outFiles": ["${workspaceFolder}/apps/customer-cli/dist/**/*.js"],
			"console": "integratedTerminal",
			"internalConsoleOptions": "neverOpen"
		}
	]
}
```

使用此配置：

1. 按 `F5` 或点击左侧调试图标的绿色播放按钮
2. 会自动编译并启动调试
3. 断点会正确显示为红点

### 重新编译

修改代码后，需要重新编译：

```bash
npx tsc
```

或者使用监视模式（自动重新编译）：

```bash
npx tsc --watch
```

---

## 调试技巧

### 条件断点

右键断点，选择 "Edit Breakpoint"，可以设置条件：

```javascript
// 只在变量满足条件时暂停
message.length > 100

// 只在特定迭代次数时暂停
i === 5
```

### 日志断点

右键断点，选择 "Log Message"，可以只输出日志而不暂停：

```
当前消息长度: {message.length}
```

### 查看变量

- **悬停查看**：鼠标悬停在变量上
- **监视表达式**：在左侧 "Watch" 面板添加表达式，如 `messages.length`
- **调试控制台**：在下方调试控制台输入表达式查看值

### 常用调试快捷键

| 快捷键          | 功能                  |
| --------------- | --------------------- |
| `F5`            | 继续运行              |
| `F10`           | 单步跳过（Step Over） |
| `F11`           | 单步进入（Step Into） |
| `Shift+F11`     | 单步跳出（Step Out）  |
| `Ctrl+Shift+F5` | 重新启动              |
| `Shift+F5`      | 停止调试              |

---

## 常见问题

### Q: 断点显示为灰色（Unbound breakpoint）？

**原因**：VS Code 无法将 TypeScript 源文件映射到运行的代码。

**解决方法**：

1. 使用方法 2（先编译再调试）
2. 确保 `tsconfig.json` 中设置了 `"sourceMap": true`
3. 检查 `.vscode/launch.json` 中的 `outFiles` 路径是否正确

### Q: 调试器无法附加到进程？

**原因**：Node 进程可能已经结束，或者端口被占用。

**解决方法**：

1. 确保 Node 进程仍在运行
2. 检查是否有其他调试器占用了 9229 端口
3. 使用不同的端口：`--inspect=9230`

### Q: 断点在实际运行位置的前几行停止？

**原因**：Source map 映射有偏差。

**解决方法**：

1. 重新编译代码
2. 确保使用的是最新编译的 `dist/` 文件
3. 检查 `tsconfig.json` 中的 `target` 和 `module` 设置

---

## 调试单元测试

### 方法 1：使用 JavaScript Debug Terminal（推荐）

这是调试单元测试最简单的方式，无需手动附加调试器，断点会自动生效。

#### 步骤

1. **打开 JavaScript Debug Terminal**

    在 VS Code 中，按 `Ctrl+Shift+P`（或 `Cmd+Shift+P` on Mac）打开命令面板，然后：

    - 输入并选择 `Debug: Create JavaScript Debug Terminal`
    - 这会打开一个特殊的终端，自动启用调试功能

2. **在 Debug Terminal 中运行测试**

    ```bash
    cd apps/cli
    npx vitest run src/lib/context/__tests__/token-counter.test.ts -t "should create ContextManager with encoder config from file" --no-file-parallelism
    ```

    **参数说明：**

    - `npx vitest run` - 使用 Vitest 运行测试（单次运行模式）
    - `src/lib/context/__tests__/token-counter.test.ts` - 测试文件路径
    - `-t "should create ContextManager with encoder config from file"` - 按测试名称过滤，只运行匹配的测试
    - `--no-file-parallelism` - 禁用文件并行执行（确保断点能正确命中）

3. **设置断点**

    在 VS Code 中打开测试文件或源文件，在代码左侧点击行号设置断点（会显示为红点）。

4. **运行并调试**

    执行命令后，程序会在断点处自动暂停，你可以：

    - 查看变量值
    - 单步执行（F10/F11）
    - 继续运行（F5）
    - 查看调用堆栈

#### 运行特定 describe 块下的所有测试

```bash
cd apps/cli && npx vitest run src/lib/context/__tests__/token-counter.test.ts -t "createContextManager with custom-providers.json" --no-file-parallelism
```

---

### 方法 2：使用 `--inspect-brk` 手动附加调试器

适用于需要在测试启动前暂停的场景。

#### 步骤

1. **在终端启动调试**

    ```bash
    cd apps/cli
    npx vitest run src/lib/context/__tests__/token-counter.test.ts -t "should create ContextManager with encoder config from file" --inspect-brk --no-file-parallelism --test-timeout=300000
    ```

    **注意：** 必须使用 `--test-timeout=300000` 增加超时时间，否则调试器未及时附加会导致测试超时。

2. **在 VS Code 中附加调试器**

    启动后，终端会显示：

    ```
    Debugger listening on ws://127.0.0.1:9229/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
    For help, see: https://nodejs.org/en/docs/inspector
    ```

    然后：

    - 按 `Ctrl+Shift+P` 打开命令面板
    - 选择 `Debug: Attach to Node Process`
    - 选择对应的 Node 进程

3. **设置断点并继续**

    在测试文件或源文件中设置断点，然后按 `F5` 继续执行。

---

### 方法 3：使用 `--inspect` 不停留在首行

如果你不想在测试启动时暂停，可以使用 `--inspect`：

```bash
cd apps/cli && npx vitest run src/lib/context/__tests__/token-counter.test.ts -t "should create ContextManager with encoder config from file" --inspect --no-file-parallelism
```

这种方式启动后不会暂停，你可以提前设置好断点，然后附加调试器。

---

## 相关文件

- `apps/customer-cli/src/index.ts` - CLI 入口文件
- `apps/customer-cli/tsconfig.json` - TypeScript 配置
- `.vscode/launch.json` - VS Code 调试配置
