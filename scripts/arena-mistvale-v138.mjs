import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {M} from './mistvale-v137-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {read,save,summary,opponent,schedule,digest} from './mistvale-v138-maps.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('arena138/')
export function prior(s,arm,track){
  if(arm==='v131')return M.v131Turn(s)
  const turn=M.v135Turn(s)
  if(arm!=='fixed'||s.round<16||s.round>35)return turn
  return M.v137Execute(s,turn,'reserveCorps',s.round-16,track)
}
export async function load(arm){
  if(arm==='final'){
    await import('./mistvale-v138-runtime.mjs')
    return digest('actions','finish','march','intercept','policy','weights')
  }
  assert.ok(['fixed','base'].includes(arm))
  return digest()
}
export function battle(job,arm,rival){
  const trace=[],actions={}
  const track=k=>actions[k]=(actions[k]??0)+1
  const model={...M.v138Model,memory:{},track,trace:v=>trace.push(v)}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>prior(s,rival),
    v13Turn:s=>arm==='final'?M.v138Turn(s,model):prior(s,arm==='base'?rival:arm,track)})
  return {...match(job,{M:api,playFFA}),trace,actions}
}
async function main(){
  const [k,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const hash=await load(arm),tasks=schedule(k),id=k+'/'+arm,rival=opponent(k)
  const shared=arm==='base'&&k!=='tide'
  const jobs=shared?tasks.filter(t=>!t.seat):tasks
  const replay=process.argv.includes('--summary')
  const rows=replay?read(id):await batch(file,['arena138',k,arm,n,hash].join('/'),jobs,t=>battle(t,arm,rival),n)
  if(!rows)return
  const data=!replay&&shared?rows.flatMap(({stats,...t})=>t.config.races.map((_,seat)=>({...t,seat}))):rows
  assert.equal(data.length,tasks.length)
  for(const [i,t] of data.entries()){
    const {seat,config,i:j}=t
    assert.deepEqual({seat,config,i:j},tasks[i])
    if(shared)assert.equal(t.actionsSHA256,data[i-seat].actionsSHA256)
  }
  console.log(save(id,data,{digest:hash,arm,rival,simulations:jobs.length,...summary(data)}))
}
if(worker||import.meta.main)await main()
