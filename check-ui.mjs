import {build} from 'esbuild';
import {renderToString} from 'react-dom/server';
import React from 'react';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
await fs.mkdir('runtime',{recursive:true});
const output=path.resolve('runtime/ui-check.mjs');
await build({entryPoints:['app.jsx'],bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic',outfile:output});
const {App}=await import(pathToFileURL(output));
for(const [view,title] of [['overview','公网 MCP 地址'],['monitor','日志来源'],['config','授权目录'],['guide','去 ngrok 官网申请免费公网域名']]){
  const html=renderToString(React.createElement(App,{initialView:view}));
  assert.ok(html.includes(title),view+' content');
  assert.ok(html.includes('card'),view+' HeroUI card');
  assert.ok(html.includes('button'),view+' HeroUI buttons');
  for(const removed of ['检查连接','重新检查','刷新状态','刷新显卡','读取项目日志','连接帮助','工作空间概览']) assert.ok(!html.includes(removed),view+' removed '+removed);
  if(view==='overview') {
    assert.equal((html.match(/>启动<\/span>|>启动<\/button>/g)||[]).length, 2); // One action for MCP, one for ngrok.
    assert.ok(!html.includes('重启 MCP 后生效'));
  }
  if(view==='monitor') {
    assert.ok(html.includes('自动更新'));
    assert.ok(html.includes('跟随滚动'));
    assert.ok(html.includes('MCP 日志'));
    assert.ok(html.includes('隧道日志'));
    assert.ok(html.includes('项目日志'));
  }
  if(view==='config') assert.ok(html.includes('MCP 工具')&&html.includes('终端设置'));
  console.log('PASS: HeroUI render '+view);
}
const html=await fs.readFile('index.html','utf8');
assert.ok(html.includes('data-theme="light"'));
assert.ok(!html.includes('<style'));
const css=await fs.readFile('styles.css','utf8');
assert.ok(css.includes('@import "@heroui/styles"'));
assert.ok(!css.includes('{'));
console.log('PASS: light theme + official HeroUI styles; no custom CSS rules');
await fs.rm(output,{force:true}).catch(()=>{});
