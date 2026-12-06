import http from 'node:http';
import fs from 'node:fs/promises';
import { openSync, closeSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const home = process.env.USERPROFILE;
const base = path.dirname(fileURLToPath(import.meta.url));
const configFile = path.join(home, '.claude-server-commander', 'config.json');
const runtime = path.join(base, 'runtime');
const port = 3002;
const endpoint = 'http://127.0.0.1:3001/mcp';
const settingsFile = path.join(base, 'manager-settings.json');
const settings = async () => {
  try { return JSON.parse(await fs.readFile(settingsFile, 'utf8')); }
  catch(error) { if(error.code!=='ENOENT')throw error;return {tunnelUrl:'',upstreamPort:3001}; }
};
await fs.mkdir(runtime, { recursive: true });
const html = await fs.readFile(path.join(base, 'index.html'));
const ps = async script => {
  const encoded = Buffer.from("[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ErrorActionPreference='Stop'; " + script, 'utf16le').toString('base64');
  const { stdout } = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, timeout: 12000, maxBuffer: 2 * 1024 * 1024 });
  return stdout.trim();
};
const config = async () => {
  try { return JSON.parse((await fs.readFile(configFile,'utf8')).replace(/^\uFEFF/,'')); }
  catch(error) {
    if(error.code!=='ENOENT')throw error;
    await fs.mkdir(path.dirname(configFile),{recursive:true});
    const initial={allowedDirectories:[],defaultShell:'powershell.exe',blockedCommands:['remove-item','rm','rmdir','del','erase','rd','format','format-volume','diskpart','git']};
    try {await fs.writeFile(configFile,JSON.stringify(initial,null,2)+'\n',{flag:'wx'});} catch(e){if(e.code!=='EEXIST')throw e;}
    return config();
  }
};
async function snapshot() {
  const raw = await ps(`$listener=Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; $owner=$null; if($listener){$owner=Get-CimInstance Win32_Process -Filter ('ProcessId='+$listener.OwningProcess)}; $python=@(Get-CimInstance Win32_Process | Where-Object {$_.Name -match '^python(w|[0-9.]*)?\\.exe$'} | Select-Object ProcessId,Name,ExecutablePath); @{pid=$(if($listener){$listener.OwningProcess}else{0});isGateway=[bool]($owner -and $owner.CommandLine -match 'supergateway');python=$python} | ConvertTo-Json -Depth 4 -Compress`);
  const state = JSON.parse(raw);
  let tunnel = null;
  try {
    const result = await fetch('http://127.0.0.1:4040/api/tunnels', { signal: AbortSignal.timeout(2500) }).then(r => r.json());
    tunnel = result.tunnels?.find(t => /(?:localhost|127\.0\.0\.1):3001\/?$/.test(t.config?.addr || '')) || null;
  } catch {}
  const tunnelPid = Number(await tunnelProcess());
  return { ...state, endpoint, tunnelPid, tunnel: tunnel ? { url: tunnel.public_url.replace(/\/$/, '') + '/mcp', upstream: tunnel.config.addr } : null, configFile };
}
async function tunnelProcess() {
  return ps(`$p=@(Get-CimInstance Win32_Process | Where-Object {$_.Name -eq 'ngrok.exe' -and $_.CommandLine -match '\\bhttp\\s+3001\\b'}); if($p.Count -gt 1){throw 'Multiple ngrok processes for port 3001'}; if($p.Count -eq 1){$p[0].ProcessId}else{0}`);
}
async function startTunnel() {
  if (Number(await tunnelProcess())) throw Error('隧道已运行');
  const occupied = await ps(`@(Get-NetTCPConnection -LocalPort 4040 -State Listen -ErrorAction SilentlyContinue).Count`);
  if (Number(occupied)) throw Error('端口 4040 已占用');
  const cfg = await settings();
  if(!cfg.tunnelUrl)throw Error('请先在配置页设置你自己的 ngrok 域名');
  const executable = await ps('(Get-Command ngrok.exe -ErrorAction Stop).Source');
  const logPath = path.join(runtime, `tunnel-${stamp()}.log`);
  const fd = openSync(logPath, 'a');
  let child;
  try {
    child = spawn(executable, ['http', '3001', '--url', cfg.tunnelUrl, '--log', 'stdout', '--log-format', 'json'], { cwd: home, windowsHide: true, detached: true, stdio: ['ignore',fd,fd] });
    await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)});
    child.unref();
  } finally { closeSync(fd); }
  for(let i=0;i<30;i++) {
    await new Promise(r=>setTimeout(r,500));
    try {
      const data = await fetch('http://127.0.0.1:4040/api/tunnels',{signal:AbortSignal.timeout(1000)}).then(r=>r.json());
      if(data.tunnels?.some(t=>t.public_url===cfg.tunnelUrl))return {message:'隧道已启动'};
    } catch {}
  }
  throw Error('隧道尚未连接，请查看隧道日志');
}
async function stopTunnel() {
  const pid=Number(await tunnelProcess());
  if(!pid)return {message:'隧道已停止'};
  await ps(`$p=Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}'; if($p.Name -ne 'ngrok.exe' -or $p.CommandLine -notmatch '\\bhttp\\s+3001\\b'){throw 'Tunnel changed'}; Stop-Process -Id ${pid} -ErrorAction Stop`);
  for(let i=0;i<15;i++){await new Promise(r=>setTimeout(r,200));if(!Number(await tunnelProcess()))return {message:'隧道已停止'}}
  throw Error('隧道仍在退出');
}
async function saveTunnel(body) {
  const url=new URL(body.tunnelUrl);
  if(url.protocol!=='https:'||url.username||url.password||url.port||!['','/'].includes(url.pathname)||url.search||url.hash)throw Error('请输入完整 HTTPS 域名，不包含路径');
  await fs.copyFile(settingsFile,path.join(runtime,`tunnel-config-backup-${stamp()}.json`)).catch(e=>{if(e.code!=='ENOENT')throw e});
  await fs.writeFile(settingsFile,JSON.stringify({tunnelUrl:url.origin,upstreamPort:3001},null,2)+'\n');
  return {message:'已保存，重启隧道后生效'};
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
let busy = false;
async function exclusive(fn) {
  if (busy) throw new Error('另一个操作尚未完成，请稍后重试');
  busy = true;
  try { return await fn(); } finally { busy = false; }
}
async function startGateway() {
  const state = await snapshot();
  if (state.pid) throw new Error(`端口 3001 已被 PID ${state.pid} 使用`);
  const npm = path.join(process.env.APPDATA, 'npm', 'node_modules');
  const entry = path.join(npm, 'supergateway', 'dist', 'index.js');
  await fs.access(entry);
  const cfg = await config();
  if (!Array.isArray(cfg.allowedDirectories) || cfg.allowedDirectories.length === 0) throw new Error('授权目录不能为空');
  const launchConfig = path.join(runtime, 'gateway-launch.json');
  const commanderEntry = path.join(npm, '@wonderwhy-er', 'desktop-commander', 'dist', 'index.js');
  await fs.access(commanderEntry);
  await fs.writeFile(launchConfig, JSON.stringify({port:3001,host:'127.0.0.1',logLevel:'info',mcpServers:{desktop:{command:process.execPath,args:[commanderEntry],path:'/',outputTransport:'streamableHttp',streamableHttpPath:'/mcp'}}},null,2));
  const logPath = path.join(runtime, `gateway-${stamp()}.log`);
  const fd = openSync(logPath, 'a');
  let child;
  try {
    child = spawn(process.execPath, ['--import', pathToFileURL(path.join(base,'windows-hidden.mjs')).href, entry, '--config', launchConfig], { cwd: home, detached: true, windowsHide: true, stdio: ['ignore', fd, fd] });
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
    child.unref();
  } finally { closeSync(fd); }
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 350));
    if ((await snapshot()).pid === child.pid) return { message: 'MCP 服务已启动', logPath };
  }
  throw new Error(`尚未确认服务监听，请查看 ${logPath}`);
}
async function stopGateway() {
  const state = await snapshot();
  if (!state.pid) return { message: 'MCP 服务已经停止' };
  if (!state.isGateway) throw new Error('端口拥有者不是 Supergateway，拒绝停止');
  // Kill this gateway PID only. Never use a process-tree kill: it may include training jobs.
  await ps(`$listener=Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue | Where-Object OwningProcess -eq ${Number(state.pid)}; $proc=Get-CimInstance Win32_Process -Filter 'ProcessId=${Number(state.pid)}'; if(!$listener -or $proc.CommandLine -notmatch 'supergateway'){throw 'Service changed; retry'}; Stop-Process -Id ${Number(state.pid)} -ErrorAction Stop`);
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 200));
    if (!(await snapshot()).pid) return { message: 'MCP 网关已停止；ngrok 保持运行' };
  }
  throw new Error('端口仍占用，请刷新状态');
}
async function mcpProbe() {
  let session;
  const call = async (id, method, params) => {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-03-26' };
    if (session) headers['Mcp-Session-Id'] = session;
    const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }), signal: AbortSignal.timeout(20000) });
    session = response.headers.get('mcp-session-id') || session;
    if (!response.ok) throw new Error(`MCP HTTP ${response.status}`);
    const text = await response.text();
    const messages = text.startsWith('{') ? [JSON.parse(text)] : text.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5).trim()));
    const reply = messages.find(m => m.id === id);
    if (!reply || reply.error) throw new Error(reply?.error?.message || '没有收到 MCP 请求响应');
    return reply.result;
  };
  try {
    const init = await call(1, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'local-mcp-manager', version: '1.0' } });
    if (session) await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Mcp-Session-Id': session, 'MCP-Protocol-Version': '2025-03-26' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }), signal: AbortSignal.timeout(5000) });
    const listed = await call(2, 'tools/list', {});
    return { server: init.serverInfo, tools: listed.tools.map(t => ({ name: t.name, title: t.title || t.annotations?.title || t.name })) };
  } finally {
    if (session) await fetch(endpoint, { method: 'DELETE', headers: { 'Mcp-Session-Id': session, 'MCP-Protocol-Version': '2025-03-26' }, signal: AbortSignal.timeout(3000) }).catch(() => {});
  }
}
async function projectLog(filename) {
  const cfg = await config();
  const full = await fs.realpath(filename);
  let permitted = false;
  for (const dir of cfg.allowedDirectories) {
    const root = await fs.realpath(dir).catch(() => null);
    if (!root) continue;
    const relative = path.relative(root, full);
    if (relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) permitted = true;
  }
  if (!permitted) throw new Error('日志路径必须在当前授权目录内');
  if (!/\.(log|txt|jsonl|csv|out)$/i.test(full)) throw new Error('请选择 .log / .txt / .jsonl / .csv / .out 文本日志');
  return tail(full);
}
async function tail(filename) {
  const handle = await fs.open(filename, 'r');
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) throw new Error('请选择文件');
    const length = Math.min(stat.size, 96 * 1024);
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, stat.size - length);
    return buffer.toString('utf8').split(/\r?\n/).slice(-250).join('\n');
  } finally { await handle.close(); }
}
async function saveDirectories(directories) {
  if (!Array.isArray(directories) || !directories.length || directories.some(d => typeof d !== 'string' || !path.isAbsolute(d))) throw new Error('至少保留一个绝对目录路径');
  const resolved = [];
  for (const dir of directories) {
    const real = await fs.realpath(dir);
    if (!(await fs.stat(real)).isDirectory()) throw new Error(`不是目录：${dir}`);
    if (!resolved.some(d => d.toLowerCase() === real.toLowerCase())) resolved.push(real);
  }
  const cfg = await config();
  const backup = path.join(runtime, `config-backup-${stamp()}.json`);
  await fs.copyFile(configFile, backup);
  cfg.allowedDirectories = resolved;
  const temp = configFile + '.manager-tmp';
  await fs.writeFile(temp, JSON.stringify(cfg, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
  await fs.rename(temp, configFile);
  return { message: '目录已保存。点击“重启 MCP”使配置对所有连接生效', backup, directories: resolved };
}
async function bodyOf(req) {
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 32768) throw new Error('请求过大'); }
  return body ? JSON.parse(body) : {};
}
const server = http.createServer(async (req, res) => {
  const host = req.headers.host;
  const origin = req.headers.origin;
  const validHosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  const respond = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); };
  if (!validHosts.includes(host) || (origin && !validHosts.some(h => origin === `http://${h}`))) return respond(403, { error: '仅允许本机页面访问' });
  const url = new URL(req.url, `http://${host}`);
  const assets = { '/assets/app.css': ['app.css', 'text/css; charset=utf-8'], '/assets/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/assets/roboto.woff2': ['roboto.woff2', 'font/woff2'] };
  if (req.method === 'GET' && assets[url.pathname]) {
    try {
      const [name, type] = assets[url.pathname];
      const content = await fs.readFile(path.join(base, 'public', name));
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      return res.end(content);
    } catch { return respond(404, { error: '资源尚未构建，请运行 npm run build' }); }
  }
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", 'X-Content-Type-Options': 'nosniff' });
    return res.end(html);
  }
  if (req.headers['x-mcp-manager'] !== '1') return respond(403, { error: '请从管理页面操作' });
  try {
    let result;
    if (req.method === 'GET' && url.pathname === '/api/status') result = await snapshot();
    else if (req.method === 'GET' && url.pathname === '/api/config') { const cfg = await config(); result = { directories: cfg.allowedDirectories, defaultShell: cfg.defaultShell, blockedCommands: cfg.blockedCommands }; }
    else if (req.method === 'GET' && url.pathname === '/api/gpu') {
      const { stdout } = await exec('nvidia-smi.exe', ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 12000, encoding: 'buffer' });
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(stdout); }
      catch { text = new TextDecoder('gbk').decode(stdout); }
      result = { gpus: text.trim().split(/\r?\n/).filter(Boolean).map(line => {
        const values = line.split(',').map(value => value.trim());
        const [utilization, memoryUsed, memoryTotal, temperature] = values.splice(-4);
        return { name: values.join(','), utilization, memoryUsed, memoryTotal, temperature };
      }) };
    } else if (req.method === 'GET' && ['/api/gateway-log','/api/tunnel-log'].includes(url.pathname)) {
      const prefix=url.pathname==='/api/tunnel-log'?'tunnel-':'gateway-';
      const names = (await fs.readdir(runtime)).filter(n => n.startsWith(prefix)&&n.endsWith('.log')).sort();
      result = { text: names.length ? await tail(path.join(runtime, names.at(-1))) : '外部启动，未采集日志' };
    } else if (req.method === 'GET' && url.pathname === '/api/tunnel-config') {
      result = await settings();
    } else if (req.method === 'POST') {
      const body = await bodyOf(req);
      if (url.pathname === '/api/start') result = await exclusive(startGateway);
      else if (url.pathname === '/api/stop') result = await exclusive(stopGateway);
      else if (url.pathname === '/api/restart') result = await exclusive(async () => { await stopGateway(); return startGateway(); });
      else if (url.pathname === '/api/tunnel/start') result = await exclusive(startTunnel);
      else if (url.pathname === '/api/tunnel/stop') result = await exclusive(stopTunnel);
      else if (url.pathname === '/api/tunnel/restart') result = await exclusive(async()=>{await stopTunnel();return startTunnel()});
      else if (url.pathname === '/api/tunnel-config') result = await exclusive(()=>saveTunnel(body));
      else if (url.pathname === '/api/directories') result = await exclusive(() => saveDirectories(body.directories));
      else if (url.pathname === '/api/probe') result = await exclusive(mcpProbe);
      else if (url.pathname === '/api/project-log') result = { text: await projectLog(body.path) };
      else return respond(404, { error: '接口不存在' });
    } else return respond(404, { error: '接口不存在' });
    respond(200, result);
  } catch (e) { respond(400, { error: e.message }); }
});
server.on('error', e => { console.error(e.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`MCP Manager: http://127.0.0.1:${port}`));
