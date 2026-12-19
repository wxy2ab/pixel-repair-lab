// Recover each candidate's first real public intervention, then attach
// paired outcomes. Only search batches may enter the learning ledger.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {predict} from './mistvale-evolution-compass-zones.mjs'
import {prefer} from './mistvale-evolution-compass-muster.mjs'
import {sequence,location} from './mistvale-evolution-compass-muster-series.mjs'
import {setup,original,dependencies,home as campaign} from './mistvale-evolution-compass-games.mjs'
import {features} from './mistvale-evolution-beacon-policy.mjs'

export const files=[...dependencies,'beacon-policy','compass-zones','compass-muster','compass-muster-games',
  'compass-muster-series','compass-games','council-games','pressure-hold','adaptive-driver']
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...files.map(n=>'mistvale-evolution-'+n+'.mjs')])
export const home=join(root,'training/mistvale/evolution/beacon')
export const folder=join(home,'data',revision)
export function pivot(base,offer,seat){
  const e=base.events.find(t=>t.round===offer.round&&t.action.id===offer.prior.id&&t.stage==='deploy')
  assert.ok(e)
  assert.equal(e.side,offer.side)
  assert.equal(e.role,offer.role)
  assert.deepEqual(e.action,offer.prior)
  assert.deepEqual(base.trace[e.offset],[seat,offer.round,offer.prior])
  return e
}
export function before(M,proof,base,intent,offer){
  if(!offer)return null
  const {seat,config}=proof.row
  const event=pivot(base,offer,seat)
  const g=open(config),history=[]
  const view=()=>{const v=g.view();v.config.seed=0;return v}
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(view()).tiles),base.terrain)
    let start=true
    for(let k=0;k<=event.offset;k++){
      const [actor,round,a]=base.trace[k]
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      if(start&&actor===seat){
        history.push(sighting(M,view()))
        if(history.length>3)history.shift()
      }
      if(k===event.offset)break
      g.act(a)
      start=a.kind==='end'||g.side!==actor
    }
    const v=view(),teams=intentions(intent,history)
    const zone=predict(M,history.at(-1),teams)
    assert.equal(event.side,teams[0].side)
    assert.equal(zone.warning,true)
    assert.ok(zone.seen&&M.distance(zone.fixed,zone.meeting)>=3)
    assert.deepEqual(JSON.parse(JSON.stringify(zone)),offer.zone)
    const p=prefer(M,v,event,zone)
    assert.deepEqual(p?.action,offer.action)
    assert.equal(p.gain,offer.gain)
    const x=features(M,v,sighting(M,v),teams,offer)
    return {x,round:v.round,prior:event.action,action:p.action,offset:event.offset}
  }finally{g.dispose()}
}
export function validate(base,alternative,seat,decision){
  if(!decision){assert.equal(base.hash,alternative.hash);return}
  const {offset,round,action,prior}=decision
  assert.deepEqual(base.trace[offset],[seat,round,prior])
  assert.deepEqual(alternative.trace[offset],[seat,round,action])
  assert.notDeepEqual(prior,action)
  assert.equal(base.combat,alternative.combat)
  assert.equal(base.terrain,alternative.terrain)
  assert.equal(traceHash(base.trace.slice(0,offset)),traceHash(alternative.trace.slice(0,offset)))
}
function source(index){
  assert.ok(sequence.includes(index))
  const dir=join(location,String(index)),manifest=read(join(dir,'summary.json'))
  assert.equal(digest(manifest),read(join(dir,'seal.json')).key)
  const origin=join(campaign,'muster',manifest.key)
  const data=read(join(origin,'rows.json')),summary=read(join(origin,'summary.json'))
  const proof=read(join(origin,'verified.json'))
  assert.equal(digest(summary),manifest.source)
  assert.equal(digest(data),summary.hash)
  assert.equal(digest(proof),manifest.proof)
  assert.equal(proof.hash,digest(summary))
  const db=setup(index)
  assert.equal(db.key,read(join(origin,'plan.json')).base)
  const plan={revision,index,ledger:manifest.source,proof:manifest.proof,base:db.key,maps:db.plan.maps,
    intent:frozen().seal.key}
  return {db,plan,origin,data}
}
export function collect(index,verify=false){
  const {db,plan,origin,data}=source(index)
  const dir=join(folder,String(index)),sealed=verify||existsSync(join(dir,'seal.json'))
  write(dir,'plan',plan,sealed)
  const M=runtime(),get=input(),intent=frozen().model.x,undo=installKnownForts(M)
  try{
    const rows=db.tasks.map((task,j)=>{
      const {r,t}=task,src=get(t),base=original(task,src)
      const item=data[j],{i,seat,players,terrain}=r
      assert.equal(src.proof.row.split,'search')
      assert.deepEqual([item.i,item.seat,item.players,item.terrain],[i,seat,players,terrain])
      assert.deepEqual(item.before,r.results.staged)
      const decision=before(M,src.proof,base,intent,item.moves[0])
      if(decision){
        const a=packed(join(origin,'games',i+'-'+seat+'.json.gz'))
        assert.equal(a.link,item.link)
        assert.deepEqual(a.moves,item.moves)
        assert.equal(traceHash(a.data.trace),item.after.hash)
        validate(base,a.data,seat,decision)
      }else assert.deepEqual(item.before,item.after)
      return {i,index,seat,terrain,players,decision,base:item.before,alternative:item.after}
    })
    const seal={plan:digest(plan),hash:digest(rows),n:rows.length,active:rows.filter(t=>t.decision).length}
    write(dir,'rows',rows,sealed)
    write(dir,'seal',seal,sealed)
    console.log(JSON.stringify({dir,index,...seal}))
    return rows
  }finally{undo()}
}
export function ledger(index){
  const dir=join(folder,String(index)),get=k=>read(join(dir,k+'.json'))
  const plan=get('plan'),seal=get('seal'),rows=get('rows')
  assert.equal(plan.revision,revision)
  assert.equal(plan.index,index)
  assert.equal(seal.plan,digest(plan))
  assert.equal(seal.hash,digest(rows))
  assert.equal(rows.length,108)
  assert.equal(new Set(rows.map(r=>r.terrain)).size,36)
  assert.ok(rows.every(t=>t.index===index&&plan.maps.includes(t.terrain)))
  return {rows,seal,plan}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  collect(Number(v.index??12),v.verify)
}
