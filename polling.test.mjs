import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPolling} from './polling.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function visible(){const target=new EventTarget();target.hidden=false;return target}
test('polls immediately and at 5 second intervals; pauses while hidden and stops cleanly',async t=>{
  t.mock.timers.enable({apis:['setInterval']});
  const visibility=visible();let calls=0;
  const stop=startPolling(async()=>{calls++},5000,{visibility});
  await flush();assert.equal(calls,1);
  t.mock.timers.tick(4999);await flush();assert.equal(calls,1);
  t.mock.timers.tick(1);await flush();assert.equal(calls,2);
  visibility.hidden=true;t.mock.timers.tick(15000);await flush();assert.equal(calls,2);
  visibility.hidden=false;visibility.dispatchEvent(new Event('visibilitychange'));await flush();assert.equal(calls,3);
  stop();t.mock.timers.tick(10000);visibility.dispatchEvent(new Event('visibilitychange'));await flush();assert.equal(calls,3);
});
test('tool polling uses 60 seconds and does not overlap a pending request',async t=>{
  t.mock.timers.enable({apis:['setInterval']});
  let calls=0,finish;
  const stop=startPolling(()=>{calls++;return new Promise(r=>finish=r)},60000,{visibility:visible()});
  t.mock.timers.tick(120000);assert.equal(calls,1);
  finish();await flush();t.mock.timers.tick(59999);await flush();assert.equal(calls,1);
  t.mock.timers.tick(1);await flush();assert.equal(calls,2);
  finish();stop();
});
test('cleanup aborts pending requests and failures are retried without notification loops',async t=>{
  t.mock.timers.enable({apis:['setInterval']});
  let signal,errors=0;
  const stop=startPolling(async s=>{signal=s;throw Error('offline')},5000,{visibility:visible(),onError:()=>errors++});
  await flush();assert.equal(errors,1);
  t.mock.timers.tick(5000);await flush();assert.equal(errors,2);
  stop();assert.equal(signal.aborted,true);
  t.mock.timers.tick(5000);await flush();assert.equal(errors,2);
});
