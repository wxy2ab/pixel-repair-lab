// Repeated search only. The input set is the exact remaining replay book,
// excluding the two archived recoveries. No evaluation game is eligible.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,source,match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {dir as duties} from './mistvale-evolution-duty-games.mjs'
import {duty} from './mistvale-evolution-duty-policy.mjs'
import {reserve} from './mistvale-evolution-reserve-policy.mjs'
import {dir as reserveBase} from './mistvale-evolution-reserve-games.mjs'

const previous='292137ed13f29dffefed5dbf86149c2115eb126061b1a694836feedb66d9be49'
const revision=version([import.meta.url,'mistvale-evolution-rendezvous-play.mjs'])
export const dir=join(duties,'hard',revision)
const url=new URL(import.meta.url),tag='duties-hard/'+revision+'/'
export function hard(){
  const {key,...receipt}=read(join(home,'recovery',previous,'summary.json'))
  assert.equal(key,previous)
  assert.equal(key,digest(receipt))
  const data=source('hard')
  assert.equal(data.key,receipt.source)
  const rows=data.rows.filter(t=>receipt.remaining.includes(t.id))
  assert.deepEqual(rows.map(t=>t.id),receipt.remaining)
  assert.equal(rows.length,69)
  assert.ok(rows.every(t=>!t.base.win))
  return {key,rows}
}
export function play(M,model,record,arm){
  const choose={duty,reserve}[arm]
  return match(M,record.proof,ctx=>choose(M,ctx,model))
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),{model}=teamModel()
  installKnownForts(M)
  const repeat=workerData.endsWith('/repeat')
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({file,key,record,arm})=>{
    const data=play(M,model,record,arm)
    const link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{data,link})
    }
    return link
  })
}
export function design(arm){
  assert.ok(['duty','reserve'].includes(arm))
  const {key,rows}=hard(),{seal}=teamModel()
  const plan={arm,revision,book:key,seal,policies:[basename(duties),basename(reserveBase)],
    tasks:rows.map(t=>[t.id,t.base.hash,digest(t.proof)])}
  const id=digest(plan),folder=join(dir,arm)
  const all=rows.map((record,j)=>({j,record,arm,file:join(folder,'games',j+'.json.gz'),key:digest([id,j,record.proof])}))
  return {folder,plan,all,id}
}
export function unpack(job){
  const {file,key,record,j}=job,{data,link}=packed(file)
  assert.equal(link,digest([key,data]))
  const result=check(record,data)
  const {id,proof:{row:{config,seat}}}=record
  const stages=data.events.map(t=>t.stage??(t.partner?'partner':'move'))
  const row={id,j,seat,players:config.races.length,link,hash:record.base.hash,result,
    first:data.events[0]?.round??null,changed:result.hash!==record.base.hash,stages}
  return {row,data}
}
export function summary(id,rows){
  const changed=rows.filter(r=>r.changed),wins=rows.filter(t=>t.result.win)
  const stages=Object.fromEntries(Object.entries(Object.groupBy(rows.flatMap(t=>t.stages),s=>s))
    .map(([stage,list])=>[stage,list.length]))
  return {plan:id,hash:digest(rows),count:rows.length,changed:changed.length,stages,
    won:wins.map(t=>t.id),remaining:rows.filter(t=>!t.result.win).map(t=>t.id)}
}
export async function run({arm='duty',threads=3,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,plan,all,id}=design(arm)
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const jobs=all.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&unpack(t).row.result.win
    })
    console.log(JSON.stringify({folder,pending:jobs.length}))
    if(jobs.length)await batch(url,tag+id+(repeat?'/repeat':'/play'),jobs,null,threads)
    const rows=all.map(t=>unpack(t).row),s=summary(id,rows)
    write(folder,'rows',rows,locked)
    write(folder,'summary',s,locked)
    const {remaining,...out}=s
    console.log(JSON.stringify({...out,remaining:remaining.length}))
    return s
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{arm:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
