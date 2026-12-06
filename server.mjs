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
const ps = async (script, timeout = 25000) => {
  const encoded = Buffer.from("try{[Console]::OutputEncoding=[Text.Encoding]::UTF8}catch{}; $ErrorActionPreference='Stop'; " + script, 'utf16le').toString('base64');
  try {
    const { stdout } = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true, timeout, maxBuffer: 2 * 1024 * 1024 });
    return stdout.trim();
  } catch (error) {
    if (error.killed || error.signal) throw new Error('系统状态查询超时，请稍后重试');
    const detail = String(error.stderr || error.message || '').replace(/^#< CLIXML[\s\S]*$/m, '').trim();
    throw new Error(detail || '系统命令执行失败');
  }
};
const cmdLineCache = new Map();
async function listeningPid(targetPort) {
  const { stdout } = await exec('netstat.exe', ['-ano', '-p', 'TCP'], { windowsHide: true, timeout: 10000 });
  const re = new RegExp(`^\\s*TCP\\s+\\S+:${Number(targetPort)}\\s+\\S+\\s+LISTENING\\s+(\\d+)\\s*$`, 'i');
  for (const line of stdout.split(/\r?\n/)) {
    const match = line.match(re);
    if (match) return Number(match[1]);
  }
  return 0;
}
async function processCommandLine(pid, fresh = false) {
  if (!pid) return '';
  if (!fresh && cmdLineCache.has(pid)) return cmdLineCache.get(pid);
  const raw = await ps(`$p=Get-CimInstance Win32_Process -Filter 'ProcessId=${Number(pid)}' -ErrorAction SilentlyContinue; if($p){$p.CommandLine}`);
  cmdLineCache.set(pid, raw || '');
  if (cmdLineCache.size > 32) cmdLineCache.delete(cmdLineCache.keys().next().value);
  return raw || '';
}
async function listPythonAndNgrok() {
  const raw = await ps(`$py=@(Get-Process -ErrorAction SilentlyContinue | Where-Object {$_.ProcessName -match '^python(w|[0-9.]*)?$'} | ForEach-Object {$ep=$null; try{$ep=$_.Path}catch{}; @{ProcessId=$_.Id;Name=$_.ProcessName+'.exe';ExecutablePath=$ep}}); $ng=@(Get-Process -Name ngrok -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id); @{python=$py;ngrokPids=$ng} | ConvertTo-Json -Depth 4 -Compress`);
  return JSON.parse(raw);
}
async function findNgrok() {
  try {
    const { stdout } = await exec('where.exe', ['ngrok.exe'], { windowsHide: true, timeout: 5000 });
    const first = stdout.trim().split(/\r?\n/)[0]?.trim();
    if (first) return first;
  } catch {}
  const localApp = process.env.LOCALAPPDATA || '';
  const directCandidates = [
    localApp ? path.join(localApp, 'Microsoft', 'WinGet', 'Links', 'ngrok.exe') : '',
    localApp ? path.join(localApp, 'ngrok', 'ngrok.exe') : '',
    process.env.ProgramFiles ? path.join(process.env.ProgramFiles, 'ngrok', 'ngrok.exe') : ''
  ].filter(Boolean);
  for (const candidate of directCandidates) {
    try { await fs.access(candidate); return candidate; } catch {}
  }
  if (localApp) {
    try {
      const pkgDir = path.join(localApp, 'Microsoft', 'WinGet', 'Packages');
      for (const name of await fs.readdir(pkgDir)) {
        if (!name.startsWith('Ngrok.Ngrok')) continue;
        const candidate = path.join(pkgDir, name, 'ngrok.exe');
        try { await fs.access(candidate); return candidate; } catch {}
      }
    } catch {}
  }
  return null;
}
async function findWinget() {
  try {
    const { stdout } = await exec('where.exe', ['winget.exe'], { windowsHide: true, timeout: 5000 });
    const first = stdout.trim().split(/\r?\n/)[0]?.trim();
    if (first) return first;
  } catch {}
  const localApp = process.env.LOCALAPPDATA || '';
  const candidate = localApp ? path.join(localApp, 'Microsoft', 'WindowsApps', 'winget.exe') : '';
  if (candidate) {
    try { await fs.access(candidate); return candidate; } catch {}
  }
  return null;
}
async function ensureWinget() {
  let winget = await findWinget();
  if (winget) return winget;
  try {
    await ps(`Add-AppxPackage -RegisterByFamilyName -MainPackage Microsoft.DesktopAppInstaller_8wekyb3d8bbwe -ErrorAction Stop`, 30000);
    winget = await findWinget();
    if (winget) return winget;
  } catch {}
  const bundlePath = path.join(runtime, `winget-${Date.now()}.msixbundle`);
  try {
    const res = await fetch('https://aka.ms/getwinget', { signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await fs.writeFile(bundlePath, Buffer.from(await res.arrayBuffer()));
    await ps(`Add-AppxPackage -Path '${bundlePath.replace(/'/g, "''")}' -ErrorAction Stop`, 60000);
    winget = await findWinget();
    if (winget) return winget;
  } catch {} finally {
    await fs.unlink(bundlePath).catch(() => {});
  }
  return null;
}
async function installNgrok() {
  if (await findNgrok()) return { message: '已检测到 ngrok', ...(await ngrokStatus()) };
  const winget = await ensureWinget();
  if (winget) {
    try {
      await exec(winget, ['install', '-e', '--id', 'Ngrok.Ngrok', '--accept-source-agreements', '--accept-package-agreements', '--disable-interactivity'], { windowsHide: true, timeout: 180000, maxBuffer: 4 * 1024 * 1024 });
      const status = await ngrokStatus();
      if (status.ngrokInstalled) return { message: '已通过 winget 安装 ngrok，请粘贴认证令牌并保存', ...status };
    } catch {}
  }
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64';
  const url = `https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-windows-${arch}.zip`;
  const targetDir = path.join(process.env.LOCALAPPDATA || home, 'ngrok');
  await fs.mkdir(targetDir, { recursive: true });
  const zipPath = path.join(runtime, `ngrok-download-${Date.now()}.zip`);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw new Error(`下载失败 (HTTP ${response.status})`);
    await fs.writeFile(zipPath, Buffer.from(await response.arrayBuffer()));
    await ps(`Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${targetDir.replace(/'/g, "''")}' -Force`, 60000);
  } catch (error) {
    throw new Error(`自动安装 ngrok 失败：${error.message}（也可前往 https://ngrok.com/download 手动下载）`);
  } finally {
    await fs.unlink(zipPath).catch(() => {});
  }
  const exe = await findNgrok();
  if (!exe) throw new Error(`安装结束但未检测到 ngrok.exe，请前往 https://ngrok.com/download 手动安装`);
  await exec(exe, ['update'], { windowsHide: true, timeout: 120000 }).catch(() => {});
  const status = await ngrokStatus();
  return { message: winget ? '已自动下载并安装最新 ngrok，请粘贴认证令牌并保存' : '当前系统无法启用 winget，已自动通过官方压缩包安装最新 ngrok，请粘贴认证令牌并保存', ...status };
}
async function ngrokStatus() {
  const exe = await findNgrok();
  if (!exe) return { ngrokInstalled: false, ngrokAuthed: false };
  const candidates = [
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'ngrok', 'ngrok.yml') : '',
    home ? path.join(home, '.config', 'ngrok', 'ngrok.yml') : '',
    home ? path.join(home, '.ngrok2', 'ngrok.yml') : ''
  ].filter(Boolean);
  for (const file of candidates) {
    try {
      const text = await fs.readFile(file, 'utf8');
      if (/^\s*authtoken\s*:\s*\S+/m.test(text)) return { ngrokInstalled: true, ngrokAuthed: true };
    } catch {}
  }
  return { ngrokInstalled: true, ngrokAuthed: false };
}
async function saveNgrokAuth(body) {
  const token = String(body?.token || '').trim();
  if (!token || /\s/.test(token)) throw new Error('请输入有效的 ngrok 认证令牌（不包含空格或换行）');
  const executable = await findNgrok();
  if (!executable) throw new Error('未检测到 ngrok，请先运行 setup.bat 或手动安装 ngrok');
  await exec(executable, ['config', 'add-authtoken', token], { windowsHide: true, timeout: 15000 });
  return { message: 'ngrok 认证令牌已保存，现在可以启动隧道', ngrokInstalled: true, ngrokAuthed: true };
}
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
  const [pid, procInfo, deps] = await Promise.all([listeningPid(3001), listPythonAndNgrok(), mcpDepsStatus()]);
  const isGateway = pid ? /supergateway/i.test(await processCommandLine(pid)) : false;
  let tunnel = null;
  try {
    const result = await fetch('http://127.0.0.1:4040/api/tunnels', { signal: AbortSignal.timeout(2500) }).then(r => r.json());
    tunnel = result.tunnels?.find(t => /(?:localhost|127\.0\.0\.1):3001\/?$/.test(t.config?.addr || '')) || null;
  } catch {}
  const matchedNgrok = [];
  for (const npid of procInfo.ngrokPids || []) {
    if (/\bhttp\s+3001\b/i.test(await processCommandLine(npid))) matchedNgrok.push(Number(npid));
  }
  if (matchedNgrok.length > 1) throw new Error('检测到多个转发端口 3001 的 ngrok 进程');
  const tunnelPid = matchedNgrok.length === 1 ? matchedNgrok[0] : 0;
  return { pid, isGateway, python: procInfo.python || [], endpoint, tunnelPid, tunnel: tunnel ? { url: tunnel.public_url.replace(/\/$/, '') + '/mcp', upstream: tunnel.config.addr } : null, configFile, ...deps };
}
async function tunnelProcess() {
  const { ngrokPids } = await listPythonAndNgrok();
  const matched = [];
  for (const npid of ngrokPids || []) {
    if (/\bhttp\s+3001\b/i.test(await processCommandLine(npid, true))) matched.push(Number(npid));
  }
  if (matched.length > 1) throw new Error('检测到多个转发端口 3001 的 ngrok 进程');
  return matched.length === 1 ? matched[0] : 0;
}
async function startTunnel() {
  if (await tunnelProcess()) throw Error('隧道已运行');
  if (await listeningPid(4040)) throw Error('端口 4040 已占用');
  const cfg = await settings();
  if(!cfg.tunnelUrl)throw Error('请先在配置页设置你自己的 ngrok 域名');
  const executable = await findNgrok();
  if(!executable)throw Error('未检测到 ngrok，请先运行 setup.bat 或手动安装 ngrok');
  const ng = await ngrokStatus();
  if(!ng.ngrokAuthed)throw Error('请先在配置页保存 ngrok 认证令牌');
  const domain = new URL(cfg.tunnelUrl).hostname;
  const logPath = path.join(runtime, `tunnel-${stamp()}.log`);
  const fd = openSync(logPath, 'a');
  let child;
  let exited = false;
  try {
    child = spawn(executable, ['http', '3001', '--domain', domain, '--log', 'stdout', '--log-format', 'json'], { cwd: home, windowsHide: true, detached: true, stdio: ['ignore',fd,fd] });
    child.once('exit', () => { exited = true; });
    await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)});
    child.unref();
  } finally { closeSync(fd); }
  for(let i=0;i<30;i++) {
    await new Promise(r=>setTimeout(r,500));
    try {
      const data = await fetch('http://127.0.0.1:4040/api/tunnels',{signal:AbortSignal.timeout(1000)}).then(r=>r.json());
      if(data.tunnels?.some(t=>t.public_url===cfg.tunnelUrl||t.public_url?.includes(domain)))return {message:'隧道已启动'};
    } catch {}
    if (exited) break;
  }
  const detail = await tail(logPath).then(t => t.split(/\r?\n/).filter(Boolean).slice(-2).join(' ')).catch(() => '');
  throw Error(detail ? `隧道启动失败：${detail}` : '隧道尚未连接，请查看隧道日志');
}
async function stopTunnel() {
  const pid=await tunnelProcess();
  if(!pid)return {message:'隧道已停止'};
  await ps(`$p=Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}'; if($p.Name -ne 'ngrok.exe' -or $p.CommandLine -notmatch '\\bhttp\\s+3001\\b'){throw 'Tunnel changed'}; Stop-Process -Id ${pid} -ErrorAction Stop`);
  cmdLineCache.delete(pid);
  for(let i=0;i<15;i++){await new Promise(r=>setTimeout(r,200));if(!(await tunnelProcess()))return {message:'隧道已停止'}}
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
const locks = new Set();
async function exclusive(scope, fn) {
  if (locks.has(scope)) throw new Error('同类型操作尚未完成，请稍后重试');
  locks.add(scope);
  try { return await fn(); } finally { locks.delete(scope); }
}
let cachedGlobalRoot;
async function globalNpmRoot() {
  if (cachedGlobalRoot !== undefined) return cachedGlobalRoot;
  try {
    const { stdout } = await exec('cmd.exe', ['/d', '/c', 'npm', 'root', '-g'], { windowsHide: true, timeout: 8000 });
    const dir = stdout.trim();
    if (dir) { cachedGlobalRoot = dir; return dir; }
  } catch {}
  cachedGlobalRoot = process.env.APPDATA ? path.join(process.env.APPDATA, 'npm', 'node_modules') : '';
  return cachedGlobalRoot;
}
async function resolvePackageEntry(pkgParts) {
  const candidates = [path.join(base, 'node_modules', ...pkgParts)];
  const globalRoot = await globalNpmRoot();
  if (globalRoot) candidates.push(path.join(globalRoot, ...pkgParts));
  const appDataFallback = process.env.APPDATA ? path.join(process.env.APPDATA, 'npm', 'node_modules', ...pkgParts) : '';
  if (appDataFallback && !candidates.includes(appDataFallback)) candidates.push(appDataFallback);
  for (const candidate of candidates) {
    try { await fs.access(candidate); return candidate; } catch {}
  }
  throw new Error(`未找到依赖文件：${pkgParts.join('/')}`);
}
async function mcpDepsStatus() {
  const missingMcpDeps = [];
  try { await resolvePackageEntry(['supergateway', 'dist', 'index.js']); } catch { missingMcpDeps.push('supergateway'); }
  try { await resolvePackageEntry(['@wonderwhy-er', 'desktop-commander', 'dist', 'index.js']); } catch { missingMcpDeps.push('@wonderwhy-er/desktop-commander'); }
  return { mcpDepsReady: missingMcpDeps.length === 0, missingMcpDeps };
}
async function installMcpDeps() {
  const before = await mcpDepsStatus();
  if (before.mcpDepsReady) return { message: 'MCP 运行依赖已就绪', ...before };
  const installEnv = { ...process.env, PUPPETEER_SKIP_DOWNLOAD: 'true' };
  try {
    await exec('cmd.exe', ['/d', '/c', 'npm', 'install', '-g', ...before.missingMcpDeps, '--registry=https://registry.npmmirror.com'], { windowsHide: true, timeout: 180000, maxBuffer: 4 * 1024 * 1024, env: installEnv });
  } catch {
    try {
      await exec('cmd.exe', ['/d', '/c', 'npm', 'install', '-g', ...before.missingMcpDeps], { windowsHide: true, timeout: 180000, maxBuffer: 4 * 1024 * 1024, env: installEnv });
    } catch (error) {
      const detail = String(error.stderr || error.stdout || error.message || '').trim().split(/\r?\n/).slice(-3).join(' ');
      throw new Error(`安装 MCP 依赖失败：${detail || '请检查网络连接后重试'}`);
    }
  }
  cachedGlobalRoot = undefined;
  const after = await mcpDepsStatus();
  if (!after.mcpDepsReady) throw new Error(`安装完成但仍未检测到：${after.missingMcpDeps.join('、')}`);
  return { message: 'MCP 依赖（supergateway / Desktop Commander）安装完成，现在可以启动 MCP 服务', ...after };
}
async function queryGpus() {
  try {
    const { stdout } = await exec('nvidia-smi.exe', ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 12000, encoding: 'buffer' });
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(stdout); }
    catch { text = new TextDecoder('gbk').decode(stdout); }
    const gpus = text.trim().split(/\r?\n/).filter(Boolean).flatMap(line => {
      const values = line.split(',').map(value => value.trim());
      if (values.length < 5) return [];
      const [utilization, memoryUsed, memoryTotal, temperature] = values.splice(-4);
      const name = values.join(',');
      if (!name) return [];
      return [{ name, utilization, memoryUsed, memoryTotal, temperature }];
    });
    return gpus.length
      ? { gpus, available: true }
      : { gpus: [], available: false, message: '当前设备未检测到可用 NVIDIA 显卡' };
  } catch {
    return { gpus: [], available: false, message: '当前设备未检测到可用 NVIDIA 显卡' };
  }
}
async function startGateway() {
  const state = await snapshot();
  if (state.pid) throw new Error(`端口 3001 已被 PID ${state.pid} 使用`);
  const entry = await resolvePackageEntry(['supergateway', 'dist', 'index.js']);
  const cfg = await config();
  if (!Array.isArray(cfg.allowedDirectories) || cfg.allowedDirectories.length === 0) throw new Error('授权目录不能为空');
  const launchConfig = path.join(runtime, 'gateway-launch.json');
  const commanderEntry = await resolvePackageEntry(['@wonderwhy-er', 'desktop-commander', 'dist', 'index.js']);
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
  const pid = await listeningPid(3001);
  if (!pid) return { message: 'MCP 服务已经停止' };
  const cmdLine = await processCommandLine(pid, true);
  if (!/supergateway/i.test(cmdLine)) throw new Error('端口拥有者不是 Supergateway，拒绝停止');
  // Kill this gateway PID only. Never use a process-tree kill: it may include training jobs.
  await ps(`$proc=Get-CimInstance Win32_Process -Filter 'ProcessId=${Number(pid)}'; if(!$proc -or $proc.CommandLine -notmatch 'supergateway'){throw 'Service changed; retry'}; Stop-Process -Id ${Number(pid)} -ErrorAction Stop`);
  cmdLineCache.delete(pid);
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 200));
    if (!(await listeningPid(3001))) return { message: 'MCP 网关已停止；ngrok 保持运行' };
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
    let start = 0;
    if (stat.size > length) {
      while (start < length && (buffer[start] & 0xc0) === 0x80) start++;
    }
    return buffer.subarray(start).toString('utf8').split(/\r?\n/).slice(-250).join('\n');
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
  const temp = `${configFile}.${process.pid}.${Date.now()}.manager-tmp`;
  try {
    await fs.writeFile(temp, JSON.stringify(cfg, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
    await fs.rename(temp, configFile);
  } catch (error) {
    await fs.unlink(temp).catch(() => {});
    throw error;
  }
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
  const assets = { '/assets/app.css': ['app.css', 'text/css; charset=utf-8'], '/assets/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/assets/roboto.woff2': ['roboto.woff2', 'font/woff2'], '/assets/favicon.svg': ['favicon.svg', 'image/svg+xml'] };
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
      result = await queryGpus();
    } else if (req.method === 'GET' && ['/api/gateway-log','/api/tunnel-log'].includes(url.pathname)) {
      const prefix=url.pathname==='/api/tunnel-log'?'tunnel-':'gateway-';
      const names = (await fs.readdir(runtime)).filter(n => n.startsWith(prefix)&&n.endsWith('.log')).sort();
      result = { text: names.length ? await tail(path.join(runtime, names.at(-1))) : '外部启动，未采集日志' };
    } else if (req.method === 'GET' && url.pathname === '/api/tunnel-config') {
      result = { ...(await settings()), ...(await ngrokStatus()) };
    } else if (req.method === 'POST') {
      const body = await bodyOf(req);
      if (url.pathname === '/api/start') result = await exclusive('gateway', startGateway);
      else if (url.pathname === '/api/stop') result = await exclusive('gateway', stopGateway);
      else if (url.pathname === '/api/restart') result = await exclusive('gateway', async () => { await stopGateway(); return startGateway(); });
      else if (url.pathname === '/api/tunnel/start') result = await exclusive('tunnel', startTunnel);
      else if (url.pathname === '/api/tunnel/stop') result = await exclusive('tunnel', stopTunnel);
      else if (url.pathname === '/api/tunnel/restart') result = await exclusive('tunnel', async()=>{await stopTunnel();return startTunnel()});
      else if (url.pathname === '/api/tunnel-config') result = await exclusive('config', ()=>saveTunnel(body));
      else if (url.pathname === '/api/ngrok-auth') result = await exclusive('config', ()=>saveNgrokAuth(body));
      else if (url.pathname === '/api/ngrok-install') result = await exclusive('config', installNgrok);
      else if (url.pathname === '/api/mcp-deps-install') result = await exclusive('gateway', installMcpDeps);
      else if (url.pathname === '/api/shutdown') {
        if (body.stopServices !== false) {
          await stopTunnel().catch(() => {});
          await stopGateway().catch(() => {});
        }
        respond(200, { message: '管理台已退出，可以安全关闭此页面' });
        setTimeout(() => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 500).unref(); }, 150);
        return;
      }
      else if (url.pathname === '/api/directories') result = await exclusive('config', () => saveDirectories(body.directories));
      else if (url.pathname === '/api/probe') result = await exclusive('probe', mcpProbe);
      else if (url.pathname === '/api/project-log') result = { text: await projectLog(body.path) };
      else return respond(404, { error: '接口不存在' });
    } else return respond(404, { error: '接口不存在' });
    respond(200, result);
  } catch (e) { respond(400, { error: e.message }); }
});
server.on('error', e => { console.error(e.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`MCP Manager: http://127.0.0.1:${port}`));
