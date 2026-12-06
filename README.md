# AiMcp

Windows 本地 MCP 管理台，使用 HeroUI React 官方浅色组件。通过 Supergateway 将 Desktop Commander 暴露为 Streamable HTTP，再由 ngrok 提供 HTTPS 地址，供 Gemini 等 MCP 客户端连接。

## 快速开始

准备 Node.js **22.12+**、Git 和 [ngrok](https://ngrok.com/docs/getting-started)。首次安装需要在终端运行：

```powershell
git clone https://github.com/ksksli/AiMcp.git
cd AiMcp
npm ci
npm install -g @wonderwhy-er/desktop-commander supergateway
npm run build
ngrok config add-authtoken <YOUR_NGROK_AUTHTOKEN>
```

令牌来自你自己的 ngrok 控制台，只在本机设置，不要提交到仓库。

双击项目里的 **open-manager.vbs**，会静默启动后台管理台并打开 [本地页面](http://127.0.0.1:3002)。首次设置后，日常服务启停均可在页面完成。

1. 在“配置”中添加授权目录并保存。首次启动必须至少设置一个目录。
2. 填入你自己 ngrok 账号分配的完整 HTTPS 域名，不包含 `/mcp` 路径，保存。
3. 在“概览”中先启动 MCP，再启动隧道。
4. 复制公网 MCP 地址，添加到 Gemini 的自定义 MCP 应用。服务器地址以 `/mcp` 结尾。

页面内的 **“使用指南”** 包含详细步骤、日志说明和常见问题。Gemini 入口和可用性以账号实际界面为准，可参考 [Google 官方连接说明](https://developers.google.com/connected-apps/mcp/dev-mode/usage)。工具未出现时同步 Tool Schemas 或重新连接应用。Gemini 操作确认由客户端管理。

## 页面功能

| 页面 | 内容 |
| --- | --- |
| 概览 | MCP、ngrok 独立启停和重启，状态和公网地址复制 |
| 运行监控 | NVIDIA 显卡指标、Python 进程、MCP / 隧道 / 项目日志 |
| 配置 | 授权目录、隧道域名、终端设置、自动加载工具列表 |
| 使用指南 | 安装、连接 Gemini、日志使用、日常操作与排查 |

状态、监控和日志每 5 秒更新，工具列表每 60 秒更新。页面隐藏时暂停轮询，离开监控或配置页面时停止对应轮询。

| 端口 | 用途 |
| --- | --- |
| 3002 | 本机管理台，仅绑定回环地址 |
| 3001 | MCP 服务，路径 `/mcp` |
| 4040 | ngrok 本地检查接口 |

启动按钮运行对应的服务进程。ngrok 将公网请求转发到 3001，并不与 MCP 同时监听 3001。停止 MCP 不会停止隧道。关闭网页不会停止后台服务。

## 日志与训练

MCP 与隧道启动后的输出持续写入 `runtime/gateway-*.log`、`runtime/tunnel-*.log`。外部启动且未重启接管的服务无法追溯采集其终端历史输出。

项目日志填写授权目录内已经存在的文本文件完整路径。支持 `.log`、`.txt`、`.jsonl`、`.csv`、`.out`，显示末尾最多 250 行 / 96 KB，可暂停更新或跟随滚动。训练程序需要自行将输出写入该日志文件。

管理台不直接提交训练任务，训练命令可由客户端调用 Desktop Commander 的终端工具执行。重启 MCP 会断开连接，并可能丢失进程输出会话。显卡监控需要 NVIDIA 驱动提供的 `nvidia-smi`。

## 配置与访问范围

- `manager-settings.json`：本机隧道域名；缺失时使用空域名，先在页面配置后再启动隧道。示例见 `manager-settings.example.json`。
- `%USERPROFILE%\.claude-server-commander\config.json`：Desktop Commander 配置。缺失时创建空授权目录和默认命令限制，不覆盖现有配置。
- `runtime/`：服务日志、配置备份与生成的网关启动配置。

目录保存后重启 MCP 生效，域名保存后重启隧道生效。配置保存前会生成本机备份。

目录授权约束文件工具，终端不是目录沙箱，仍以当前 Windows 用户身份运行。当前公网 MCP 未启用鉴权，持有公网地址的人可能调用工具，应只连接可信客户端并在闲置时停止隧道。管理台本身不通过 ngrok 暴露。

本机配置、认证信息、日志、备份、依赖和构建产物均不提交到仓库。

## 开发与检查

```powershell
npm run build
node check-ui.mjs
node --test polling.test.mjs gpu.test.mjs
node check-feeds.mjs
```

`check-ui.mjs` 检查四页 HeroUI 服务端渲染；`polling.test.mjs` 检查更新周期、隐藏暂停、并发与停止行为；`check-feeds.mjs` 在独立测试端口检查日志追加和实际显卡数据，需要 NVIDIA 驱动。

前端修改后运行 `npm run build` 并刷新页面。后端修改后需重启管理台。依赖说明见 [THIRD-PARTY.md](THIRD-PARTY.md)。
