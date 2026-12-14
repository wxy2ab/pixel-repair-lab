// Off-policy data. A transition spans the chosen blue plan and every
// surviving opponent. Alternate actions share the same starting dice.
import {isMainThread,workerData,parentPort} from 'node:worker_threads'
import {dir,qMap,M,indices,step,draw,splits,save,parallel,gamma,full} from './mistvale-q-runtime.mjs'
const workers=Number(process.argv[2]??8)
const refine=process.argv.includes('--refine')
if(refine){
  await import('../games/mistvale/q-policy.js')
  await import(new URL('initial.js',dir))
}
function pack(o){
  return o?{x:o.x,mask:o.mask,phi:o.phi}:null
}
function episode(index){
  const s=qMap(index),path=[]
  let now=M.qObserve(s,full)
  while(s.phase==='playing'){
    if(!now||path.length>=64)throw Error('Bad round '+index)
    const turn=s.round
    const ids=indices(now.mask)
    const random=ids[draw(index,turn,30)%ids.length]
    let a=random
    if(refine&&draw(index,turn,31)%10<7)a=M.qBest(now,M.qInitial).index
    else if(!refine&&draw(index,turn,31)%10<2)a=0
    const others=ids.filter(id=>id!==a)
    const alternatives=[]
    if(others.length){
      const b=others[draw(index,turn,32)%others.length]
      const copy=structuredClone(s)
      const result=step(copy,now.plans[b],index)
      const next=result?null:pack(M.qObserve(copy,full))
      alternatives.push({a:b,result,next})
    }
    const result=step(s,now.plans[a],index)
    path.push({...pack(now),a,result,alternatives})
    now=result?null:M.qObserve(s,full)
  }
  if(!M.valid(s))throw Error('Invalid episode '+index)
  return {index,mode:s.config.mode,size:s.config.size,sides:s.gold.length,race:s.config.race,
    project:s.config.project??'off',difficulty:s.config.difficulty,reason:s.reason,won:s.phase==='won',path}
}
const parts=refine?['refine']:['train','dev']
if(isMainThread){
  const jobs=[]
  for(const part of parts){
    const [base,count]=splits[part]
    const chunk=full?16:40
    for(let i=0;i<count;i+=chunk)jobs.push({part,base:base+i,count:Math.min(chunk,count-i),
      file:part+'-'+String(i/chunk).padStart(3,'0')+'.jsonl.gz'})
  }
  await parallel(new URL(import.meta.url),jobs,workers)
  save(refine?'refine.json':'initial.json',{gamma,actions:M.qPlanNames,jobs})
  console.log('Finished',parts.join(', '),jobs.length,'shards')
}else for(const {base,count,file} of workerData){
  const rows=Array.from({length:count},(_,j)=>episode(base+j))
  save(file,rows,true)
  parentPort.postMessage({size:rows.length})
}
