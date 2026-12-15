// Regenerate the exact public states of the control games. For the paired
// comparisons all alternatives share their initial frame, only the control
// supplies subsequent states for the timeout and win-risk regressions.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v136-trials.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {path,read,lines,write,schedule,reference,opp,digest} from './arena-mistvale-v136.mjs'
import {batch,output,sha} from './mistvale-parallel.mjs'
const worker=workerData?.startsWith('frames136/')
const file=new URL(import.meta.url)
async function main(){
  const [k,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  assert.ok(['league','camp','dev'].includes(k))
  const base=read(reference(k)),tasks=schedule(k),id='frames/'+k,hash=digest('column')
  function play(job){
    const frames=[]
    const api=Object.assign(Object.create(M),{
      v12dTurn:s=>opp(k)==='v124'?M.v12dTurn(s):M.v131Turn(s),
      v13Turn:s=>{
        if(s.round>=8)frames.push(M.v136Frame(s))
        return M.v135Turn(s)
      }
    })
    const {actionsSHA256}=match(job,{M:api,playFFA})
    return {actionsSHA256,frames}
  }
  const data=process.argv.includes('--summary')?read(id):await batch(file,'frames136/'+k+'/'+n+'/'+hash,tasks,play,n)
  if(!data)return
  assert.equal(base.length,data.length)
  for(const [j,t] of data.entries()){
    assert.equal(t.actionsSHA256,base[j].actionsSHA256)
    for(const [i,f] of t.frames.entries()){
      assert.equal(f.round,8+i)
      assert.ok(Object.values(f).every(Number.isFinite))
    }
  }
  const text=lines(data)
  output(path(id+'.jsonl'),text)
  write(id,{digest:hash,sha:sha(text),games:data.length,frames:data.flatMap(t=>t.frames).length})
  console.log(k,data.length)
}
if(worker||import.meta.main)await main()
