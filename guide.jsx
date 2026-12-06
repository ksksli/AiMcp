import React from 'react';
import {Card} from '@heroui/react/card';
import {Chip} from '@heroui/react/chip';

const Command=({children})=><pre className="overflow-auto whitespace-pre-wrap break-words rounded-xl bg-default p-4 font-mono text-xs leading-7">{children}</pre>;
function Step({number,title,children}) {
  return <Card className="p-6 sm:p-7"><Card.Header className="flex-row items-center gap-3"><Chip size="sm" variant="soft">{number}</Chip><Card.Title>{title}</Card.Title></Card.Header><Card.Content className="mt-4 space-y-4 text-sm leading-7">{children}</Card.Content></Card>;
}
export function Guide(){return <div className="space-y-5">
  <Step number="1" title="安装与首次启动">
    <p>适用于 Windows。先安装 Node.js 22.12 或更高版本、Git 和 ngrok。显卡监控还需要 NVIDIA 驱动提供的 nvidia-smi。</p>
    <Command>{`git clone https://github.com/ksksli/AiMcp.git
cd AiMcp
npm ci
npm install -g @wonderwhy-er/desktop-commander supergateway
npm run build`}</Command>
    <p>在 ngrok 官方控制台领取认证令牌，完成一次本机认证。请勿将真实令牌提交到仓库或分享给他人。</p>
    <Command>{`ngrok config add-authtoken <YOUR_NGROK_AUTHTOKEN>`}</Command>
    <p>双击项目里的 <code>open-manager.vbs</code>，会在后台启动管理台并打开网页。以后均可使用这个入口，无需在终端操作。</p>
  </Step>
  <Step number="2" title="设置目录与隧道">
    <p>进入“配置”，添加允许读写的项目目录并保存。目录授权包含子目录。第一次启动时必须至少设置一个目录。</p>
    <p>将你自己账号在 ngrok 控制台分配的 HTTPS 域名填入“公网域名”，不要包含 <code>/mcp</code> 路径，保存配置。</p>
    <p>进入“概览”，先启动 MCP，再启动隧道。两个状态正常后，复制公网 MCP 地址。</p>
    <div className="grid gap-3 sm:grid-cols-3"><div><p className="font-medium">3002</p><p className="text-muted">本机管理页面</p></div><div><p className="font-medium">3001</p><p className="text-muted">MCP 服务，路径 /mcp</p></div><div><p className="font-medium">4040</p><p className="text-muted">ngrok 本地检查接口</p></div></div>
    <p>ngrok 将公网请求转发到 3001；页面按钮启动和停止对应程序，不是单独开关端口。</p>
  </Step>
  <Step number="3" title="连接 Gemini 网页版">
    <ol className="list-decimal space-y-2 pl-5"><li>在 Gemini 的自定义应用或 Developer Mode 中添加 MCP 服务器。</li><li>粘贴概览页复制的完整 HTTPS 地址，末尾应为 <code>/mcp</code>。</li><li>按 Gemini 页面提示完成连接和权限设置，确认可发现 Desktop Commander 工具。</li><li>在聊天中通过 @应用名称 调用。例如：“列出授权项目的文件”或“读取训练日志”。</li></ol>
    <p>工具未出现时，在 Developer Mode 的 Tool Schemas 中使用 Sync schema，或重新连接应用。界面入口以你的 Gemini 账号实际提供的功能为准。</p>
    <p>Gemini 的操作确认由 Gemini 管理，本管理台不能取消。更换隧道域名后，需要更新 Gemini 中的地址。</p>
  </Step>
  <Step number="4" title="查看运行与日志">
    <p>“运行监控”每 5 秒更新显卡和 Python 进程。日志可选择 MCP、隧道或项目，默认每 5 秒更新，支持暂停和跟随滚动。</p>
    <p>MCP 与隧道日志只采集通过管理台启动的进程。外部启动的进程需要在概览中重启接管，才会开始记录。</p>
    <p>项目日志需要填写授权目录内已存在的文本文件完整路径；停止输入约半秒后开始读取。支持 .log、.txt、.jsonl、.csv 和 .out。</p>
    <p>训练程序必须将输出写入该文件。管理台不能从其他终端恢复历史输出，也不自动生成训练日志或启动训练；训练命令可以由 Gemini 的终端工具执行。</p>
    <p>配置页的 MCP 工具列表进入页面时自动加载，每 60 秒更新。切换页面或隐藏网页后，相应轮询会暂停。</p>
  </Step>
  <Step number="5" title="日常操作与排查">
    <ul className="list-disc space-y-2 pl-5"><li>目录配置保存后，重启 MCP 生效；域名配置保存后，重启隧道生效。</li><li>停止 MCP 不会同时停止隧道；停止隧道后，本地 MCP 仍可运行。</li><li>关闭管理网页不会结束后台服务。再次双击启动入口即可返回。</li><li>连接失败先看概览状态，再查看对应服务日志。端口被其他程序占用时不会强行结束无关进程。</li><li>重启 MCP 会中断连接，并可能丢失进程输出会话。训练期间谨慎重启。</li><li>没有 NVIDIA 显卡或驱动时，显卡区域可能报错，文件和服务管理仍可使用。</li></ul>
    <p>目录列表限制文件工具，终端命令仍以当前 Windows 用户身份执行。当前公网 MCP 没有鉴权：拿到地址的人可能调用工具。只分享给可信使用者，闲置时停止隧道。</p>
    <p>本机配置、日志和备份分别保存在 <code>manager-settings.json</code>、<code>runtime/</code> 和用户目录下的 <code>.claude-server-commander/config.json</code>；它们不应提交到公共仓库。</p>
    <p className="flex flex-wrap gap-4"><a className="text-accent underline" href="https://ngrok.com/docs/getting-started" target="_blank" rel="noreferrer">ngrok 安装与认证</a><a className="text-accent underline" href="https://developers.google.com/connected-apps/mcp/dev-mode/usage" target="_blank" rel="noreferrer">Gemini MCP 官方说明</a></p>
  </Step>
</div>}
