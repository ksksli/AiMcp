import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

// Some Windows readers permit writing but deny replacing/deleting the file.
export async function writeConfig(file, value) {
  const content=Buffer.from(JSON.stringify(value,null,2)+'\n','utf8');
  const temp=`${file}.${process.pid}.${randomUUID()}.manager-tmp`;
  try {
    await fs.writeFile(temp,content,{flag:'wx'});
    for(let attempt=0;;attempt++) {
      try { await fs.rename(temp,file); return; }
      catch(error) {
        if(process.platform!=='win32'||!['EPERM','EACCES','EBUSY'].includes(error.code))throw error;
        if(attempt<3){await new Promise(r=>setTimeout(r,100*2**attempt));continue;}
        const handle=await fs.open(file,'r+');
        try {
          await handle.writeFile(content);
          await handle.truncate(content.length);
          await handle.sync();
        } finally {await handle.close();}
        return;
      }
    }
  } finally { await fs.unlink(temp).catch(error=>{if(error.code!=='ENOENT')throw error}); }
}
