// Paired, finite-horizon interventions. Compare one uninterrupted program
// against a V13.5 continuation on the very same board and seat. No winner
// filtering. Outcomes include the opponent's reactions through termination.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {M} from './mistvale-v136-runtime.mjs'
import {schedule,read,save,panel,hash,summary} from './mistvale-v137-panels.mjs'
import {batch} from './mistvale-parallel.mjs'
await import('../games/mistvale/v137-operations.js')
await import('../games/mistvale/v137-sequence.js')
await import('../games/mistvale/v137-company.js')
const file=new URL(import.meta.url),worker=workerData?.startsWith('learn137/')
export const interventions={
  opening:{start:1,options:['foundation']},
  middle:{start:7,options:['muster','veterans','council']},
  front:{start:16,options:['momentum','relief','spearhead','reserveCorps']},
  finish:{start:29,options:['siege','reinforcement']},
  overtime:{start:41,options:['last-siege','last-momentum']}
}
export const digest=arm=>hash(['operations','sequence',...(['council','reserveCorps'].includes(arm)?['company']:[])])
export function execute(job,arm,start){
  arm=arm.replace(/^last-/,'')
  const frames=[],actions={},track=k=>actions[k]=(actions[k]??0)+1
  const api=Object.assign(Object.create(M),{
    v12dTurn:s=>M.v135Turn(s),
    v13Turn:s=>{
      const age=s.round-start
      const base=M.v135Turn(s)
      if(age<0||age>M.v137Duration(arm))return base
      frames.push(M.v136Frame(s))
      return M.v137Execute(s,base,arm,age,track)
    }
  })
  const {result,actionsSHA256,openingHash}=match(job,{M:api,playFFA})
  return {openingHash,result,actions,actionsSHA256,frames}
}
async function main(){
  const [set,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  assert.ok(['school','extra'].includes(set))
  const {start}=Object.values(interventions).find(p=>p.options.includes(arm))
  const id=set+'/'+arm,version=digest(arm),base=panel(set+'/base'),tasks=schedule(set)
  const jobs=base.flatMap((t,i)=>t.frames.length>=start?[i]:[])
  const run=index=>({index,...execute(tasks[index],arm,start)})
  const data=process.argv.includes('--summary')?read(id):await batch(file,['learn137',set,arm,n,version].join('/'),jobs,run,n)
  if(!data)return
  const trials=base.slice()
  assert.equal(data.length,jobs.length)
  for(const [i,t] of data.entries()){
    assert.equal(jobs[i],t.index)
    const parent=base[t.index]
    assert.equal(parent.openingHash,t.openingHash)
    assert.deepEqual(t.frames[0],parent.frames[start-1])
    if(!Object.keys(t.actions).length)assert.equal(t.actionsSHA256,parent.actionsSHA256)
    trials[t.index]={...parent,...t}
  }
  console.log(save(id,data,{id,digest:version,start,duration:M.v137Duration(arm.replace(/^last-/,'')),simulations:jobs.length,
    active:data.filter(t=>Object.keys(t.actions).length).length,...summary(trials)}))
}
if(worker||import.meta.main)await main()
