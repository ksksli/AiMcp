import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gpuMetrics} from './gpu.mjs';
test('accepts structured and original GPU endpoints',()=>{
  const expected=[{name:'NVIDIA GeForce RTX 5060 Ti',temperature:'49',memoryUsed:'1269',memoryTotal:'16311',utilization:'3'}];
  assert.deepEqual(gpuMetrics({gpus:expected}),expected);
  assert.deepEqual(gpuMetrics({text:`|   0  NVIDIA GeForce RTX 5060 Ti   WDDM  | 00000000:01:00.0 On | N/A |
| 0% 49C P1 27W / 180W | 1269MiB / 16311MiB | 3% Default |`}),expected);
});
test('returns empty array without throwing when no GPU is available',()=>{
  assert.deepEqual(gpuMetrics({gpus:[],available:false,message:'当前设备未检测到可用 NVIDIA 显卡'}),[]);
  assert.deepEqual(gpuMetrics({text:'No devices were found'}),[]);
  assert.deepEqual(gpuMetrics({text:''}),[]);
  assert.deepEqual(gpuMetrics(null),[]);
  assert.deepEqual(gpuMetrics({}),[]);
});
