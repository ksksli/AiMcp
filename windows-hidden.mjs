import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
if(process.platform==='win32') {
  const spawn=childProcess.spawn;
  childProcess.spawn=function(command,args,options) {
    if(Array.isArray(args))return spawn(command,args,{...options,windowsHide:true});
    return spawn(command,{...args,windowsHide:true});
  };
  syncBuiltinESMExports();
}
