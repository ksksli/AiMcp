import React, {useEffect, useState, useRef, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Button} from '@heroui/react/button';
import {Card} from '@heroui/react/card';
import {TextField} from '@heroui/react/textfield';
import {Input} from '@heroui/react/input';
import {Label} from '@heroui/react/label';
import {Switch} from '@heroui/react/switch';
import {Tabs} from '@heroui/react/tabs';
import {Modal} from '@heroui/react/modal';
import {Spinner} from '@heroui/react/spinner';
import {LayoutDashboard, Settings2, Activity, Copy, Play, RotateCw, Square, Check, X, Plus, BookOpen, Download, LogOut, Server, Globe, Cpu, Terminal, Folder, Network} from 'lucide-react';
import {Guide} from './guide.jsx';
import {startPolling} from './polling.mjs';
import {gpuMetrics} from './gpu.mjs';
import {ToolPanel} from './tool-draft.jsx';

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
// Keep presentation and markup together so a running local manager only needs one asset update.
const consoleStyle = `
.aimcp {
  --ink: #16233a; --quiet: #627189; --line: #e1e7ef; --tint: #eff4ff;
  --accent: #345fe5; --accent-foreground: white; --muted: var(--quiet);
  --separator: var(--line); --surface: white; --default: #eff3f8;
  color: var(--ink); background: #f6f8fb;
  font-family: "Segoe UI", "Microsoft YaHei UI", "PingFang SC", sans-serif;
  font-size: 14px; font-variant-numeric: tabular-nums;
}
.aimcp :is(pre, code, .font-mono) {font-family: Consolas, "Cascadia Mono", monospace}
.aimcp button {border-radius: 9px; font-size: 13px; font-weight: 500}
.aimcp .button--primary {background: var(--accent); color: white}
.aimcp .button--primary:not(:disabled):hover {background: #214ed7}
.aimcp .button--secondary {box-shadow: inset 0 0 0 1px #dbe2ee; background: white; color: #35435c}
.aimcp .button--secondary:not(:disabled):hover {background: #f3f6fd; color: #244aca}
.aimcp .button--danger-soft {background: white; color: #b8404b; box-shadow: inset 0 0 0 1px #ecdde1}
.aimcp .button--danger-soft:not(:disabled):hover {background: #fff0f2}
.aimcp aside {width: 196px; padding: 26px 15px 18px; border-color: var(--line)}
.aimcp .brand {margin: 0 0 30px; padding: 0 11px; display: flex; align-items: center; gap: 9px; font-size: 20px; letter-spacing: -.6px; font-weight: 650}
.aimcp .brand svg {width: 35px; height: 35px}
.aimcp aside button {gap: 12px; padding-inline: 14px; height: 41px; font-size: 14px; color: #52617a}
.aimcp aside button[aria-current] {color: #234fcf; background: #ebf1ff; box-shadow: none; font-weight: 600}
.aimcp aside button[aria-current]:hover {background: #e5edff}
.aimcp aside button svg {width: 17px; height: 17px}
.aimcp aside .exit:hover {color: #b8404b; background: #fff2f3}
.aimcp main {width: min(100%, 1116px); padding: 32px 42px 40px; margin: auto; display: grid; grid-template-columns: minmax(0,1fr); gap: 18px}
.aimcp h1 {font-size: 25px; line-height: 36px; font-weight: 650; letter-spacing: -.6px}
.aimcp .page-head {display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 4px}
.aimcp .hint {font-size: 12.5px; color: var(--quiet); line-height: 20px}
.aimcp .card {background: white; border: 1px solid var(--line); border-radius: 15px; padding: 19px 23px; box-shadow: 0 2px 4px #1c396004; gap: 0; min-width: 0}
.aimcp .card__title, .aimcp h2 {font-size: 16px; line-height: 24px; font-weight: 600; letter-spacing: -.15px}
.aimcp .panel-head, .aimcp .panel-label, .aimcp .ops, .aimcp .inline {display: flex; align-items: center; gap: 9px}
.aimcp .panel-head {flex-direction: row; justify-content: space-between; min-height: 26px; flex-wrap: wrap}
.aimcp .panel-label svg, .aimcp .inline > svg {color: var(--quiet)}
.aimcp .panel-body {margin-top: 15px; min-width: 0}
.aimcp .input {border: 1px solid #dce3ee; background: #fbfcfe; border-radius: 8px; box-shadow: none; font-size: 13px}
.aimcp .input:focus {border-color: var(--accent); box-shadow: 0 0 0 3px #dfe8ff}
.aimcp .status {display: inline-flex; gap: 7px; align-items: center; color: var(--quiet); font-size: 13px; font-weight: 500; white-space: nowrap}
.aimcp .status::before {content: ""; width: 7px; height: 7px; background: #a5afc0; border-radius: 50%}
.aimcp .status[data-ready=true] {color: #117556}
.aimcp .status[data-ready=true]::before {background: #14a375; box-shadow: 0 0 0 3px #e3f6ef}
.aimcp .endpoint {padding: 24px 26px; display: flex; flex-direction: row; align-items: center; gap: 18px; background: linear-gradient(108deg, #eef4ff, #fdfdff); border-color: #d9e4fb}
.aimcp .endpoint .address-field {display: grid; flex: 1; gap: 7px; min-width: 0}
.aimcp .endpoint .label {font-weight: 500; font-size: 13px; color: #4f6390}
.aimcp .endpoint input {max-width: none; padding: 0; width: 100%; height: 28px; border: 0; border-radius: 3px; font-size: 18px; font-weight: 500; color: #1e3567; background: transparent; text-overflow: ellipsis}
.aimcp .endpoint button {padding: 0 18px; min-height: 38px}
.aimcp .service-list {padding: 0 25px}
.aimcp .service {display: grid; grid-template-columns: minmax(0,1fr) minmax(108px,22%) auto; align-items: center; gap: 18px; padding: 24px 0}
.aimcp .service + .service, .aimcp .process + .process {border-top: 1px solid var(--line)}
.aimcp .service .inline {gap: 15px; min-width: 0}
.aimcp .service .inline > svg {width: 44px; height: 44px; flex-shrink: 0; padding: 11px; border-radius: 12px; color: #425b86; background: #f1f5fb}
.aimcp .service p {margin-top: 4px; font-size: 13px; overflow-wrap: anywhere}
.aimcp .ops {justify-content: flex-end}
.aimcp .ops button {min-width: 78px}
.aimcp .telemetry {display: grid; grid-template-columns: minmax(0,1.12fr) minmax(0,1fr); gap: 18px}
.aimcp .gpu + .gpu {margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line)}
.aimcp .gpu-name {font-size: 13px; color: #425473; margin-bottom: 11px}
.aimcp .metrics {display: grid; grid-template-columns: 1fr 1.65fr .75fr; gap: 20px}
.aimcp .metrics strong {display: block; margin-top: 2px; font-size: 21px; font-weight: 600; line-height: 28px; white-space: nowrap}
.aimcp .metrics small {font-size: 13px; color: var(--quiet); font-weight: 400}
.aimcp .meter {height: 6px; margin-top: 9px; background: #e9eef6; border-radius: 6px; overflow: hidden}
.aimcp .meter span {display: block; height: 6px; background: #486dee; border-radius: inherit}
.aimcp .metrics > div:nth-child(2) .meter span {background: #2aa796}
.aimcp .processes {overflow: auto; max-height: 122px; padding-right: 5px}
.aimcp .process {padding: 9px 0}
.aimcp .process:first-child {padding-top: 0}
.aimcp .process p {display: flex; justify-content: space-between; align-items: center; gap: 8px; font-weight: 500}
.aimcp .process code {display: block; font-size: 13px; line-height: 18px; color: var(--quiet); overflow-wrap: anywhere; margin-top: 4px}
.aimcp .logbar {display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px}
.aimcp .logbar .switch {flex-direction: row; align-items: center; gap: 7px}
.aimcp .logbar .label {font-size: 13px; color: #475775}
.aimcp .logbar .tabs {min-width: 302px; width: auto}
.aimcp .logbar [role=tablist] {background: #f1f4fa; border-radius: 9px}
.aimcp .logbar [role=tab] {font-size: 13px; padding-inline: 13px}
.aimcp .logbar [aria-selected=true] {color: #244dc7}
.aimcp .console {margin-top: 16px; padding: 16px 20px; border-radius: 10px; font-size: 14px; font-weight: 400; line-height: 24px; color: #d7e4fa; background: #172135; height: clamp(255px,calc(100vh - 426px),640px); overflow: auto; overflow-wrap: anywhere; white-space: pre-wrap; color-scheme: dark}
.aimcp .fields {display: grid; gap: 13px}
.aimcp .field-row {display: grid; grid-template-columns: minmax(0,1fr) auto; align-items: center; gap: 14px}
.aimcp .field-row .setting-field {display: grid; grid-template-columns: 110px minmax(0,1fr); align-items: center; gap: 10px}
.aimcp .field-row .label {font-size: 13px; font-weight: 500; color: #435571}
.aimcp .field-row button {min-width: 134px}
.aimcp .fields .hint {margin-left: 120px}
.aimcp .directory {display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start}
.aimcp .directory .paths {flex: 1; max-height: 142px; padding: 3px; margin: -3px 0 -3px -3px; overflow: auto; min-width: min(100%,300px); display: grid; gap: 10px}
.aimcp .terminal {padding-block: 15px}
.aimcp .terminal summary {font-size: 14px; color: #42516b}
.aimcp .terminal summary::marker {color: #8090aa}
.aimcp .tool-row {display: grid; grid-template-columns: 36% auto; gap: 12px; align-items: center; padding: 10px 0; overflow-wrap: anywhere}
.aimcp .tool-row code {font-size: 13px; color: #34496c}
.aimcp [aria-label="MCP 工具"] .card__content {margin-top: 13px}
.aimcp .steps {padding: 5px 26px}
.aimcp .step {display: grid; grid-template-columns: 30px minmax(0,1fr); gap: 16px; padding: 22px 0}
.aimcp .step + .step {border-top: 1px solid var(--line)}
.aimcp .step-num {display: grid; place-items: center; font-size: 14px; font-weight: 600; color: #2d55d3; background: var(--tint); width: 29px; height: 29px; border-radius: 50%}
.aimcp .step h2 {line-height: 29px; margin-bottom: 7px}
.aimcp .step p {line-height: 25px; color: #465671}
.aimcp .step code {background: #f3f6fa; padding: 2px 5px; border-radius: 4px; font-size: 13px; overflow-wrap: anywhere}
.aimcp .step a, .aimcp .step button {color: #2354cf; font-weight: 500; text-decoration: underline; text-decoration-color: #c5d5ff; text-underline-offset: 4px; font-size: inherit}
.aimcp .step a:hover, .aimcp .step button:hover {text-decoration-color: currentColor}
@media(max-width: 1100px) {
 .aimcp main {padding: 25px 24px 30px}
 .aimcp .metrics {gap: 12px}
 .aimcp .telemetry {grid-template-columns: minmax(0,1.3fr) minmax(0,1fr)}
}
@media(max-width: 820px) {
 .aimcp .telemetry, .aimcp .field-row .setting-field {grid-template-columns: minmax(0,1fr)}
 .aimcp .fields .hint {margin: 0}
 .aimcp .field-row {align-items: end}
 .aimcp .service {grid-template-columns: minmax(0,1fr) auto}
 .aimcp .ops {grid-column: 1 / -1}
 .aimcp .endpoint {flex-direction: column; align-items: stretch}
}
@media(max-width: 540px) {
 .aimcp main {padding: 20px 12px}
 .aimcp .card {padding: 14px}
 .aimcp .field-row, .aimcp .metrics {grid-template-columns: minmax(0,1fr)}
 .aimcp .logbar .tabs {min-width: 0}
}
`;
function Panel({title,icon:Icon,children,action}) {
  return <Card>
    <Card.Header className="panel-head">
      <div className="panel-label">{Icon&&<Icon size={18}/>}<Card.Title>{title}</Card.Title></div>
      {action}
    </Card.Header>
    <Card.Content className="panel-body">{children}</Card.Content>
  </Card>;
}
function Status({ready,children}) {
  return <span className="status" data-ready={!!ready}>{children}</span>;
}
function Service({title,icon:Icon,status,detail,children}) {
  return <section className="service">
    <div className="inline"><Icon/><div className="min-w-0"><h2>{title}</h2>{detail}</div></div>
    {status}
    <div className="ops">{children}</div>
  </section>;
}
function Metric({name,value,total,unit,meter=false}) {
  const number=Number(value), max=Number(total);
  const valid=value!=null&&String(value).trim()!==''&&Number.isFinite(number);
  const ratio=valid&&Number.isFinite(max)&&max>0&&number>=0?number/max:null;
  return <div>
    <p className="hint">{name}</p>
    <strong>{valid?value:'—'} <small>{name==='显存'&&<>/ {max>0?total:'—'} </>}{unit}</small></strong>
    {meter&&ratio!==null&&<div className="meter" aria-hidden="true"><span style={{width:Math.min(100,100*ratio)+'%'}}/></div>}
  </div>;
}
function Gpu({gpu:g}) {
  return <section className="gpu">
    <p className="gpu-name">{g.name}</p>
    <div className="metrics">
      <Metric name="利用率" meter value={g.utilization} total={100} unit="%"/>
      <Metric name="显存" meter value={g.memoryUsed} total={g.memoryTotal} unit="MiB"/>
      <Metric name="温度" value={g.temperature} unit="°C"/>
    </div>
  </section>;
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
  const lock=useRef(false), logBox=useRef(null), toolGuard=useRef(false);
  const directoryList=useRef(null);
  function addDirectory(){
    setDirs(previous=>[...previous,'']);
    requestAnimationFrame(()=>directoryList.current?.lastElementChild?.querySelector('input')?.focus());
  }
  function goTo(id){if(id!==view&&(!toolGuard.current||window.confirm("放弃未保存的工具设置？"))){setView(id);window.scrollTo(0,0)}}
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
  return <div className="aimcp min-h-screen lg:flex">
    <style>{consoleStyle}</style>
    <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-separator bg-surface px-4 py-7 lg:flex">
      <div className="brand"><BrandMark/>AiMcp</div>
      <nav className="space-y-1" aria-label="主导航">{pages.map(([id,title,Icon])=><Button key={id} variant={view===id?'secondary':'ghost'} fullWidth className="justify-start" onPress={()=>goTo(id)} aria-current={view===id?'page':undefined}><Icon size={18}/>{title}</Button>)}</nav>
      <div className="mt-auto border-t border-separator pt-4">
        <Button variant="ghost" fullWidth className="justify-start exit" isDisabled={!!busy||exited} onPress={()=>setConfirm('shutdown')}><LogOut size={18}/>退出管理台</Button>
      </div>
    </aside>
    <div className="min-w-0 flex-1">
      <nav className="flex gap-2 overflow-x-auto border-b border-separator bg-surface px-5 py-4 lg:hidden" aria-label="移动导航">{pages.map(([id,title])=><Button key={id} size="sm" variant={view===id?'secondary':'ghost'} onPress={()=>goTo(id)}>{title}</Button>)}<Button size="sm" variant="ghost" className="ml-auto text-danger" isDisabled={!!busy||exited} onPress={()=>setConfirm('shutdown')}>退出</Button></nav>
      <main>
        <header className="page-head">
          <h1>{current[1]}</h1>
          {view==='monitor'&&<span className="hint">显卡与进程每 5 秒更新</span>}
        </header>
        {message&&<div role="status" className={`flex items-start gap-3 rounded-2xl p-4 text-sm ${message.error?'bg-danger-soft text-danger':'bg-success-soft text-success'}`}><p className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-6">{message.text}</p><Button isIconOnly variant="ghost" size="sm" aria-label="关闭提示" onPress={()=>setMessage(null)}><X size={16}/></Button></div>}
        <ErrorText text={statusError}/>
        {view==='guide'&&<Guide goTo={goTo}/>}
        {view==='overview'&&<>
          <Card className="endpoint">
            <TextField className="address-field" isReadOnly value={publicUrl||''}>
              <Label>公网 MCP 地址</Label>
              <Input className="font-mono" variant="secondary" placeholder="暂无连接地址" title={publicUrl||''}/>
            </TextField>
            <Button variant="primary" aria-label="复制连接地址" isDisabled={!publicUrl} onPress={()=>run('copy',async()=>{await navigator.clipboard.writeText(publicUrl);notify('已复制')})}>
              <Copy size={16}/>复制地址
            </Button>
          </Card>
          <Card className="service-list">
            <Service title="MCP 服务" icon={Server}
              status={<Status ready={state&&!statusError&&online}>{statusError?'状态未知':state?(online?'运行中':state.mcpDepsReady===false?'缺少依赖':'已停止'):'连接中'}</Status>}
              detail={<p className="font-mono text-sm text-muted">{online?`PID ${pid} · 端口 3001`:state?.mcpDepsReady===false?`缺少：${state.missingMcpDeps.join('、')}`:'端口 3001'}</p>}>
              {state?.mcpDepsReady===false&&!online?<Button variant="primary" isDisabled={!!busy||!!statusError} onPress={()=>run('mcp-deps',async()=>{const r=await api('mcp-deps-install',{},undefined,180000);notify(r.message);await refresh()})}>{busy==='mcp-deps'?<Spinner size="sm"/>:<Download size={16}/>}{busy==='mcp-deps'?'安装中…':'一键安装依赖'}</Button>:<>
              <Button variant={online?'danger-soft':'primary'} isDisabled={!!busy||!state||!!statusError} onPress={()=>online?setConfirm('stop'):run('start',()=>service('start'))}>{busy==='start'||busy==='stop'?<Spinner size="sm"/>:online?<Square size={16}/>:<Play size={16}/>} {online?'停止':'启动'}</Button>
              <Button variant="secondary" isDisabled={!!busy||!online||!!statusError} onPress={()=>setConfirm('restart')}>{busy==='restart'?<Spinner size="sm"/>:<RotateCw size={16}/>}重启</Button></>}
            </Service>
            <Service title="隧道" icon={Globe}
              status={<Status ready={publicUrl&&!statusError}>{statusError?'状态未知':state?(publicUrl?'已连接':state.tunnelPid?'连接中':'已停止'):'连接中'}</Status>}
              detail={<p className="break-all font-mono text-sm text-muted">{state?.tunnel?.upstream||'本机端口 3001'}</p>}>
              <Button variant={state?.tunnelPid?'danger-soft':'primary'} isDisabled={!!busy||!state||!!statusError} aria-label={state?.tunnelPid?'停止隧道':'启动隧道'} onPress={()=>state?.tunnelPid?setConfirm('tunnel-stop'):run('tunnel-start',()=>service('start','tunnel'))}>{busy==='tunnel-start'||busy==='tunnel-stop'?<Spinner size="sm"/>:state?.tunnelPid?<Square size={16}/>:<Play size={16}/>} {state?.tunnelPid?'停止':'启动'}</Button>
              <Button variant="secondary" aria-label="重启隧道" isDisabled={!!busy||!state?.tunnelPid||!!statusError} onPress={()=>setConfirm('tunnel-restart')}>{busy==='tunnel-restart'?<Spinner size="sm"/>:<RotateCw size={16}/>}重启</Button>
            </Service>
          </Card>
        </>}
        {view==='monitor'&&<>
          <div className="telemetry">
            <Panel title="显卡" icon={Cpu}>
              <ErrorText text={gpuError}/>
              {gpus?(gpus.length?gpus.map((g,i)=><Gpu key={i} gpu={g}/>):<p className="hint">{gpuNotice||'当前设备未检测到可用 NVIDIA 显卡'}</p>):!gpuError&&<Spinner size="sm"/>}
            </Panel>
            <Panel title="Python 进程" icon={Terminal} action={state&&<span className="hint">{state.python.length} 个进程</span>}>
              <div className="processes">
                {state?.python.map(p=><div key={p.ProcessId} className="process">
                  <p>{p.Name}<span className="hint">PID {p.ProcessId}</span></p>
                  <code>{p.ExecutablePath||'路径不可见'}</code>
                </div>)}
                {state&&!state.python.length&&<p className="hint">无运行进程</p>}
              </div>
            </Panel>
          </div>
          <Card aria-label="日志">
            <div className="logbar">
              <Tabs selectedKey={logMode} onSelectionChange={setLogMode}><Tabs.List aria-label="日志来源"><Tabs.Tab id="gateway">MCP 日志<Tabs.Indicator/></Tabs.Tab><Tabs.Tab id="tunnel">隧道日志<Tabs.Indicator/></Tabs.Tab><Tabs.Tab id="project">项目日志<Tabs.Indicator/></Tabs.Tab></Tabs.List></Tabs>
              <div className="flex flex-wrap gap-4"><Toggle label="自动更新" selected={autoLogs} onChange={setAutoLogs}/><Toggle label="跟随滚动" selected={follow} onChange={setFollow}/></div>
            </div>
            {logMode==='project'&&<TextField className="mt-4" value={logPath} onChange={setLogPath}><Label>日志路径</Label><Input variant="secondary" placeholder="D:\软件\labgpu\logs\train.log"/></TextField>}
            <ErrorText text={logError}/>
            <pre ref={logBox} aria-label="日志内容" className="console">{logText||(!autoLogs?'已暂停':logMode==='project'&&!settledPath?'请输入日志路径':logError?'':'加载中…')}</pre>
          </Card>
        </>}
        {view==='config'&&<>
          <Panel title="隧道配置" icon={Network} action={ngrokState.installed===false?<Button size="sm" variant="primary" isDisabled={!!busy} onPress={()=>run('ngrok-install',async()=>{const r=await api('ngrok-install',{},undefined,240000);setNgrokState({installed:!!r.ngrokInstalled,authed:!!r.ngrokAuthed});notify(r.message)})}>{busy==='ngrok-install'?<Spinner size="sm"/>:<Download size={14}/>}{busy==='ngrok-install'?'安装中…':'安装 ngrok'}</Button>:ngrokState.installed!=null?<Status ready={ngrokState.authed}>{ngrokState.authed?'令牌已配置':'未配置令牌'}</Status>:null}>
            <div className="fields">
              <div className="field-row">
                <TextField className="setting-field" value={ngrokToken} onChange={setNgrokToken}>
                  <Label>ngrok 认证令牌</Label>
                  <Input type="password" variant="secondary" placeholder={ngrokState.authed?'粘贴新的 Authtoken 以更换令牌':'粘贴 ngrok 控制台中的 Authtoken'}/>
                </TextField>
                <Button variant="secondary" isDisabled={!!busy||!ngrokToken.trim()||ngrokState.installed===false} onPress={()=>run('ngrok-auth',async()=>{const r=await api('ngrok-auth',{token:ngrokToken});setNgrokToken('');setNgrokState({installed:true,authed:true});notify(r.message)})}>{busy==='ngrok-auth'?<Spinner size="sm"/>:<Check size={16}/>}保存认证令牌</Button>
              </div>
              <div className="field-row">
                <TextField className="setting-field" value={tunnelUrl} onChange={setTunnelUrl}><Label>公网域名</Label><Input variant="secondary" placeholder="https://example.ngrok-free.dev"/></TextField>
                <Button variant="primary" isDisabled={!!busy||!tunnelUrl} onPress={()=>run('tunnel-save',async()=>{const r=await api('tunnel-config',{tunnelUrl});notify(r.message)})}>{busy==='tunnel-save'?<Spinner size="sm"/>:<Check size={16}/>}保存隧道配置</Button>
              </div>
              <p className="hint">令牌保存在本机 ngrok 配置中。转发端口 3001，路径 /mcp。</p>
            </div>
          </Panel>
          <Panel title="授权目录" icon={Folder} action={<span className="hint">请填写本机绝对路径，授权包含子目录</span>}>
            <ErrorText text={configError}/>
            <div className="directory">
              <div className="paths" ref={directoryList}>{dirs.map((dir,i)=><div key={i} className="flex gap-2"><Input aria-label={`授权目录 ${i+1}`} variant="secondary" placeholder="例如：D:\Projects\my-app" className="min-w-0 flex-1 font-mono text-sm" value={dir} onChange={event=>setDirs(previous=>previous.map((value,j)=>j===i?event.target.value:value))}/><Button isIconOnly variant="ghost" aria-label={`移除目录 ${i+1}`} onPress={()=>setDirs(previous=>previous.filter((_,j)=>j!==i))}><X size={17}/></Button></div>)}</div>
              <div className="inline"><Button variant="secondary" isDisabled={!cfg} onPress={addDirectory}><Plus size={16}/>添加目录</Button><Button variant="primary" isDisabled={!!busy||!cfg} onPress={()=>run('save',async()=>{const r=await api('directories',{directories:dirs.map(d=>d.trim()).filter(Boolean)});setDirs(r.directories);setCfg(previous=>({...previous,directories:r.directories}));notify('已保存，重启 MCP 后生效')})}>{busy==='save'?<Spinner size="sm"/>:<Check size={16}/>}保存</Button></div>
            </div>
          </Panel>
          <Card className="terminal"><details><summary className="cursor-pointer font-medium">终端设置</summary><div className="mt-5 space-y-4 text-sm"><p>默认 Shell：<code>{cfg?.defaultShell||'—'}</code></p><p className="text-muted">命令限制</p><p className="break-words font-mono text-xs leading-7">{cfg?.blockedCommands?.join(', ')}</p></div></details></Card>
          <ToolPanel guard={toolGuard} discoveredCount={tools?.tools?.length} discovered={online&&state?.isGateway&&!statusError&&!toolError?tools?.tools:null}><ErrorText text={toolError}/>{!online?<p className="text-sm text-muted">服务未运行</p>:tools?<div className="divide-y divide-separator">{tools.tools.map(t=><div key={t.name} className="tool-row"><code className="break-all text-sm">{t.name}</code><p className="text-sm text-muted">{t.title!==t.name?t.title:'—'}</p></div>)}</div>:!toolError&&<Spinner size="sm"/>}</ToolPanel>
        </>}
      </main>
    </div>
    <Modal isOpen={!!confirm} onOpenChange={open=>{if(!open)setConfirm(null)}}><Modal.Backdrop><Modal.Container size="sm"><Modal.Dialog><Modal.CloseTrigger/><Modal.Header><Modal.Heading>{confirm==='shutdown'?'退出管理台？':(confirm?.includes('restart')?'重启':'停止')+(confirm?.startsWith('tunnel-')?'隧道':' MCP')+'？'}</Modal.Heading></Modal.Header><Modal.Body><p className="text-sm leading-7 text-muted">{confirm==='shutdown'?'将同时停止隧道和 MCP 服务，并关闭后台管理台进程。之后可双击桌面图标重新启动。':confirm?.startsWith('tunnel-')?'公网连接将暂时中断。':'当前连接将断开，过程输出会话可能丢失。'}</p></Modal.Body><Modal.Footer><Button variant="secondary" onPress={()=>setConfirm(null)}>取消</Button><Button variant="primary" onPress={()=>{const action=confirm;setConfirm(null);if(action==='shutdown')run('shutdown',shutdownManager);else run(action,()=>service(action.replace('tunnel-',''),action.startsWith('tunnel-')?'tunnel':'mcp'))}}>确认</Button></Modal.Footer></Modal.Dialog></Modal.Container></Modal.Backdrop></Modal>
  </div>;
}
if(typeof document!=='undefined')createRoot(document.getElementById('root')).render(<App/>);