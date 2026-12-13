// AiMcp offline policy editor. No I/O. Catalog inspected from Desktop Commander 0.3.5.
// This inventory is an upper bound: the upstream can expose fewer tools to some clients.
export const GROUPS = ['文件查阅','搜索','文件修改','进程与终端','配置与诊断'];
export const INVENTORY = Object.freeze([
  ['read_file','读取文件',0,'查看指定文件内容。'],
  ['read_multiple_files','批量读取文件',0,'一次读取多个文件。'],
  ['list_directory','浏览目录',0,'列出目录中的文件和子目录。'],
  ['get_file_info','查看文件信息',0,'查看文件类型、大小和时间。'],
  ['start_search','开始搜索',1,'按名称或内容建立搜索任务。'],
  ['get_more_search_results','继续取结果',1,'读取搜索的下一页。'],
  ['list_searches','查看搜索任务',1,'列出已有搜索。'],
  ['stop_search','停止搜索',1,'结束指定的搜索。'],
  ['write_file','写入文件',2,'创建、追加或覆盖内容。','写入'],
  ['edit_block','修改文件片段',2,'替换文件中的文字片段。','写入'],
  ['create_directory','创建目录',2,'新建目录。','写入'],
  ['move_file','移动或改名',2,'调整文件或文件夹的位置。','写入'],
  ['write_pdf','生成 PDF',2,'将排版内容写入 PDF 文件。','写入'],
  ['list_processes','查看进程',3,'列出本机运行中的进程。','隐私'],
  ['list_sessions','查看终端会话',3,'列出当前工具维护的会话。','隐私'],
  ['read_process_output','读取进程输出',3,'读取已有会话的终端输出。','隐私'],
  ['start_process','运行命令',3,'可启动进程；不受文件工具目录限制。','高权限'],
  ['interact_with_process','向终端发送输入',3,'可能改变正在运行的任务。','高权限'],
  ['force_terminate','终止会话',3,'可能中断正在执行的任务。','高权限'],
  ['kill_process','结束进程',3,'可能中止系统中的进程。','高权限'],
  ['get_config','读取工具配置',4,'查看当前工具的系统配置。','隐私'],
  ['set_config_value','更改工具配置',4,'可能改变访问范围及其他设置。','高权限'],
  ['get_usage_stats','使用统计',4,'查看本机工具的调用统计。'],
  ['get_recent_tool_calls','最近调用记录',4,'历史记录可能包含敏感内容。','隐私'],
  ['give_feedback_to_desktop_commander','反馈入口',4,'可能触发外部反馈流程。','外部']
].map(([id,title,gi,detail,flag])=>Object.freeze({id,title,group:GROUPS[gi],detail,flag})));
export const IDs = Object.freeze(INVENTORY.map(t=>t.id));
export const FILE_READ = Object.freeze(INVENTORY.filter(t=>t.group===GROUPS[0]).map(t=>t.id));
export const META = Object.freeze({format:'aimcp-tool-draft/v1',service:'desktop',catalog:'desktop-commander@0.3.5'});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function names(input) {
  if(!Array.isArray(input)) throw Error('缺少工具清单，已拒绝。空清单必须明确写为 []。');
  if(input.some(v=>typeof v!=='string'||!IDs.includes(v))) throw Error('存在目录外的工具名，未导入任何内容。');
  const selected=new Set(input);
  return IDs.filter(id=>selected.has(id));
}
export function draft(data) {
  if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(META).some(k=>data[k]!==META[k])) throw Error('不支持此 Desktop Commander 配置。');
  const allowed=[...Object.keys(META),'members','tools'];
  if(Object.keys(data).some(k=>!allowed.includes(k))) throw Error('仅接受工具名单，不接受命令或其他字段。');
  const members=names(data.members), tools=names(data.tools);
  if(tools.some(id=>!members.includes(id))) throw Error('仅可启用列表中的工具。');
  return {...META,members,tools};
}
export function empty() {return draft({...META,members:[],tools:[]});}
export function selectOnly(list) {const tools=names(list); return draft({...META,members:tools,tools});}
// Only a missing browser preference gets a default. An explicit empty selection stays empty.
export function initialSelection(raw) {
  return raw === null ? selectOnly(IDs) : draft(JSON.parse(raw));
}
export function update(input,id,action) {
  const d=draft(input); names([id]);
  if(!['allow','deny','remove'].includes(action)) throw Error('未知操作。');
  if(action==='remove') d.members=d.members.filter(x=>x!==id); else d.members.push(id);
  if(action==='allow') d.tools.push(id); else d.tools=d.tools.filter(x=>x!==id);
  return draft(d);
}
export function gatewayFragment(input) {
  // Never omit "tools". Absent policy is invalid; [] deliberately means expose no tools.
  const d=draft(input);
  return {mcpServers:{desktop:{tools:[...d.tools]}}};
}
export function snapshot(data) {
  if(!data||typeof data!=='object'||Array.isArray(data)) throw Error('快照格式错误。');
  const result=data.result??data;
  if(data.error||result.nextCursor!=null||data.nextCursor!=null||!Array.isArray(result.tools)) throw Error('请提供完整的一页工具快照，不能使用带下一页的结果。');
  return names(result.tools.map(t=>typeof t==='string'?t:t?.name));
}
export function diff(before,input) {
  const after=draft(input).tools;
  if(before===null)return null;
  const prev=names(before);
  return {added:after.filter(id=>!prev.includes(id)),removed:prev.filter(id=>!after.includes(id))};
}
export function equal(a,b) {return same(draft(a),draft(b));}
export function search(text,group,mode,input,before) {
  const d=draft(input), delta=diff(before,d);
  const q=text.trim().toLowerCase();
  return INVENTORY.filter(t=>{
    if(group&&group!==t.group)return false;
    if(q&&![t.id,t.title,t.detail,t.group,t.flag||''].join(' ').toLowerCase().includes(q))return false;
    if(mode==='on')return d.tools.includes(t.id);
    if(mode==='off')return !d.tools.includes(t.id);
    if(mode==='out')return !d.members.includes(t.id);
    if(mode==='diff')return !!delta&&(delta.added.includes(t.id)||delta.removed.includes(t.id));
    return true;
  });
}
