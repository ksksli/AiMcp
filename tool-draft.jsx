import React, {useEffect, useRef, useState} from 'react';
import {Card} from '@heroui/react/card';
import {Ellipsis, Search, Wrench} from 'lucide-react';
import {Modal} from '@heroui/react/modal';
import {Switch} from '@heroui/react/switch';
import {TextField} from '@heroui/react/textfield';
import {
  CeramicButton, CeramicCard, CeramicInput, CeramicModalDialog, CeramicRecess,
  CeramicSelect, CeramicSwitchControl
} from './ceramic.jsx';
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
  const countText = open ? `${count} / ${IDs.length}` : discoveredCount != null ? `已发现 ${discoveredCount}` : '';
  return <section ref={focus} aria-label="MCP 工具" style={{scrollMarginTop:20}}>
    <CeramicCard>
      <Card.Header className="panel-head">
        <div className="panel-label">
          <Wrench size={18}/>
          <Card.Title>工具</Card.Title>
          {countText&&<span className="pill-badge" data-tool-center="count" aria-live="polite">{countText}</span>}
        </div>
        <div className="flex items-center gap-2">
          {open?<><CeramicButton size="sm" variant="ghost" onPress={close}>取消</CeramicButton>
            <CeramicButton size="sm" data-tool-center="save" variant="primary" isDisabled={!dirty||!!storageIssue} onPress={save}>保存</CeramicButton>
          </>:<>
            {message==='已保存'&&<span role="status" className="hint">{message}</span>}
            <CeramicButton size="sm" variant="secondary" onPress={enter} data-tool-center="open">编辑</CeramicButton>
          </>}
        </div>
      </Card.Header>
      <Card.Content className="panel-body">
        {!open?children:<>
          <div className="tool-toolbar">
            <div className="tool-search">
              <Search aria-hidden size={15} className="tool-search-icon"/>
              <TextField aria-label="搜索工具" className="min-w-0 flex-1" value={query} onChange={setQuery}>
                <CeramicInput className="tool-search-input" placeholder="搜索工具名称或标识"/>
              </TextField>
            </div>
            <CeramicSelect aria-label="类别" value={group} onChange={e=>setGroup(e.target.value)}>
              <option value="">全部类别</option>{GROUPS.map(g=><option key={g}>{g}</option>)}
            </CeramicSelect>
            <CeramicSelect aria-label="状态" value={mode} onChange={e=>setMode(e.target.value)}>
              <option value="">全部状态</option><option value="on">已开启</option><option value="off">已关闭</option>
              <option value="diff" disabled={reference===null}>有差异</option>
            </CeramicSelect>
            <CeramicButton size="sm" variant="secondary" isIconOnly aria-label="更多" data-tool-center="more" onPress={()=>setMore(true)}><Ellipsis size={17}/></CeramicButton>
          </div>
          <div className="tool-meta">
            <p>仅保存在此浏览器，不改变运行中的权限。</p>
            {storageIssue?<p role="alert" className="error-text">{storageIssue}</p>:message&&<p role="status">{message}</p>}
          </div>
          <input ref={file} type="file" hidden accept=".json,application/json" onChange={readFile}/>
          <div data-tool-center="list" ref={list} className="tool-list-grid">
            {columns.map(col=><div key={col[0].name} className="min-w-0">
              {col.map(section=><section key={section.name} className="tool-group">
                <h3 className="tool-group-title">{section.name}</h3>
                <CeramicRecess className="tool-group-box">
                  {section.items.map(t=><Switch key={t.id} size="sm" aria-label={t.title} data-candidate={t.id}
                    className="tool-switch" isSelected={value.tools.includes(t.id)} onChange={on=>toggle(t,on)}>
                    <Switch.Content className="tool-switch-content">
                      <span title={t.detail} className="tool-switch-meta">
                        <span className="tool-switch-title">{t.title}</span>
                        <code className="tool-switch-id">{t.id}</code>
                      </span>
                      <CeramicSwitchControl className="shrink-0"/>
                    </Switch.Content>
                  </Switch>)}
                </CeramicRecess>
              </section>)}
            </div>)}
            {!rows.length&&<div className="tool-empty"><p className="hint">没有匹配的工具</p><CeramicButton size="sm" variant="secondary" onPress={resetFilters}>清除筛选</CeramicButton></div>}
          </div>
        </>}
      </Card.Content>
    </CeramicCard>
    <Modal isOpen={more||!!confirm} onOpenChange={next=>{if(!next){setMore(false);setConfirm(null)}}}>
      <Modal.Backdrop><Modal.Container size="md"><CeramicModalDialog aria-label={confirm?.title||'更多操作'}>
        <Modal.CloseTrigger/>
        <Modal.Header><Modal.Heading>{confirm?.title||'更多操作'}</Modal.Heading></Modal.Header>
        {confirm?<><Modal.Body><p className="text-sm leading-7 text-muted">{confirm.detail}</p></Modal.Body>
          <Modal.Footer><CeramicButton variant="secondary" onPress={()=>setConfirm(null)}>取消</CeramicButton>
            <CeramicButton variant="primary" onPress={()=>{confirm.run();setConfirm(null);}}>{confirm.action}</CeramicButton></Modal.Footer>
        </>:<Modal.Body>
          <div className="tool-more-body">
            <div className="flex flex-wrap gap-2">
              <CeramicButton size="sm" variant="secondary" isDisabled={count===IDs.length} onPress={()=>replace(selectOnly(IDs),'开启全部工具？')}>全部开启</CeramicButton>
              <CeramicButton size="sm" variant="secondary" onPress={()=>replace(selectOnly(FILE_READ),'只保留文件查阅？')}>仅文件查阅</CeramicButton>
              <CeramicButton size="sm" variant="danger-soft" isDisabled={!count} onPress={()=>replace({...value,tools:[]},'关闭全部工具？')}>全部关闭</CeramicButton>
            </div>
            <CeramicRecess className="tool-more-box">
              <p className="hint">{reference?(snapshotList?'对照清单':'当前服务')+' · '+reference.length+' 项，增加 '+changes.added.length+' 项，移除 '+changes.removed.length+' 项。':'暂无可对比的清单。'}</p>
              {mismatch&&!snapshotList&&<p className="text-xs">服务包含未收录的工具，无法整组复制。</p>}
              <div className="flex flex-wrap gap-2">
                <CeramicButton size="sm" variant="secondary" isDisabled={!reference||(!snapshotList&&mismatch)} onPress={()=>replace(selectOnly(reference),'使用这份清单？')}>使用清单</CeramicButton>
                <CeramicButton size="sm" variant="secondary" onPress={()=>{setMore(false);selectFile('snapshot')}}>导入对照</CeramicButton>
                {snapshotList&&<CeramicButton size="sm" variant="ghost" onPress={()=>{setSnapshotList(null);setMode('');}}>清除对照</CeramicButton>}
              </div>
            </CeramicRecess>
            <div className="flex flex-wrap gap-2">
              <CeramicButton size="sm" variant="secondary" onPress={()=>{setMore(false);selectFile('draft')}}>导入设置</CeramicButton>
              <CeramicButton size="sm" variant="secondary" onPress={()=>downloadDraft(value)}>导出设置</CeramicButton>
            </div>
            <details className="tool-more-code"><summary className="cursor-pointer font-medium">查看配置</summary>
              <pre className="mt-3 whitespace-pre-wrap break-words text-xs">{JSON.stringify(gatewayFragment(value),null,2)}</pre>
            </details>
          </div>
        </Modal.Body>}
      </CeramicModalDialog></Modal.Container></Modal.Backdrop>
    </Modal>
  </section>;
}
