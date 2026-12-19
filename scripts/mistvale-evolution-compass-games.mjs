// Restore public decision windows from complete training games. The
// policy has no access to the proof, the prefix, or the reference score.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {blocks,book,setup as panel,input,parent} from './mistvale-evolution-council-games.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {compass,deployment} from './mistvale-evolution-compass-policy.mjs'

const url=new URL(import.meta.url)
export const home=join(root,'training/mistvale/evolution/compass')
export const dependencies=['compass-policy','circuit-wave','circuit-detachment','circuit-pursue',
  'march-field','contact-field','maneuver-stage','maneuver-policy','maneuver-intent-fit','maneuver-intent',
  'rendezvous-sight','rendezvous-play','fork-source','fork-play','runtime','known-forts','rank-cache']
const revision=version([url.href,'mistvale-v138-ffa.mjs',...[...dependencies,'council-games']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='compass-games/'+revision
export const arms=['march','group']
export function setup(index){
  assert.ok(Number.isInteger(index)&&index>=7)
  const db=panel(index===7?blocks:[index]),source=book(db),fit=frozen()
  const plan={revision,index,source:db.key,hash:source.summary.hash,fit:fit.seal.key,arms,
    maps:db.plan.sources.flatMap(t=>t.maps)}
  const key=digest(plan),dir=join(home,'games',key)
  const tasks=db.tasks.map((t,i)=>({t,r:source.rows[i],key:digest([key,t.key,source.rows[i].link]),
    file:join(dir,'games',t.i+'-'+t.seat+'.json.gz')}))
  return {key,dir,plan,tasks}
}
export function proposal(M,proof,base){
  let picked
  const g=open(proof.row.config)
  try{
    // The reference has no turn in the public horizon in these games.
    const first=Math.max(14,M.mapOf(g.view()).limit-14)
    if(!base.trace.some(([s,r])=>s===proof.row.seat&&r>=first))return null
  }finally{g.dispose()}
  scan({proof,base:{...base,win:base.result.winner===proof.row.seat}},({view,offset})=>{
    if(picked||!view.units.some(u=>u.type==='leader'&&!u.side&&u.hp>0))return
    const offer=deployment(M,view)
    if(offer)picked={offer,offset}
  },['turn'])
  return picked??null
}
export function prefix(a,b,seat,decision){
  const {offer,offset}=decision
  for(const t of [a,b])assert.deepEqual(t.trace[offset].slice(0,2),[seat,offer.round])
  assert.equal(traceHash(a.trace.slice(0,offset)),traceHash(b.trace.slice(0,offset)))
  assert.equal(a.terrain,b.terrain)
  assert.equal(a.combat,b.combat)
}
export function original({t,r},{proof}){
  const {link,data,log}=packed(t.file)
  assert.equal(link,r.link)
  assert.equal(link,digest([t.key,proof,data,log]))
  assert.equal(traceHash(data.trace),data.hash)
  assert.equal(proof.row.split,'search')
  assert.equal(proof.row.terrain,r.terrain)
  assert.deepEqual(terminal(data,t.seat),r.results.staged)
  return data
}
export function validate(task,source,base,record){
  const {t,r,key}=task,{proof}=source,{link,decision,variants}=record
  assert.equal(link,digest([key,decision,variants]))
  assert.deepEqual(Object.keys(variants),decision?arms:[])
  const results={keep:r.results.staged}
  for(const arm of arms){
    if(!decision){results[arm]=results.keep;continue}
    const v=variants[arm]
    assert.equal(traceHash(v.trace),v.hash)
    prefix(base,v,t.seat,decision)
    results[arm]=check({proof,base},v)
  }
  const {i,index,seat,players,rule,terrain}=r
  return {i,index,seat,players,rule,terrain,link,decision,results}
}
function trial(M,task,source,intent,repeat){
  const {proof,env}=source,{key,file}=task,base=original(task,source),variants={}
  const decision=proposal(M,proof,base)
  if(decision){
    const undo=installKnownForts(M)
    try{
      for(const arm of arms){
        const calls=[]
        variants[arm]=match(M,proof,ctx=>compass(M,parent(ctx,env.config.policy),
          {intent,rule:arm},v=>calls.push(v)))
        assert.deepEqual(calls,[{...decision.offer,arm}])
      }
    }finally{undo()}
  }
  const record={decision,variants,link:digest([key,decision,variants])}
  const row=validate(task,source,base,record)
  if(repeat)assert.equal(packed(file).link,row.link)
  else{assert.ok(!existsSync(file));compress(file,record)}
  return row.link
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),intent=frozen().model.x,repeat=workerData.endsWith('/repeat')
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>trial(M,t,get(t.t),intent,repeat))
}
export function totals(rows){
  const n=f=>rows.filter(f).length
  const wins=arm=>n(t=>t.results[arm].win)
  const lift=arm=>({wins:wins(arm),changed:n(t=>t.results[arm].hash!==t.results.keep.hash),
    gained:n(t=>t.results[arm].win&&!t.results.keep.win),lost:n(t=>!t.results[arm].win&&t.results.keep.win)})
  return {n:rows.length,trigger:n(t=>t.decision),flank:n(t=>t.decision?.offer.x.flank),
    original:wins('keep'),march:lift('march'),group:lift('group'),
    rescued:n(t=>!t.results.keep.win&&arms.some(k=>t.results[k].win))}
}
export function ledger(db){
  const {dir,key,plan}=db
  write(dir,'plan',plan,true)
  const summary=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.deepEqual(summary,{key,hash:digest(rows),...totals(rows)})
  assert.deepEqual(rows.map(r=>[r.i,r.seat,r.terrain]),db.tasks.map(({r})=>[r.i,r.seat,r.terrain]))
  return {rows,summary}
}
export async function run({index=7,threads=4,repeat=false,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=6)
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  const db=setup(index),{plan,key,dir,tasks}=db
  const sealed=repeat||verify||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const prior=repeat?ledger(db).rows:null
    const todo=tasks.filter(({file},j)=>{
      if(sealed)assert.ok(existsSync(file))
      if(repeat)return arms.some(k=>prior[j].results[k].win!==prior[j].results.keep.win)
      return !existsSync(file)
    }).sort((a,b)=>b.r.results.staged.actions-a.r.results.staged.actions)
    console.log(JSON.stringify({dir,index,total:tasks.length,todo:todo.length}))
    const links=todo.length?await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads):[]
    const get=input(),rows=tasks.map(t=>{
      const src=get(t.t)
      return validate(t,src,original(t,src),packed(t.file))
    })
    const summary={key,hash:digest(rows),...totals(rows)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat)write(dir,'verified',{source:digest(summary),links},existsSync(join(dir,'verified.json')))
    console.log(JSON.stringify(summary))
    return {rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},index:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4),index:Number(v.index??7)})
}
