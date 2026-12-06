// Accept both the structured endpoint and the original nvidia-smi text response.
export function gpuMetrics(response) {
  if (!response || typeof response !== 'object') return [];
  if (Array.isArray(response.gpus)) return response.gpus.filter(g => g && typeof g === 'object' && g.name);
  const lines=(typeof response.text === 'string' ? response.text : '').split(/\r?\n/), gpus=[];
  for(let i=0;i<lines.length;i++) {
    const name=lines[i].match(/^\|\s*\d+\s+(.+?)\s+(?:WDDM|TCC)\s*\|/);
    if(!name)continue;
    const row=lines.slice(i+1,i+4).find(line=>/\d+MiB\s*\/\s*\d+MiB/.test(line));
    if(!row)continue;
    const memory=row.match(/(\d+)MiB\s*\/\s*(\d+)MiB/);
    gpus.push({name:name[1].trim(),temperature:row.match(/(\d+)C/)?.[1]||'—',memoryUsed:memory[1],memoryTotal:memory[2],utilization:row.split('|')[3]?.match(/(\d+)%/)?.[1]||'—'});
  }
  return gpus;
}
