import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {writeConfig} from './config-write.mjs';

test('writes valid UTF-8 JSON and removes temporary files',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'aimcp-config-'));
  const file=path.join(dir,'config.json');
  await fs.writeFile(file,'{}');
  const expected={allowedDirectories:['D:\\软件'],defaultShell:'powershell.exe'};
  await writeConfig(file,expected);
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),expected);
  assert.deepEqual(await fs.readdir(dir),['config.json']);
});
test('saves through a Windows handle that denies rename but permits writing',{skip:process.platform!=='win32'},async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'aimcp-locked-'));
  const file=path.join(dir,'config.json');
  await fs.writeFile(file,JSON.stringify({longOriginalField:'x'.repeat(2048)}));
  const script=`$f=[IO.File]::Open('${file.replaceAll("'","''")}',[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::ReadWrite); [Console]::WriteLine('READY'); [Console]::ReadLine() | Out-Null; $f.Dispose()`;
  const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{windowsHide:true,stdio:['pipe','pipe','pipe']});
  try {
    await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error('Lock setup timed out')),10000);child.stdout.on('data',data=>{output+=data;if(output.includes('READY')){clearTimeout(timer);resolve()}});child.once('error',e=>{clearTimeout(timer);reject(e)});child.once('exit',()=>{clearTimeout(timer);reject(Error('Lock process exited early'))})});
    const replacement=path.join(dir,'replacement');
    await fs.writeFile(replacement,'{}');
    await assert.rejects(fs.rename(replacement,file),e=>['EPERM','EACCES','EBUSY'].includes(e.code));
    await writeConfig(file,{allowedDirectories:['D:\\软件']});
    assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),{allowedDirectories:['D:\\软件']});
    assert.ok(!(await fs.readdir(dir)).some(n=>n.endsWith('.manager-tmp')));
  } finally {child.stdin.end('\n');}
});
