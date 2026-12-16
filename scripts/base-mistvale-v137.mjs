// In V13.5 self play the controller is identical for every seat.
// Play each map exactly once. Retain separate observations per player.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v136-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch} from './mistvale-parallel.mjs'
import {schedule,read,save,hash,summary,rival} from './mistvale-v137-panels.mjs'
const worker=workerData?.startsWith('b137/')
const file=new URL(import.meta.url)
async function main(){
  const [key,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const tasks=schedule(key),id=key+'/base',digest=hash([]),self=rival(key)==='v135'
  const training=['school','extra'].includes(key)
  function play(job){
    const view=job.config.races.map(()=>[])
    const control=s=>{
      if(training)view[s.seat].push(M.v136Frame(s))
      return M.v135Turn(s)
    }
    const api=Object.assign(Object.create(M),{v13Turn:control,v12dTurn:self?control:s=>M.v131Turn(s)})
    const {stats,...g}=match(job,{M:api,playFFA})
    return (self?job.config.races.map((_,j)=>j):[job.seat]).map(seat=>
      ({...g,seat,actions:{},...(training?{frames:view[seat]}:{})}))
  }
  const jobs=self?tasks.filter(t=>t.seat===0):tasks
  const results=process.argv.includes('--summary')?read(id):await batch(file,['b137',key,n,digest].join('/'),jobs,play,n)
  if(!results)return
  const data=results.flat()
  assert.equal(data.length,tasks.length)
  for(const [j,{i,config,seat,actionsSHA256,frames}] of data.entries()){
    assert.deepEqual({i,config,seat},tasks[j])
    if(self)assert.equal(actionsSHA256,data[j-seat].actionsSHA256)
    if(training)for(const [k,x] of frames.entries()){
      assert.equal(x.round,k+1)
      assert.ok(Object.values(x).every(Number.isFinite))
    }
  }
  console.log(save(id,data,{id,rival:rival(key),digest,...summary(data),simulations:jobs.length}))
}
if(worker||import.meta.main)await main()
