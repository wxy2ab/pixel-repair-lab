// Match the Shared games to frozen v1312 training games by full map,
// initial combat state and seat. Never infer a victory from a moved piece.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {setup as originalPanel,original,home as compass} from './mistvale-evolution-compass-games.mjs'
import {location} from './mistvale-evolution-compass-muster-series.mjs'
import {available,result} from './mistvale-evolution-compass-muster-games.mjs'
import {setup,book,inspect,blocks,opponent} from './mistvale-evolution-beacon-transfer.mjs'

const revision=version([import.meta.url,...['beacon-transfer','council-games','compass-games','fork-play',
  'compass-muster-games','compass-muster-series','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const sum=(items,f)=>items.reduce((s,t)=>s+Number(f(t)),0)
const table=(items,f,g)=>Object.fromEntries([...Map.groupBy(items,f)].map(([k,v])=>[k,g(v)]))
const changed=t=>t.before.hash!==t.after.hash
const delta=t=>Number(t.after.win)-Number(t.before.win)
const bySeat=(r,t)=>r.i===t.i&&r.seat===t.seat
export function verifyReceipt(rows,summary,receipt){
  assert.equal(summary.hash,digest(rows))
  assert.equal(receipt.hash,digest(summary))
  const links=rows.filter(t=>delta(t)!==0).map(t=>t.link)
  assert.equal(links.length,summary.gained+summary.lost)
  assert.deepEqual(links.sort(),receipt.links.toSorted())
}
function archived(index,seal){
  assert.ok(blocks.includes(index))
  const src=join(location,String(index)),get=(dir,name)=>read(join(dir,name+'.json'))
  const series=get(src,'summary')
  assert.equal(get(src,'seal').key,digest(series))
  const dir=join(compass,'muster',series.key),plan=get(dir,'plan')
  assert.equal(series.key,digest(plan))
  assert.equal(plan.model,seal)
  assert.equal(plan.index,index)
  const summary=get(dir,'summary'),receipt=get(dir,'verified'),rows=get(dir,'rows')
  verifyReceipt(rows,summary,receipt)
  assert.equal(summary.key,series.key)
  assert.equal(series.source,digest(summary))
  assert.equal(series.proof,digest(receipt))
  const base=originalPanel(index)
  assert.equal(plan.base,base.key)
  assert.deepEqual(base.plan.maps,plan.maps)
  return {dir,base,rows,source:{index,key:series.key,series:digest(series),hash:summary.hash,verified:digest(receipt)}}
}
export function pairing(job,proof,base,legacy,current){
  const {i,seat,players,terrain,index}=job
  assert.equal(proof.row.split,'search')
  assert.equal(proof.row.rival,'v1312')
  assert.equal(proof.row.config.seed,job.seed)
  assert.ok(job.seed>0&&job.seed<0x80000000)
  assert.equal(digest({...proof,row:{...proof.row,rival:'shared'}}),job.proof)
  assert.equal(current.proof,job.proof)
  assert.equal(base.combat,current.combat)
  for(const r of [legacy,current])assert.deepEqual([r.i,r.seat,r.players,r.terrain],[i,seat,players,terrain])
  assert.deepEqual(legacy.before,terminal(base,seat))
  function arm(t){
    const {before,after,moves,link}=t
    assert.equal(!!moves.length,changed(t))
    if(!moves.length)assert.deepEqual(before,after)
    return {before,after,moves,link}
  }
  return {index,i,seat,players,terrain,seed:job.seed,combat:base.combat,proof:job.proof,
    v1312:arm(legacy),shared:arm(current)}
}
export function divergence(base,other,seat){
  let prefix=0
  while(prefix<Math.min(other.trace.length,base.trace.length)&&
    digest(other.trace[prefix])===digest(base.trace[prefix]))prefix++
  assert.equal(traceHash(other.trace.slice(0,prefix)),traceHash(base.trace.slice(0,prefix)))
  const first=other.trace[prefix]??base.trace[prefix]
  if(first){
    assert.ok(other.trace[prefix]&&base.trace[prefix],'Deterministic game stopped early')
    assert.deepEqual(other.trace[prefix].slice(0,2),base.trace[prefix].slice(0,2))
    assert.notEqual(first[0],seat,'First divergence should be an opponent order')
  }
  return {prefix,first:first?{round:first[1],seat:first[0],v1312:base.trace[prefix][2],
    shared:other.trace[prefix][2]}:null}
}
export function pivot(a,b){
  const first=t=>t.events.find(t=>t.stage==='muster')
  const x=first(a),y=first(b)
  if(!x||!y)return null
  const samePrefix=x.offset===y.offset&&traceHash(a.trace.slice(0,x.offset))===traceHash(b.trace.slice(0,y.offset))
  const sameAction=x.round===y.round&&digest(x.action)===digest(y.action)
  return {samePrefix,sameAction,v1312:x.offset,shared:y.offset}
}
function pair(db,entry,get,t,current){
  const {job}=t,{base:panel,rows,dir,source}=entry
  const q=panel.tasks.find(v=>bySeat(v.t,job)),raw=get(q.t)
  assert.equal(digest(raw.env.config.policy),opponent)
  const base=original(q,raw),{log}=packed(q.t.file)
  const legacy=rows.find(v=>bySeat(v,job))
  const key=digest([source.key,q.key]),active=available(log)
  const saved=active?packed(join(dir,'games',job.i+'-'+job.seat+'.json.gz')):{data:null,moves:[]}
  const {data,moves}=saved
  assert.equal(legacy.link,digest([key,moves,data]))
  assert.deepEqual(moves,legacy.moves)
  if(active){
    assert.equal(saved.link,legacy.link)
    assert.equal(base.combat,data.combat)
    assert.equal(base.terrain,data.terrain)
    result(base,data,moves,job.seat)
    assert.deepEqual(legacy.after,terminal(data,job.seat))
  }else assert.deepEqual(legacy.before,legacy.after)
  assert.equal(db.plan.opponent,opponent)
  const row=pairing(job,raw.proof,base,legacy,current)
  const {base:other,trial}=packed(t.file)
  const before=divergence(base,other,job.seat),after=divergence(data??base,trial,job.seat)
  const start=pivot(data??base,trial)
  if(start?.samePrefix){
    assert.ok(start.sameAction&&before.prefix>start.shared&&after.prefix>start.shared)
  }
  return {...row,before,after,start}
}
export function grouped(rows){
  assert.equal(new Set(rows.map(t=>t.i)).size,new Set(rows.map(t=>t.terrain)).size)
  return [...Map.groupBy(rows,t=>t.i)].map(([i,list])=>{
    const {index,players,terrain}=list[0]
    assert.ok([2,3,4].includes(players))
    assert.ok(list.every(t=>t.index===index&&t.players===players&&t.terrain===terrain))
    assert.deepEqual(list.map(t=>t.seat).sort(),Array.from({length:players},(_,s)=>s))
    const v1312=sum(list,t=>delta(t.v1312)),shared=sum(list,t=>delta(t.shared))
    return {index,i,players,v1312,shared,interaction:shared-v1312}
  })
}
function signs(values){
  return {positive:values.filter(v=>v>0).length,tied:values.filter(v=>!v).length,negative:values.filter(v=>v<0).length}
}
function pairMatrix(rows){
  const direction=t=>delta(t)===1?'gain':delta(t)?'loss':'same'
  const keys=['gain','same','loss']
  return Object.fromEntries(keys.map(a=>[a,Object.fromEntries(keys.map(b=>[b,
    sum(rows,t=>direction(t.v1312)===a&&direction(t.shared)===b)]))]))
}
// Leave one complete board out to expose single-board dependence.
// These deterministic, small strata are not a population confidence bound.
export function assess(rows){
  const maps=grouped(rows),n=rows.length
  assert.ok(n)
  const one=key=>{
    const a=rows.map(t=>t[key]),old=sum(a,t=>t.before.win),wins=sum(a,t=>t.after.win)
    const count=sum(a,changed)
    return {old,wins,gained:sum(a,t=>delta(t)>0),lost:sum(a,t=>delta(t)<0),
      edited:count,moves:sum(a,t=>t.moves.length),net:wins-old,delta:(wins-old)/n,
      timeout:[sum(a,t=>t.before.timeout),sum(a,t=>t.after.timeout)],
      boards:signs(maps.map(t=>t[key])),balanced:sum(maps,t=>t[key]/t.players)/maps.length}
  }
  const v1312=one('v1312'),shared=one('shared'),net=shared.net-v1312.net
  const leave=maps.map(t=>(net-t.interaction)/(n-t.players))
  const both=rows.filter(t=>changed(t.v1312)&&changed(t.shared))
  const first=t=>{const {round,prior,action}=t.moves[0];return digest([round,prior,action])}
  return {n,maps:maps.length,v1312,shared,interaction:{net,delta:net/n,
    balanced:shared.balanced-v1312.balanced,boards:signs(maps.map(t=>t.interaction)),
    leaveOneBoardOut:maps.length<2?null:[Math.min(...leave),Math.max(...leave)]},
    matrix:pairMatrix(rows),
    trigger:{both:both.length,v1312Only:v1312.edited-both.length,sharedOnly:shared.edited-both.length,
      neither:n-v1312.edited-shared.edited+both.length,
      sameFirstOrder:sum(both,t=>first(t.v1312)===first(t.shared)),
      samePrefix:sum(both,t=>!!t.start?.samePrefix),
      differentWinEffectAfterSamePivot:sum(both,t=>!!t.start?.samePrefix&&delta(t.v1312)!==delta(t.shared))},
    opponentTrajectoryChanges:sum(rows,t=>t.v1312.before.hash!==t.shared.before.hash)}
}
export function summarize(rows){
  return {all:assess(rows),sizes:table(rows,t=>t.players,assess),
    batches:table(rows,t=>t.index,assess),maps:grouped(rows)}
}
export function audit({verify=false,partial=false}={}){
  assert.ok(!verify||!partial)
  const db=setup(),get=input(),sources=[],pairs=[]
  let earned
  if(!partial){
    const {rows,summary}=book(db),receipt=read(join(db.dir,'verified.json'))
    verifyReceipt(rows,summary,receipt)
    earned={hash:summary.hash,verified:digest(receipt)}
  }
  for(const index of blocks){
    const tasks=db.tasks.filter(t=>t.job.index===index)
    const complete=tasks.filter(t=>tasks.filter(v=>v.job.i===t.job.i).every(v=>existsSync(v.file)))
    if(!partial)assert.equal(complete.length,18)
    if(!complete.length)continue
    const entry=archived(index,db.plan.seal)
    sources.push(entry.source)
    for(const task of complete)pairs.push(pair(db,entry,get,task,inspect(task,packed(task.file))))
  }
  assert.ok(pairs.length)
  const stats=summarize(pairs)
  if(partial)return {stats,pairs}
  assert.equal(stats.all.maps,18)
  assert.equal(pairs.length,54)
  const plan={revision,shared:db.key,earned,sources,primary:'shared minus v1312, rally minus staged',
    sample:'two lowest training board indices per size and batch, all seats'}
  const key=digest(plan),dir=join(db.dir,'audit',key),locked=verify||existsSync(join(dir,'summary.json'))
  const summary={key,hash:digest(pairs),...stats}
  write(dir,'plan',plan,locked)
  write(dir,'rows',pairs,locked)
  write(dir,'summary',summary,locked)
  return {stats,pairs,key,dir}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{partial:{type:'boolean'},verify:{type:'boolean'}}})
  const {dir,stats}=audit(v)
  console.log(JSON.stringify({dir,partial:!!v.partial,all:stats.all}))
}
