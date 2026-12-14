import React from 'react';
import {CeramicCard, CeramicRecess} from './ceramic.jsx';

function Step({number,title,children}) {
  return <section className="step">
    <CeramicRecess as="span" className="step-num">{String(number).padStart(2,'0')}</CeramicRecess>
    <div className="min-w-0"><h2>{title}</h2>{children}</div>
  </section>;
}

export function Guide({goTo}) {
  return <CeramicCard className="steps">
    <Step number="1" title="去 ngrok 官网申请免费公网域名">
      <p>登录 <a href="https://dashboard.ngrok.com/" target="_blank" rel="noreferrer">ngrok 控制台</a>，复制认证令牌（Authtoken），领取固定域名（Static Domain）。</p>
      <p>认证令牌用于连接 ngrok，不能限制谁能访问你的公网地址。</p>
    </Step>
    <Step number="2" title="设置隧道和授权目录">
      <p>打开<button type="button" onClick={()=>goTo('config')}>配置</button>，粘贴令牌并点「保存认证令牌」。已有令牌可跳过。</p>
      <p>输入完整域名，例如 <code>https://your-name.ngrok-free.dev</code>，不带 <code>/mcp</code>，点「保存隧道配置」。</p>
      <p>在「授权目录」添加允许读写的项目文件夹并保存。仅授权必要目录，改动在重启 MCP 后生效。</p>
    </Step>
    <Step number="3" title="启动服务，复制连接地址">
      <p>回到<button type="button" onClick={()=>goTo('overview')}>概览</button>，先启动 MCP 服务，再启动隧道。</p>
      <p>等服务显示「运行中」、隧道显示「已连接」后，点「复制地址」。完整地址以 <code>/mcp</code> 结尾。</p>
    </Step>
    <Step number="4" title="在 AI 应用中连接 MCP">
      <p>在支持自定义 MCP 的应用中新增服务器，粘贴完整地址并连接。使用 Gemini 可参考 <a href="https://developers.google.com/connected-apps/mcp/dev-mode/usage" target="_blank" rel="noreferrer">官方说明</a>。</p>
      <p>请勿公开分享连接地址。不用时，回到「概览」停止隧道。</p>
    </Step>
  </CeramicCard>;
}
