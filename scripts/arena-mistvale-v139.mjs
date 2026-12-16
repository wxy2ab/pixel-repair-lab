import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v138-runtime.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {batch} from './mistvale-parallel.mjs'
import {summary} from './mistvale-v138-maps.mjs'
import {save,read,hash,schedule} from './mistvale-v139-data.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('league139/')
export async function load(arm){
  if(arm==='base')return hash()
  assert.ok(['final','greedy'].includes(arm))
  await import('./mistvale-v139-runtime.mjs')
  return arm==='greedy'?hash('skills','plans','policy'):hash('skills','plans','policy','weights')
}
export function battle(t,k,arm,weights=M.v139Model?.weights){
  const memory=t.config.races.map(()=>({})),trace=[],events={}
  const actor={...M.v139Model,weights,memory:memory[t.seat],greedy:arm==='greedy',
    trace:row=>trace.push(row),track:name=>events[name]=(events[name]??0)+1}
  const previous=v=>M.v138Turn(v,{...M.v138Model,memory:memory[v.seat]})
  const api=Object.assign(Object.create(M),{
    v12dTurn:k==='head'?previous:v=>M.v135Turn(v),
    v13Turn:arm==='base'?previous:v=>M.v139Turn(v,actor)})
  return {...match(t,{M:api,playFFA}),events,trace}
}
if(worker||import.meta.main){
  const [k,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const digest=await load(arm)
  const id=k+'/'+arm,jobs=schedule(k)
  const shared=k==='head'&&arm==='base'
  const run=shared?jobs.filter(t=>!t.seat):jobs
  const replay=process.argv.includes('--summary')
  const data=replay?read(id):await batch(file,['league139',k,arm,n,digest].join('/'),run,t=>battle(t,k,arm),n)
  if(data){
    const all=shared&&!replay?data.flatMap(({stats,...t})=>t.config.races.map((_,seat)=>({...t,seat}))):data
    assert.deepEqual(all.map(({config,i,seat})=>({i,seat,config})),jobs)
    console.log(save(id,all,{digest,simulations:run.length,...summary(all)}))
  }
}
