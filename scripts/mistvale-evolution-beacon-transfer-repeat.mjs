// The ordinary repeat gate tests every changed winner. Add a fixed
// whole-board sample to verify command equivalence even with no flips.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {book,opponent,blocks,proofOf,playOne,inspect} from './mistvale-evolution-beacon-transfer.mjs'
import {verifyReceipt} from './mistvale-evolution-beacon-transfer-audit.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-beacon-transfer.mjs','mistvale-evolution-beacon-transfer-audit.mjs'])
const tag='beacon-native/'+revision
export function sample(jobs){
  return blocks.flatMap((index,j)=>{
    const players=j+2
    const eligible=jobs.filter(t=>t.index===index&&t.players===players)
    const i=Math.min(...eligible.map(t=>t.i))
    const all=eligible.filter(t=>t.i===i).sort((a,b)=>a.seat-b.seat)
    assert.deepEqual(all.map(t=>t.seat),Array.from({length:players},(_,i)=>i))
    return all
  })
}
function native(){
  assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
}
if(workerData===tag){
  native()
  const M=runtime(),{shared:policy}=core(),intent=frozen().model.x
  assert.equal(digest(policy),opponent)
  installKnownForts(M)
  await batch(url,tag,null,t=>{
    const {job,key}=t,proof=proofOf(trainingBoards(job.index,{worker:true}),job)
    assert.equal(digest(proof),job.proof)
    const base=playOne(M,proof,{policy,intent},'staged')
    const trial=playOne(M,proof,{policy,intent},'rally')
    const link=digest([key,base,trial])
    inspect(t,{base,trial,link})
    assert.equal(link,packed(t.file).link)
    return link
  })
}
export async function repeat({threads=2,verify=false}={}){
  native()
  assert.ok([1,2].includes(threads))
  const {rows,summary,db}=book(),victories=read(join(db.dir,'verified.json'))
  verifyReceipt(rows,summary,victories)
  const jobs=sample(db.plan.jobs)
  const tasks=jobs.map(job=>db.tasks.find(t=>t.job.i===job.i&&t.job.seat===job.seat))
  const links=tasks.map(t=>inspect(t,packed(t.file)).link)
  const plan={revision,source:db.key,verified:digest(victories),jobs}
  const key=digest(plan),dir=join(db.dir,'native',key)
  const done=verify||existsSync(join(dir,'summary.json')),release=done?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,done)
    const todo=tasks.filter((t,j)=>!victories.links.includes(links[j]))
    const wanted=todo.map(t=>packed(t.file).link)
    if(!done&&todo.length){
      console.log(JSON.stringify({dir,repeat:todo.length}))
      assert.deepEqual(await batch(url,tag,todo,null,threads),wanted)
    }
    const all=[...new Set([...links,...victories.links])]
    const result={key,maps:[...new Set(jobs.map(t=>t.i))],extra:wanted.length,total:all.length,links:all}
    write(dir,'summary',result,done)
    console.log(JSON.stringify({dir,maps:result.maps,extra:result.extra,total:result.total}))
    return {dir,result}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await repeat({...v,threads:Number(v.threads??2)})
}
