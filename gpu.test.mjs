import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gpuMetrics} from './gpu.mjs';
test('accepts structured and original GPU endpoints',()=>{
  const expected=[{name:'NVIDIA GeForce RTX 5060 Ti',temperature:'49',memoryUsed:'1269',memoryTotal:'16311',utilization:'3'}];
  assert.deepEqual(gpuMetrics({gpus:expected}),expected);
  assert.deepEqual(gpuMetrics({text:`|   0  NVIDIA GeForce RTX 5060 Ti   WDDM  | 00000000:01:00.0 On | N/A |
| 0% 49C P1 27W / 180W | 1269MiB / 16311MiB | 3% Default |`}),expected);
});
