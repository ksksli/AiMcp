import React, {useEffect, useState, useRef, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Button} from '@heroui/react/button';
import {Card} from '@heroui/react/card';
import {Chip} from '@heroui/react/chip';
import {TextField} from '@heroui/react/textfield';
import {Input} from '@heroui/react/input';
import {Label} from '@heroui/react/label';
import {Switch} from '@heroui/react/switch';
import {Tabs} from '@heroui/react/tabs';
import {Modal} from '@heroui/react/modal';
import {Spinner} from '@heroui/react/spinner';
import {LayoutDashboard, Settings2, Activity, Copy, Play, RotateCw, Square, Check, X, Plus, BookOpen, Download, LogOut} from 'lucide-react';
import {Guide} from './guide.jsx';
import {startPolling} from './polling.mjs';
import {gpuMetrics} from './gpu.mjs';

const pages = [['overview','概览',LayoutDashboard],['monitor','运行监控',Activity],['config','配置',Settings2],['guide','使用指南',BookOpen]];
async function api(route, body, signal, timeout = 30000) {
  const response = await fetch('/api/'+route, {
    method: body===undefined?'GET':'POST',
    headers: {'Content-Type':'application/json','X-MCP-Manager':'1'},
    signal: signal ? AbortSignal.any([signal,AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout),
    ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  const data = await response.json(); if(!response.ok) throw Error(data.error||'请求失败'); return data;
}
function useAuto(task, enabled, interval, onError) {
  useEffect(()=>{if(enabled)return startPolling(task,interval,{onError})},[task,enabled,interval,onError]);
}
function Panel({title,children,action}) {
  return <Card className="p-6 sm:p-7"><Card.Header className="flex-row items-center justify-between gap-4"><Card.Title>{title}</Card.Title>{action}</Card.Header><Card.Content className="mt-5">{children}</Card.Content></Card>;
}
function Toggle({label,selected,onChange}) {
  return <Switch size="sm" isSelected={selected} onChange={onChange}><Switch.Control><Switch.Thumb/></Switch.Control><Switch.Content><Label>{label}</Label></Switch.Content></Switch>;
}
function BrandMark() {
  return <svg viewBox="0 0 64 64" fill="none" className="h-8 w-8 shrink-0" aria-hidden="true"><defs><linearGradient id="aimcp-g" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#4F46E5"/><stop offset="55%" stopColor="#2563EB"/><stop offset="100%" stopColor="#0EA5E9"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="16" fill="url(#aimcp-g)"/><path d="M22 32h20" stroke="#fff" strokeWidth="4" strokeLinecap="round"/><path d="M32 20v24" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeOpacity=".55"/><circle cx="20" cy="32" r="5.5" fill="#fff"/><circle cx="44" cy="32" r="5.5" fill="#fff"/><circle cx="32" cy="19" r="3.5" fill="#E0F2FE"/><circle cx="32" cy="45" r="3.5" fill="#E0F2FE"/></svg>;
}
function ErrorText({text}) {return text?<p role="alert" className="text-sm text-danger">{text}</p>:null}

export function App({initialView='overview'}) {
  const [view,setView]=useState(initialView), [state,setState]=useState(null), [statusError,setStatusError]=useState('');
  const [cfg,setCfg]=useState(null), [dirs,setDirs]=useState([]), [configError,setConfigError]=useState('');
  const [tunnelUrl,setTunnelUrl]=useState(''), [ngrokToken,setNgrokToken]=useState(''), [ngrokState,setNgrokState]=useState({installed:null,authed:false});
  const [busy,setBusy]=useState(''), [message,setMessage]=useState(null), [confirm,setConfirm]=useState(null), [exited,setExited]=useState(false);
  const [tools,setTools]=useState(null), [toolError,setToolError]=useState('');
  const [gpus,setGpus]=useState(null), [gpuNotice,setGpuNotice]=useState(''), [gpuError,setGpuError]=useState('');
  const [logPath,setLogPath]=useState(()=>typeof localStorage==='undefined'?'':localStorage.getItem('mcp-log-path')||'');
  const [settledPath,setSettledPath]=useState(logPath), [logMode,setLogMode]=useState('gateway');
  const [logText,setLogText]=useState(''), [logError,setLogError]=useState('');
  const [autoLogs,setAutoLogs]=useState(true), [follow,setFollow]=useState(true);
  const lock=useRef(false), logBox=useRef(null);
  const notify=(text,error=false)=>setMessage({text,error});
  async function run(key,task) {
    if(lock.current)return;lock.current=true;setBusy(key);
    try{await task()}catch(e){notify(e.message,true)}finally{lock.current=false;setBusy('')}
  }
  const refresh=useCallback(async(signal)=>{
    const s=await api('status',undefined,signal);
    if(!signal?.aborted){setState(s);setStatusError('')}
  },[]);
  const statusFailed=useCallback(e=>setStatusError(e.message),[]);
  useAuto(refresh,!exited,5000,statusFailed);

  // Read configuration once so background refreshes never replace unsaved edits.
  useEffect(()=>{
    const controller=new AbortController();
    api('tunnel-config',undefined,controller.signal).then(c=>{if(!controller.signal.aborted){setTunnelUrl(c.tunnelUrl||'');setNgrokState({installed:c.ngrokInstalled??null,authed:!!c.ngrokAuthed})}}).catch(e=>{if(!controller.signal.aborted)setConfigError(e.message)});
    api('config',undefined,controller.signal).then(c=>{if(!controller.signal.aborted){setCfg(c);setDirs(c.directories)}}).catch(e=>{if(!controller.signal.aborted)setConfigError(e.message)});
    return()=>controller.abort();
  },[]);
  const gpuTask=useCallback(async(signal)=>{
    const g=await api('gpu',undefined,signal);
    if(!signal.aborted){setGpus(gpuMetrics(g));setGpuNotice(g?.message||'');setGpuError('')}
  },[]);
  const gpuFailed=useCallback(e=>setGpuError(e.message),[]);
  useAuto(gpuTask,!exited&&view==='monitor',5000,gpuFailed);

  const pid=state?.pid;
  const toolTask=useCallback(async(signal)=>{
    const t=await api('probe',{},signal);
    if(!signal.aborted){setTools(t);setToolError('')}
  },[]);
  const toolsFailed=useCallback(e=>setToolError(e.message),[]);
  // A changed gateway PID invalidates the tool list and triggers a fresh request.
  useEffect(()=>{setTools(null);setToolError('')},[pid]);
  const toolTaskForService=useCallback(signal=>toolTask(signal),[toolTask,pid]);
  useAuto(toolTaskForService,!exited&&view==='config'&&!!pid,60000,toolsFailed);

  useEffect(()=>{
    const timer=setTimeout(()=>{
      setSettledPath(logPath.trim());
      try{localStorage.setItem('mcp-log-path',logPath.trim())}catch{}
    },600);
    return()=>clearTimeout(timer);
  },[logPath]);
  useEffect(()=>{setLogText('');setLogError('')},[settledPath,logMode]);
  const logTask=useCallback(async(signal)=>{
    const r=logMode==='project'?await api('project-log',{path:settledPath},signal):await api(logMode==='tunnel'?'tunnel-log':'gateway-log',undefined,signal);
    if(!signal.aborted){setLogText(r.text||'文件为空');setLogError('')}
  },[logMode,settledPath]);
  const logFailed=useCallback(e=>setLogError(e.message),[]);
  useAuto(logTask,!exited&&view==='monitor'&&autoLogs&&(logMode!=='project'||!!settledPath),5000,logFailed);
  useEffect(()=>{if(follow&&logBox.current)logBox.current.scrollTop=logBox.current.scrollHeight},[logText,follow,view]);
  useEffect(()=>{
    if(!message||message.error)return;
    const timer=setTimeout(()=>setMessage(null),5000);return()=>clearTimeout(timer);
  },[message]);
  async function service(action,target='mcp'){await api(target==='tunnel'?'tunnel/'+action:action,{});notify(action==='start'?'已启动':action==='stop'?'已停止':'已重启');await refresh()}
  async function shutdownManager() {
    const r = await api('shutdown', { stopServices: true });
    setExited(true);
    setStatusError('');
    notify(r.message);
    try { window.close(); } catch {}
  }
  const current=pages.find(p=>p[0]===view)||pages[0], online=!!pid, publicUrl=state?.tunnel?.url;
  return <div className="min-h-screen lg:flex">
    <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-separator bg-surface px-4 py-7 lg:flex">
      <div className="mb-10 flex items-center gap-3 px-3"><BrandMark/><p className="text-base font-semibold tracking-tight">AiMcp</p></div>
      <nav className="space-y-1" aria-label="主导航">{pages.map(([id,title,Icon])=><Button key={id} variant={view===id?'secondary':'ghost'} fullWidth className="justify-start" onPress={()=>setView(id)} aria-current={view===id?'page':undefined}><Icon size={18}/>{title}</Button>)}</nav>
      <div className="mt-auto border-t border-separator pt-4">
        <Button variant="ghost" fullWidth className="justify-start text-danger" isDisabled={!!busy||exited} onPress={()=>setConfirm('shutdown')}><LogOut size={18}/>退出管理台</Button>
      </div>
    </aside>
    <div className="min-w-0 flex-1">
      <nav className="flex gap-2 overflow-x-auto border-b border-separator bg-surface px-5 py-4 lg:hidden" aria-label="移动导航">{pages.map(([id,title])=><Button key={id} size="sm" variant={view===id?'secondary':'ghost'} onPress={()=>setView(id)}>{title}</Button>)}<Button size="sm" variant="ghost" className="ml-auto text-danger" isDisabled={!!busy||exited} onPress={()=>setConfirm('shutdown')}>退出</Button></nav>
      <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-10 sm:py-10">
        <h1 className="text-2xl font-semibold">{current[1]}</h1>
        {message&&<div role="status" className={`flex items-start gap-3 rounded-2xl p-4 text-sm ${message.error?'bg-danger-soft text-danger':'bg-success-soft text-success'}`}><p className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-6">{message.text}</p><Button isIconOnly variant="ghost" size="sm" aria-label="关闭提示" onPress={()=>setMessage(null)}><X size={16}/></Button></div>}
        <ErrorText text={statusError}/>
        {view==='guide'&&<Guide/>}
        {view==='overview'&&<>
          <div className="grid gap-4 sm:grid-cols-2">
            <Panel title="MCP 服务" action={<Chip size="sm" variant="soft" color={state&&!statusError&&online?'success':'default'}>{statusError?'状态未知':state?(online?'运行中':state.mcpDepsReady===false?'缺少依赖':'已停止'):'连接中'}</Chip>}>
              <p className="font-mono text-sm text-muted">{online?`PID ${pid} · 端口 3001`:state?.mcpDepsReady===false?`缺少：${state.missingMcpDeps.join('、')}`:'端口 3001'}</p>
              <div className="mt-5 flex gap-3">{state?.mcpDepsReady===false&&!online?<Button variant="primary" isDisabled={!!busy||!!statusError} onPress={()=>run('mcp-deps',async()=>{const r=await api('mcp-deps-install',{},undefined,180000);notify(r.message);await refresh()})}>{busy==='mcp-deps'?<Spinner size="sm"/>:<Download size={16}/>}{busy==='mcp-deps'?'安装中…':'一键安装依赖'}</Button>:<><Button variant={online?'danger-soft':'primary'} isDisabled={!!busy||!state||!!statusError} onPress={()=>online?setConfirm('stop'):run('start',()=>service('start'))}>{busy==='start'||busy==='stop'?<Spinner size="sm"/>:online?<Square size={16}/>:<Play size={16}/>} {online?'停止':'启动'}</Button><Button variant="secondary" isDisabled={!!busy||!online||!!statusError} onPress={()=>setConfirm('restart')}>{busy==='restart'?<Spinner size="sm"/>:<RotateCw size={16}/>}重启</Button></>}</div>
            </Panel>
            <Panel title="隧道" action={<Chip size="sm" variant="soft" color={publicUrl&&!statusError?'success':'default'}>{statusError?'状态未知':state?(publicUrl?'已连接':state.tunnelPid?'连接中':'已停止'):'连接中'}</Chip>}>
              <p className="break-all font-mono text-sm text-muted">{state?.tunnel?.upstream||'本机端口 3001'}</p>
              <div className="mt-5 flex gap-3"><Button variant={state?.tunnelPid?'danger-soft':'primary'} isDisabled={!!busy||!state||!!statusError} aria-label={state?.tunnelPid?'停止隧道':'启动隧道'} onPress={()=>state?.tunnelPid?setConfirm('tunnel-stop'):run('tunnel-start',()=>service('start','tunnel'))}>{busy==='tunnel-start'||busy==='tunnel-stop'?<Spinner size="sm"/>:state?.tunnelPid?<Square size={16}/>:<Play size={16}/>} {state?.tunnelPid?'停止':'启动'}</Button><Button variant="secondary" aria-label="重启隧道" isDisabled={!!busy||!state?.tunnelPid||!!statusError} onPress={()=>setConfirm('tunnel-restart')}>{busy==='tunnel-restart'?<Spinner size="sm"/>:<RotateCw size={16}/>}重启</Button></div>
            </Panel>
          </div>
          <Panel title="连接地址"><TextField isReadOnly value={publicUrl||''}><Label>公网 MCP 地址</Label><div className="flex gap-2"><Input className="min-w-0 flex-1 font-mono text-sm" variant="secondary" placeholder="暂无连接地址"/><Button isIconOnly variant="secondary" aria-label="复制连接地址" isDisabled={!publicUrl} onPress={()=>run('copy',async()=>{await navigator.clipboard.writeText(publicUrl);notify('已复制')})}><Copy size={17}/></Button></div></TextField></Panel>
        </>}
        {view==='monitor'&&<>
          <Panel title="显卡"><ErrorText text={gpuError}/>{gpus?(gpus.length?<div className="space-y-4">{gpus.map((g,i)=><div key={i} className="space-y-4"><p className="font-medium">{g.name}</p><div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{[['利用率',`${g.utilization} %`],['显存',`${g.memoryUsed} / ${g.memoryTotal} MiB`],['温度',`${g.temperature} °C`]].map(([label,value])=><div key={label}><p className="text-xs text-muted">{label}</p><p className="mt-2 text-sm font-medium">{value}</p></div>)}</div></div>)}</div>:<p className="text-sm text-muted">{gpuNotice||'当前设备未检测到可用 NVIDIA 显卡'}</p>):!gpuError&&<Spinner size="sm"/>}</Panel>
          <Panel title="Python 进程"><div className="space-y-3">{state?.python.map(p=><div key={p.ProcessId} className="rounded-xl bg-default p-4"><p className="text-sm font-medium">{p.Name}<span className="ml-3 font-normal text-muted">PID {p.ProcessId}</span></p><p className="mt-1 break-all font-mono text-xs leading-6 text-muted">{p.ExecutablePath||'路径不可见'}</p></div>)}{state&&!state.python.length&&<p className="text-sm text-muted">无运行进程</p>}</div></Panel>
          <Panel title="日志" action={<div className="flex flex-wrap gap-4"><Toggle label="自动更新" selected={autoLogs} onChange={setAutoLogs}/><Toggle label="跟随滚动" selected={follow} onChange={setFollow}/></div>}>
            <Tabs selectedKey={logMode} onSelectionChange={setLogMode}><Tabs.List aria-label="日志来源"><Tabs.Tab id="gateway">MCP 日志<Tabs.Indicator/></Tabs.Tab><Tabs.Tab id="tunnel">隧道日志<Tabs.Indicator/></Tabs.Tab><Tabs.Tab id="project">项目日志<Tabs.Indicator/></Tabs.Tab></Tabs.List></Tabs>
            {logMode==='project'&&<TextField className="mt-4" value={logPath} onChange={setLogPath}><Label>日志路径</Label><Input variant="secondary" placeholder="D:\软件\labgpu\logs\train.log"/></TextField>}
            <div className="mt-4"><ErrorText text={logError}/></div>
            <pre ref={logBox} aria-label="日志内容" className="mt-4 h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-default p-5 font-mono text-xs leading-7">{logText||(!autoLogs?'已暂停':logMode==='project'&&!settledPath?'请输入日志路径':logError?'':'加载中…')}</pre>
          </Panel>
        </>}
        {view==='config'&&<>
          <Panel title="隧道配置" action={ngrokState.installed===false?<Button size="sm" variant="primary" isDisabled={!!busy} onPress={()=>run('ngrok-install',async()=>{const r=await api('ngrok-install',{},undefined,240000);setNgrokState({installed:!!r.ngrokInstalled,authed:!!r.ngrokAuthed});notify(r.message)})}>{busy==='ngrok-install'?<Spinner size="sm"/>:<Download size={14}/>}{busy==='ngrok-install'?'安装中…':'安装 ngrok'}</Button>:<Chip size="sm" variant="soft" color={ngrokState.authed?'success':'default'}>{ngrokState.authed?'已认证':'未认证'}</Chip>}>
            <div className="space-y-5">
              <div>
                <TextField value={ngrokToken} onChange={setNgrokToken}><Label>ngrok 认证令牌（Authtoken）</Label><Input type="password" variant="secondary" placeholder={ngrokState.authed?'已认证，如需更换可重新粘贴新令牌':'粘贴从 ngrok 官网控制台复制的 Authtoken'}/></TextField>
                <p className="mt-2 text-xs text-muted">只需在页面保存一次，无需打开终端执行命令；令牌仅保存在本机 ngrok 配置中。</p>
                <Button className="mt-4" variant="secondary" isDisabled={!!busy||!ngrokToken.trim()||ngrokState.installed===false} onPress={()=>run('ngrok-auth',async()=>{const r=await api('ngrok-auth',{token:ngrokToken});setNgrokToken('');setNgrokState({installed:true,authed:true});notify(r.message)})}>{busy==='ngrok-auth'?<Spinner size="sm"/>:<Check size={16}/>}保存认证令牌</Button>
              </div>
              <div className="border-t border-separator pt-5">
                <TextField value={tunnelUrl} onChange={setTunnelUrl}><Label>公网域名</Label><Input variant="secondary" placeholder="https://example.ngrok-free.dev"/></TextField>
                <p className="mt-3 text-sm text-muted">转发端口：3001 · 路径：/mcp</p>
                <Button className="mt-4" variant="primary" isDisabled={!!busy||!tunnelUrl} onPress={()=>run('tunnel-save',async()=>{const r=await api('tunnel-config',{tunnelUrl});notify(r.message)})}>{busy==='tunnel-save'?<Spinner size="sm"/>:<Check size={16}/>}保存隧道配置</Button>
              </div>
            </div>
          </Panel>
          <Panel title="授权目录"><ErrorText text={configError}/><p className="mb-3 text-xs text-muted">填写本机已存在的绝对目录路径，例如 <code>D:\Projects\my-app</code>（包含子目录）</p><div className="space-y-3">{dirs.map((dir,i)=><div key={i} className="flex gap-2"><Input aria-label={`授权目录 ${i+1}`} variant="secondary" placeholder="例如：D:\Projects\my-app" className="min-w-0 flex-1 font-mono text-sm" value={dir} onChange={event=>setDirs(previous=>previous.map((value,j)=>j===i?event.target.value:value))}/><Button isIconOnly variant="ghost" aria-label={`移除目录 ${i+1}`} onPress={()=>setDirs(previous=>previous.filter((_,j)=>j!==i))}><X size={17}/></Button></div>)}</div><div className="mt-5 flex gap-3"><Button variant="secondary" isDisabled={!cfg} onPress={()=>setDirs(previous=>[...previous,''])}><Plus size={16}/>添加目录</Button><Button variant="primary" isDisabled={!!busy||!cfg} onPress={()=>run('save',async()=>{const r=await api('directories',{directories:dirs.map(d=>d.trim()).filter(Boolean)});setDirs(r.directories);setCfg(previous=>({...previous,directories:r.directories}));notify('已保存，重启 MCP 后生效')})}>{busy==='save'?<Spinner size="sm"/>:<Check size={16}/>}保存</Button></div></Panel>
          <Card className="p-6"><details><summary className="cursor-pointer font-medium">终端设置</summary><div className="mt-5 space-y-4 text-sm"><p>默认 Shell：<code>{cfg?.defaultShell||'—'}</code></p><p className="text-muted">命令限制</p><p className="break-words font-mono text-xs leading-7">{cfg?.blockedCommands?.join(', ')}</p></div></details></Card>
          <Panel title="MCP 工具" action={tools&&<Chip size="sm" variant="soft">{tools.tools.length}</Chip>}><ErrorText text={toolError}/>{!online?<p className="text-sm text-muted">服务未运行</p>:tools?<div className="divide-y divide-separator">{tools.tools.map(t=><div key={t.name} className="grid gap-1 py-3 sm:grid-cols-2 sm:gap-4"><code className="break-all text-sm">{t.name}</code><p className="text-sm text-muted">{t.title!==t.name?t.title:'—'}</p></div>)}</div>:!toolError&&<Spinner size="sm"/>}</Panel>
        </>}
      </main>
    </div>
    <Modal isOpen={!!confirm} onOpenChange={open=>{if(!open)setConfirm(null)}}><Modal.Backdrop><Modal.Container size="sm"><Modal.Dialog><Modal.CloseTrigger/><Modal.Header><Modal.Heading>{confirm==='shutdown'?'退出管理台？':(confirm?.includes('restart')?'重启':'停止')+(confirm?.startsWith('tunnel-')?'隧道':' MCP')+'？'}</Modal.Heading></Modal.Header><Modal.Body><p className="text-sm leading-7 text-muted">{confirm==='shutdown'?'将同时停止隧道和 MCP 服务，并关闭后台管理台进程。之后可双击桌面图标重新启动。':confirm?.startsWith('tunnel-')?'公网连接将暂时中断。':'当前连接将断开，过程输出会话可能丢失。'}</p></Modal.Body><Modal.Footer><Button variant="secondary" onPress={()=>setConfirm(null)}>取消</Button><Button variant="primary" onPress={()=>{const action=confirm;setConfirm(null);if(action==='shutdown')run('shutdown',shutdownManager);else run(action,()=>service(action.replace('tunnel-',''),action.startsWith('tunnel-')?'tunnel':'mcp'))}}>确认</Button></Modal.Footer></Modal.Dialog></Modal.Container></Modal.Backdrop></Modal>
  </div>;
}
if(typeof document!=='undefined')createRoot(document.getElementById('root')).render(<App/>);
