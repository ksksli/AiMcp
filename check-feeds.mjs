import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const fixture=path.resolve('runtime','feed-check-'+Date.now());
await fs.mkdir(fixture,{recursive:true});
const cfg=path.join(fixture,'config.json');
await fs.writeFile(cfg,JSON.stringify({allowedDirectories:[fixture]}));
const logfile=path.join(fixture,'train.log');
await fs.writeFile(logfile,'epoch=1\n');
let source=await fs.readFile('server.mjs','utf8');
source=source.replace("path.join(home, '.claude-server-commander', 'config.json')",JSON.stringify(cfg)).replaceAll('3002','3902');
await fs.writeFile(path.join(fixture,'server.mjs'),source);
await fs.copyFile('index.html',path.join(fixture,'index.html'));
await fs.copyFile('config-write.mjs',path.join(fixture,'config-write.mjs'));
const server=spawn(process.execPath,[path.join(fixture,'server.mjs')],{windowsHide:true,stdio:'ignore'});
async function call(route,body){
  const r=await fetch('http://127.0.0.1:3902/api/'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-MCP-Manager':'1'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
  assert.equal(r.status,200);return r.json();
}
try{
  for(let i=0;i<30;i++){try{await fetch('http://127.0.0.1:3902/');break}catch{await new Promise(r=>setTimeout(r,200))}}
  assert.equal((await call('project-log',{path:logfile})).text,'epoch=1\n');
  await fs.appendFile(logfile,'epoch=2\n');
  assert.ok((await call('project-log',{path:logfile})).text.includes('epoch=2'));
  console.log('PASS: log reads include newly appended lines');
  const g=await call('gpu');
  assert.ok(Array.isArray(g.gpus));
  assert.equal(typeof g.available,'boolean');
  for(const gpu of g.gpus){for(const key of ['name','utilization','memoryUsed','memoryTotal','temperature'])assert.ok(gpu[key]!==undefined)}
  console.log(g.gpus.length?'PASS: structured GPU metrics':'PASS: graceful no-GPU response');
}finally{
  server.kill();
  await new Promise(r=>setTimeout(r,200));
  await fs.rm(fixture,{recursive:true,force:true}).catch(()=>{});
}
