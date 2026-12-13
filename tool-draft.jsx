import React, {useEffect, useRef, useState} from 'react';
import {Button} from '@heroui/react/button';
import {Card} from '@heroui/react/card';
import {Ellipsis, Search} from 'lucide-react';
import {Input} from '@heroui/react/input';
import {Modal} from '@heroui/react/modal';
import {Switch} from '@heroui/react/switch';
import {TextField} from '@heroui/react/textfield';
import {
  GROUPS, INVENTORY, IDs, FILE_READ, draft, empty, initialSelection, update, selectOnly,
  diff, equal, search, gatewayFragment, snapshot
} from './tool-policy.mjs';

const KEY = 'aimcp:desktop:manager-ui-draft:v1';
const readSaved = () => localStorage.getItem(KEY);
const elevated = list => INVENTORY.filter(t=>list.includes(t.id)&&t.flag==='高权限').map(t=>t.title);
function downloadDraft(value) {
  const json = JSON.stringify(draft(value), null, 2) + '\n';
  const url = URL.createObjectURL(new Blob([json], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'AiMcp-tools.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 5000);
}

// The only live input is the manager's existing discovery result. No IPC or service callbacks.
export function ToolPanel({discovered,children,discoveredCount,guard}) {
  const focus = useRef(null), list = useRef(null);
  const [open,setOpen] = useState(false);
  const [more,setMore] = useState(false);
  const [value,setValue] = useState(empty);
  const [saved,setSaved] = useState(empty);
  const [query,setQuery] = useState('');
  const [group,setGroup] = useState('');
  const [mode,setMode] = useState('');
  const [message,setMessage] = useState('');
  const [storageIssue,setStorageIssue] = useState('');
  const [snapshotList,setSnapshotList] = useState(null);
  const [confirm,setConfirm] = useState(null);
  const raw = useRef(null), file = useRef(null), kind = useRef('draft');
  const activeNames = Array.isArray(discovered) ? [...new Set(discovered.map(t=>t.name))] : null;
  const known = activeNames?.filter(id=>IDs.includes(id)) ?? null;
  const mismatch = activeNames!==null && known.length!==activeNames.length;
  const reference = snapshotList ?? known;
  const changes = diff(reference,value);
  const dirty = !equal(value,saved);
  const rows = search(query,group,mode,value,reference);

  useEffect(()=>{
    if (!open || !dirty) return;
    const guard = e=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',guard);
    return ()=>window.removeEventListener('beforeunload',guard);
  },[open,dirty]);

  function resetFilters(){setQuery('');setGroup('');setMode('');}
  function enter(){
    let start=empty();
    setStorageIssue('');
    try {
      raw.current=readSaved();
      start=initialSelection(raw.current);
    } catch {
      setStorageIssue('无法读取本机设置，请先导出。');
    }
    setSaved(start);setValue(start);
    resetFilters();setMore(false);setMessage('');setSnapshotList(null);setConfirm(null);setOpen(true);
  }
  function close(){
    if(confirm){setConfirm(null);return;}
    if(dirty){setConfirm({title:'放弃未保存的更改？',detail:'上次保存的设置会保留。',action:'放弃',run:()=>setOpen(false)});return;}
    setOpen(false);
  }
  function change(next){
    setValue(draft(next));setMessage('');
  }
  function replace(next,title){
    setMore(false);
    const risks=elevated(next.tools);
    const detail='将保留 '+next.tools.length+' 项已开启工具。'+
      (risks.length?'含高权限工具：'+risks.join('、')+'。':'');
    setConfirm({title,detail,action:'确认',run:()=>{change(next);resetFilters();setMore(false);}});
  }
  function toggle(tool,on){
    const action=on?'allow':saved.members.includes(tool.id)?'deny':'remove';
    const next=update(value,tool.id,action);
    if(on&&tool.flag==='高权限'){
      setConfirm({title:'开启「'+tool.title+'」？',detail:tool.detail+'',action:'确认开启',run:()=>change(next)});
    }else change(next);
  }
  function save(){
    try{
      if(readSaved()!==raw.current){
        setStorageIssue('另一页已保存新设置。请导出本页修改后重新编辑。');return;
      }
      const text=JSON.stringify(draft(value));
      localStorage.setItem(KEY,text);
      if(readSaved()!==text)throw Error();
      raw.current=text;setSaved(value);setMessage('已保存');setOpen(false);
    }catch{
      setStorageIssue('保存失败，可在「更多」中导出。');
    }
  }
  function selectFile(type){
    kind.current=type;file.current.value='';file.current.click();
  }
  async function readFile(e){
    const input=e.target.files?.[0], type=kind.current;
    if(!input)return;
    if(input.size>2*1024*1024){setMessage('请选择小于 2 MB 的 JSON 文件。');return;}
    try{
      const data=JSON.parse((await input.text()).replace(/^\uFEFF/,''));
      if(type==='snapshot'){
        if(data?.format||data?.members)throw Error();
        const list=snapshot(data);setSnapshotList(list);setMessage('已载入对照清单。');
      }else replace(draft(data),'导入工具设置？');
    }catch{setMessage('请检查文件格式与工具名称。');}
  }

  useEffect(()=>{
    if(guard)guard.current=open&&dirty;
    return ()=>{if(guard)guard.current=false};
  },[guard,open,dirty]);
  useEffect(()=>{
    if(open)focus.current?.scrollIntoView({block:'start',behavior:'instant'});
  },[open]);
  useEffect(()=>{if(list.current)list.current.scrollTop=0},[query,group,mode]);
  const count=value.tools.length;
  const groups=GROUPS.map(name=>({name,items:rows.filter(t=>t.group===name)}));
  const columns=[groups.slice(0,3),groups.slice(3)].map(col=>col.filter(g=>g.items.length)).filter(col=>col.length);
  const controlStyle={border:'1px solid var(--separator)',padding:'0 12px',height:36,borderRadius:12,fontSize:13,background:'transparent',cursor:'pointer'};
  return <section ref={focus} aria-label="MCP 工具" style={{scrollMarginTop:20}}>
    <Card className="p-6 sm:p-7">
      <Card.Header className="flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Card.Title>工具</Card.Title>
          <span className="text-sm text-muted" data-tool-center="count" aria-live="polite">
            {open?count+' / '+IDs.length:discoveredCount!=null?'已发现 '+discoveredCount:''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {open?<><Button size="sm" variant="ghost" onPress={close}>取消</Button>
            <Button size="sm" data-tool-center="save" variant="primary" isDisabled={!dirty||!!storageIssue} onPress={save}>保存</Button>
          </>:<>
            {message==='已保存'&&<span role="status" className="text-xs text-muted">{message}</span>}
            <Button size="sm" variant="secondary" onPress={enter} data-tool-center="open">编辑</Button>
          </>}
        </div>
      </Card.Header>
      <Card.Content className="mt-5">
        {!open?children:<>
          <div className="flex flex-wrap items-center gap-3">
            <div style={{display:'flex',flex:'1 1 180px',alignItems:'center',gap:10,position:'relative'}}>
              <Search aria-hidden size={16} style={{position:'absolute',left:12,color:'var(--muted)',zIndex:1,pointerEvents:'none'}}/>
              <TextField aria-label="搜索工具" className="min-w-0 flex-1" value={query} onChange={setQuery}>
                <Input variant="secondary" style={{paddingLeft:36,width:'100%'}} placeholder="搜索工具"/>
              </TextField>
            </div>
            <select aria-label="类别" style={controlStyle} value={group} onChange={e=>setGroup(e.target.value)}>
              <option value="">全部类别</option>{GROUPS.map(g=><option key={g}>{g}</option>)}
            </select>
            <select aria-label="状态" style={controlStyle} value={mode} onChange={e=>setMode(e.target.value)}>
              <option value="">全部状态</option><option value="on">已开启</option><option value="off">已关闭</option>
              <option value="diff" disabled={reference===null}>有差异</option>
            </select>
            <Button size="sm" variant="ghost" aria-label="更多" data-tool-center="more" onPress={()=>setMore(true)}><Ellipsis size={19}/></Button>
          </div>
          <div style={{display:'flex',gap:14,marginTop:10,alignItems:'baseline'}} className="text-xs text-muted">
            <p>仅保存在此浏览器，不改变运行中的权限。</p>
            {storageIssue?<p role="alert" className="text-danger">{storageIssue}</p>:message&&<p role="status">{message}</p>}
          </div>
          <input ref={file} type="file" hidden accept=".json,application/json" onChange={readFile}/>
          <div data-tool-center="list" ref={list} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,350px),1fr))',columnGap:40,marginTop:14,maxHeight:'max(280px,calc(100vh - 238px))',overflowY:'auto',overscrollBehavior:'contain',paddingRight:8}}>
            {columns.map(col=><div key={col[0].name} style={{minWidth:0}}>
              {col.map(section=><section key={section.name} style={{marginBottom:14}}>
                <h3 className="text-xs text-muted font-medium" style={{padding:'7px 0'}}>{section.name}</h3>
                <div className="divide-y divide-separator">
                  {section.items.map(t=><Switch key={t.id} size="sm" aria-label={t.title} data-candidate={t.id}
                    style={{display:'flex',width:'100%',minWidth:0}} isSelected={value.tools.includes(t.id)} onChange={on=>toggle(t,on)}>
                    <Switch.Content style={{width:'100%',minHeight:48,alignItems:'center',justifyContent:'space-between',gap:12}}>
                      <span title={t.detail} style={{minWidth:0,display:'flex',alignItems:'baseline',gap:'2px 12px',flexWrap:'wrap'}}>
                        <span className="text-sm font-medium">{t.title}</span>
                        <code className="text-xs text-muted" style={{overflowWrap:'anywhere'}}>{t.id}</code>
                      </span>
                      <Switch.Control style={{flexShrink:0}}><Switch.Thumb/></Switch.Control>
                    </Switch.Content>
                  </Switch>)}
                </div>
              </section>)}
            </div>)}
            {!rows.length&&<div style={{padding:'36px 0',textAlign:'center'}}><p className="text-sm text-muted">没有匹配的工具</p><Button size="sm" variant="ghost" onPress={resetFilters}>清除筛选</Button></div>}
          </div>
        </>}
      </Card.Content>
    </Card>
    <Modal isOpen={more||!!confirm} onOpenChange={next=>{if(!next){setMore(false);setConfirm(null)}}}>
      <Modal.Backdrop><Modal.Container size="md"><Modal.Dialog aria-label={confirm?.title||'更多操作'}>
        <Modal.CloseTrigger/>
        <Modal.Header><Modal.Heading>{confirm?.title||'更多操作'}</Modal.Heading></Modal.Header>
        {confirm?<><Modal.Body><p className="text-sm leading-7 text-muted">{confirm.detail}</p></Modal.Body>
          <Modal.Footer><Button variant="secondary" onPress={()=>setConfirm(null)}>取消</Button>
            <Button variant="primary" onPress={()=>{confirm.run();setConfirm(null);}}>{confirm.action}</Button></Modal.Footer>
        </>:<Modal.Body>
          <div style={{display:'grid',gap:20,paddingBottom:12}} className="text-sm">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" isDisabled={count===IDs.length} onPress={()=>replace(selectOnly(IDs),'开启全部工具？')}>全部开启</Button>
              <Button size="sm" variant="secondary" onPress={()=>replace(selectOnly(FILE_READ),'只保留文件查阅？')}>仅文件查阅</Button>
              <Button size="sm" variant="danger-soft" isDisabled={!count} onPress={()=>replace({...value,tools:[]},'关闭全部工具？')}>全部关闭</Button>
            </div>
            <div style={{display:'grid',gap:10}}>
              <p className="text-sm text-muted">{reference?(snapshotList?'对照清单':'当前服务')+' · '+reference.length+' 项，增加 '+changes.added.length+' 项，移除 '+changes.removed.length+' 项。':'暂无可对比的清单。'}</p>
              {mismatch&&!snapshotList&&<p>服务包含未收录的工具，无法整组复制。</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" isDisabled={!reference||(!snapshotList&&mismatch)} onPress={()=>replace(selectOnly(reference),'使用这份清单？')}>使用清单</Button>
                <Button size="sm" variant="secondary" onPress={()=>{setMore(false);selectFile('snapshot')}}>导入对照</Button>
                {snapshotList&&<Button size="sm" variant="ghost" onPress={()=>{setSnapshotList(null);setMode('');}}>清除对照</Button>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onPress={()=>{setMore(false);selectFile('draft')}}>导入设置</Button>
              <Button size="sm" variant="secondary" onPress={()=>downloadDraft(value)}>导出设置</Button>
            </div>
            <details><summary className="cursor-pointer">查看配置</summary>
              <pre className="mt-2 whitespace-pre-wrap break-words text-xs">{JSON.stringify(gatewayFragment(value),null,2)}</pre>
            </details>
          </div>
        </Modal.Body>}
      </Modal.Dialog></Modal.Container></Modal.Backdrop>
    </Modal>
  </section>;
}
