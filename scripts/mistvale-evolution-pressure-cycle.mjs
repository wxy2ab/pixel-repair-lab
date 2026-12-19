// A public one-shot policy and a *different* post-loss planner.
// The first can accept a suggested destination. The second compares a
// replay from that decision to the previous four-way trained retry.
// No action after a divergence in either alternative is a feature.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {panel} from './mistvale-evolution-mandate-data.mjs'
import {chooseRetry,delta,learn} from './mistvale-evolution-mandate-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {snapshot} from './mistvale-evolution-pressure-audit.mjs'
import {frozen,dir as home} from './mistvale-evolution-pressure-fit.mjs'

const revision=version([import.meta.url,...['pressure-games','pressure-fit','pressure-audit','pressure-policy',
  'mandate-data','mandate-learn','rendezvous-zones','rendezvous-learn','campaign-stats']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'cycle',revision)
export function reference(){
  const blocks=[0,1,2].map(panel),maps=frozen().plan.maps
  const rows=blocks.flatMap(b=>b.rows)
  assert.deepEqual([...new Set(rows.map(t=>t.key))].sort(),maps)
  return {policy:learn(rows,'balanced').search,maps,source:blocks.map(t=>t.summary.hash)}
}
export function assemble(index,policy){
  const base=panel(index),db=trials.readTrial('search-'+index,'divert'),log=snapshot(index)
  assert.equal(log.summary.source,db.summary.hash)
  const events=new Map(log.rows.map(t=>[t.j,t]))
  const rows=base.rows.map((r,j)=>{
    const {i,seat,players,key,games}=r
    const {x,results,...e}=db.rows[j]
    assert.deepEqual([e.j,e.terrain,e.seat,e.i,e.players,results.control],[j,key,seat,i,players,games[0]])
    const observed=events.get(j)?.control??null
    assert.equal(!!observed,!!x)
    if(x)assert.deepEqual(events.get(j).results,results)
    else assert.deepEqual(results.trial,games[0])
    const arm=chooseRetry(r,policy)
    return {index,j,i,seat,players,key,x,observed,arm,base:games[0],other:games[arm],move:results.trial}
  })
  return {rows,source:[base.summary.hash,db.summary.hash,log.summary.hash]}
}
export function retryFeatures({base,observed,arm,x}){
  assert.ok(!base.win&&observed&&arm&&x)
  const t=observed
  return [...x,...[1,2,3,4].map(k=>+(k===arm)),t.attack,t.moved,t.target,t.focus,t.lost,t.hits,t.ranged,
    t.others,t.chief,t.losses,+base.timeout,base.rounds,base.losses,base.actions/Math.max(1,base.rounds)]
}
export function train(rows,k,stale){
  assert.ok(rows.every(t=>t.index>=3&&t.index<k))
  const source=stale%2?rows.filter(t=>t.index>=k-2):rows
  const offers=source.filter(t=>t.x)
  const live=offers.map(t=>({key:t.key,x:t.x,y:delta(t.move,t.base)}))
  const replay=offers.filter(t=>!t.base.win&&t.arm).map(t=>({
    key:t.key,x:retryFeatures(t),y:delta(t.move,t.other)}))
  function head(items,seed){
    if(!items.length)return null
    return fit(items,{trees:96,leaf:Math.max(5,Math.round(Math.sqrt(items.length)*(stale%2?.7:1))),
      depth:5,draws:36,seed})
  }
  const candidate={live:head(live,93241+k),replay:head(replay,83791+k)}
  const sample={live:live.length,replay:replay.length,hash:digest([live,replay])}
  return {candidate,sample}
}
export function approve(head,x){
  if(!x||!head)return false
  const [net,,harm]=value(head,x)
  return 2*net-1>.08*harm
}
export function retry(row,head){
  if(row.base.win)return 0
  if(!row.x)return row.arm
  if(!row.arm)return 5
  if(head==='always')return 5
  return head&&value(head,retryFeatures(row))[0]>.5?5:row.arm
}
export function compare(rows,incumbent,candidate){
  const labels=['fixed','force','old','learned']
  const changes=rows.map(t=>{
    const choices=[null,'always',incumbent.replay,candidate.replay].map(h=>retry(t,h))
    assert.ok(choices.every(k=>!!k===!!choices[0]))
    const live=[false,!!t.x,approve(incumbent.live,t.x),approve(candidate.live,t.x)]
    return {index:t.index,i:t.i,seat:t.seat,players:t.players,choices,live}
  })
  function describe(live){
    return report(rows.map((t,j)=>{
      const {i,seat,players}=t
      const outcomes=labels.map((_,z)=>{
        if(live)return changes[j].live[z]?t.move:t.base
        const pick=changes[j].choices[z]
        return !pick?t.base:pick===5?t.move:t.other
      })
      return {i,seat,players,results:Object.fromEntries(labels.map((k,z)=>[k,outcomes[z]]))}
    }),labels)
  }
  const live=describe(true),replay=describe(false)
  const improve=s=>s.all.arms.learned.wins>s.all.arms.old.wins&&
    s.all.arms.learned.timeouts<=s.all.arms.old.timeouts
  const accept={live:improve(live),replay:improve(replay)}
  const next={live:accept.live?candidate.live:incumbent.live,replay:accept.replay?candidate.replay:incumbent.replay}
  const summary={attempts:changes.filter(t=>t.choices[0]).length,accept,
    stalled:!accept.live&&!accept.replay,live,replay,choices:digest(changes),next:digest(next)}
  return {next,changes,summary}
}
export function cycle({until=5,prepare=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=5&&until<16384)
  const ref=reference(),sources=[],used=new Set(ref.maps),rows=[]
  const take=i=>{
    const data=assemble(i,ref.policy)
    const keys=new Set(data.rows.map(t=>t.key))
    assert.equal(keys.size,36)
    for(const k of keys){assert.ok(!used.has(k));used.add(k)}
    rows.push(...data.rows)
    sources.push(data.source)
    return data
  }
  take(3)
  take(4)
  let stale=0,incumbent={live:null,replay:null},parent=digest([ref.source,ref.policy,frozen().key])
  for(let k=5;k<=until;k++){
    const {candidate,sample}=train(rows,k,stale),folder=join(dir,'stage-'+k)
    const plan={revision,parent,k,stale,sample,history:[...sources],maps:[...used].sort(),
      challenger:digest(candidate),incumbent:digest(incumbent)}
    const locked=verify||existsSync(join(folder,'plan.json'))
    write(folder,'candidate',candidate,locked)
    write(folder,'plan',plan,locked)
    if(prepare&&k===until)return {folder,key:digest(plan),sample}
    const block=take(k),{changes,summary,next}=compare(block.rows,incumbent,candidate)
    const receipt={plan:digest(plan),source:block.source,summary}
    const sealed=verify||existsSync(join(folder,'summary.json'))
    for(const [key,data] of Object.entries({changes,selected:next,summary:receipt}))write(folder,key,data,sealed)
    assert.deepEqual(receipt,read(join(folder,'summary.json')))
    incumbent=next
    stale=summary.stalled?stale+1:0
    parent=digest(receipt)
    const wins=r=>Object.values(r.all.arms).map(t=>t.wins)
    console.log(JSON.stringify({k,sample,attempts:summary.attempts,live:wins(summary.live),
      replay:wins(summary.replay),accept:summary.accept,parent}))
  }
  return {dir,parent}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},verify:{type:'boolean'},prepare:{type:'boolean'}}})
  console.log(JSON.stringify(cycle({...v,until:Number(v.until??5)})))
}
