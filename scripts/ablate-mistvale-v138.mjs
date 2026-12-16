// Two controls with the same new primitives as the learned player, but
// one invariant order from the first decision until the end of the game.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v138-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {prior} from './arena-mistvale-v138.mjs'
import {runtime} from './learn-mistvale-v138.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {save,read,summary,panel,schedule,write,json} from './mistvale-v138-maps.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('control138/')
const names=['guard','levy','unrepaired']
const subset=a=>a.filter(t=>t.i<12)
const fresh=['random','shift']
export function auditControls(){
  const data={}
  const final=subset(panel('random/final'))
  for(const name of names){
    const key='control/'+name
    const all=panel(key)
    const a=name==='unrepaired'?subset(all.slice(0,schedule('random').length)):all
    if(name==='unrepaired'){
      const now=fresh.flatMap(k=>panel(k+'/final'))
      const change=paired(now,all)
      data.transfer={before:summary(all),after:summary(now),paired:change,
        changed:all.filter((t,i)=>t.actionsSHA256!==now[i].actionsSHA256).length}
    }
    const p=paired(final,a)
    assert.equal(a.length,108)
    data[name]={sha:json(key).sha,score:summary(a),paired:p.all}
  }
  const fixed=subset(panel('random/fixed'))
  data.reserve={score:summary(fixed),paired:paired(final,fixed).all}
  data.final={score:summary(final)}
  return data
}
if(worker||import.meta.main){
  const [name,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  if(name==='audit')write('control/summary',auditControls())
  else{
    assert.ok(names.includes(name))
    const key='control/'+name,hash=runtime()+'/'+json('fit/3').inputs.join('/')
    const jobs=name==='unrepaired'?fresh.flatMap(schedule):subset(schedule('random'))
    const priorActor=json('fit/3').weights
    const run=t=>{
      const model=name==='unrepaired'?{memory:{},weights:priorActor}:{memory:{},choose:()=>name}
      const api=Object.assign(Object.create(M),{v12dTurn:s=>prior(s,'v135'),v13Turn:s=>M.v138Turn(s,model)})
      return match(t,{M:api,playFFA})
    }
    const data=process.argv.includes('--summary')?read(key):
      await batch(file,['control138',name,n,hash].join('/'),jobs,run,n)
    if(data){
      assert.deepEqual(data.map(({i,seat,config})=>({i,seat,config})),jobs)
      console.log(save(key,data,{hash,name,...summary(data)}))
    }
  }
}
