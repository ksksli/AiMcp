import React from 'react';
import {Card} from '@heroui/react/card';
import {Chip} from '@heroui/react/chip';

function Step({number,title,children}) {
  return <Card className="p-6 sm:p-7"><Card.Header className="flex-row items-center gap-3"><Chip size="sm" variant="soft">{number}</Chip><Card.Title>{title}</Card.Title></Card.Header><Card.Content className="mt-4 space-y-3 text-sm leading-7">{children}</Card.Content></Card>;
}
export function Guide(){return <div className="space-y-5">
  <Step number="1" title="去 ngrok 官网申请免费公网域名">
    <p>前往 <a className="text-accent underline" href="https://dashboard.ngrok.com/" target="_blank" rel="noreferrer">ngrok 官网控制台</a> 注册并登录，完成两件事（全程无需打开终端）：</p>
    <ul className="list-disc space-y-2 pl-5">
      <li>复制你的 <strong>Authtoken（认证令牌）</strong>；</li>
      <li>免费领取一个固定域名（Static Domain，例如 <code>https://your-name.ngrok-free.dev</code>）。</li>
    </ul>
  </Step>
  <Step number="2" title="在「配置」页面填写令牌、域名与授权目录">
    <ul className="list-disc space-y-2 pl-5">
      <li>点击左侧导航的 <strong>「配置」</strong> 页面。</li>
      <li>在 <strong>「隧道配置 → ngrok 认证令牌」</strong> 粘贴刚才复制的 Authtoken，点击 <strong>「保存认证令牌」</strong>（状态变为「已认证」即可，仅首次需要）。</li>
      <li>在 <strong>「隧道配置 → 公网域名」</strong> 输入完整 HTTPS 域名（如 <code>https://your-name.ngrok-free.dev</code>，不要包含 <code>/mcp</code>），点击 <strong>「保存隧道配置」</strong>。</li>
      <li>在 <strong>「授权目录」</strong> 中添加允许 AI 读写的本地项目文件夹，点击 <strong>「保存」</strong>。</li>
    </ul>
  </Step>
  <Step number="3" title="在「概览」页面启动服务并复制链接">
    <ul className="list-disc space-y-2 pl-5">
      <li>点击左侧导航的 <strong>「概览」</strong> 页面。</li>
      <li>先在 <strong>「MCP 服务」</strong> 卡片点击 <strong>「启动」</strong>，再在 <strong>「隧道」</strong> 卡片点击 <strong>「启动」</strong>。</li>
      <li>等待两个状态都变为运行中/已连接后，在 <strong>「连接地址 → 公网 MCP 地址」</strong> 右侧点击 <strong>复制按钮</strong>，获取形如 <code>https://your-name.ngrok-free.dev/mcp</code> 的地址。</li>
    </ul>
  </Step>
  <Step number="4" title="去 AI 官网配置自定义 MCP">
    <ul className="list-disc space-y-2 pl-5">
      <li>打开 Gemini 等支持自定义 MCP 的 AI 官网，进入 <strong>自定义应用 / Developer Mode / MCP 设置</strong>（可参考 <a className="text-accent underline" href="https://developers.google.com/connected-apps/mcp/dev-mode/usage" target="_blank" rel="noreferrer">Gemini 官方说明</a>）。</li>
      <li>新增自定义 MCP 服务器，粘贴刚才复制的链接：<code>https://your-name.ngrok-free.dev/mcp</code>（注意末尾必须为 <code>/mcp</code>）。</li>
      <li>保存并连接后即可在对话中调用本机工具。闲置时建议回到 <strong>「概览」</strong> 页面点击 <strong>「停止」</strong> 关闭隧道。</li>
    </ul>
  </Step>
</div>}
