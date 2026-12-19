// Retrospective evaluation of frozen decisions. Use the all-control
// trajectory for labels, since applying the selected response can change them.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {describe,windows} from './mistvale-evolution-concert-alarm.mjs'
import {sense} from './mistvale-evolution-truce-frames.mjs'
import {risk,response} from './mistvale-evolution-toll-position.mjs'
import {weights} from './mistvale-evolution-toll-driver.mjs'
import {design,compare,summarize} from './mistvale-evolution-toll-eval-trial.mjs'
import {get} from './mistvale-evolution-toll-eval-maps.mjs'
import {load} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const revision=version([import.meta.url,...['toll-eval-trial','toll-eval-control','toll-position',
  'truce-frames','truce-radar','fork-source','concert-alarm','relief-mask'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const grouped=(xs,key,f)=>Object.fromEntries(Array.from(Map.groupBy(xs,key),([k,g])=>[k,f(g)]))
const count=(xs,test)=>xs.filter(test).length
const threshold=.25

// Reconstruct every unmodified opening and the first live intervention.
// Read the observed response windows only after generation of the forecasts.
export function predict(P,reference,map,seat){
  const proof={row:{terrain:map.terrain,seat,config:map.config}}
  const base={...reference,win:reference.result.winner===seat}
  let previous,forecast,lord,first=null
  const frames=[]
  scan({proof,base},({offset,first:opening,round,action,view})=>{
    if(opening){
      const now=sense(P,view,previous)
      forecast=null
      if(now){
        const {p,state}=now
        const unit=P.v4Visible(view).units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
        lord??=unit.id
        assert.equal(lord,unit.id)
        previous=state
        forecast=risk(weights,p)
        frames.push({round,offset,forecast,direct:p.direct>0,change:p.change})
      }
    }
    if(!first&&forecast&&action.kind==='end'){
      const step=response(P,view,forecast,new Set(),'toll')
      if(step)first={round,offset,step}
    }
  },['turn','end'])
  if(frames.length)assert.ok(Number.isSafeInteger(lord))
  const labels=new Map(windows(reference.trace,seat,lord).map(w=>[w.round,w]))
  return {lord,first,frames:frames.map(f=>{
    const w=labels.get(f.round)
    return {...f,outcome:w?describe(w):null}
  })}
}
export function prefix(frames,first,observations){
  const expected=frames.filter(f=>!first||f.offset<=first.offset)
  const actual=observations.filter(f=>!f.value.step&&(!first||f.offset<=first.offset))
  assert.equal(actual.length,expected.length)
  for(const [j,{offset,value}] of actual.entries()){
    const {round,forecast,change}=expected[j]
    assert.deepEqual([offset,value.round,value.forecast,value.change],[expected[j].offset,round,forecast,change])
  }
  const event=observations.find(t=>t.value.step)
  if(first){
    assert.ok(event)
    // Archive JSON omits undefined optional estimates. Compare the actual
    // fields, independent of object insertion order in the reconstruction.
    assert.deepEqual(JSON.parse(JSON.stringify(first)),{round:event.value.round,offset:event.offset,step:event.value.step})
  }else assert.equal(event,undefined)
  return expected.length
}
function inspect(P,env,row,map,ref){
  const {i,seat,index,players,terrain,town,fog,results}=row
  assert.equal(row.anchor,ref.link)
  assert.deepEqual([map.i,map.index,map.players,map.terrain],[i,index,players,terrain])
  const stored=packed(join(env.dir,'games',i+'-'+seat+'.json.gz'))
  assert.equal(stored.request,digest([env.key,map,seat,ref.link]))
  assert.equal(stored.link,digest([stored.request,stored.game,stored.receipt]))
  assert.equal(stored.link,row.link)
  const old=ref.game.data,alt=stored.game.data
  assert.deepEqual(results,{base:terminal(old,seat),toll:terminal(alt,seat)})
  const comparison=compare(ref.game,stored.game,seat)
  for(const k of ['windows','first','extra'])assert.deepEqual(comparison[k],row[k])
  const {lord,frames,first}=predict(P,old,map,seat)
  const matched=prefix(frames,first,stored.game.observations)
  let step=null
  if(first){
    const before=windows(old.trace,seat,lord).find(w=>w.round===first.round)
    const after=windows(alt.trace,seat,lord).find(w=>w.round===first.round)
    assert.ok(before)
    assert.equal(first.step.action.id,lord)
    step={round:first.round,offset:first.offset,reason:first.step.reason,before,after:after??null}
  }
  const changes=stored.game.observations.filter(o=>!o.value.step).map(o=>o.value.change)
  return {i,index,seat,players,terrain,town,fog,results,matched,frames,step,changes,
    actions:row.extra.map(e=>[e.round,e.reason])}
}
export function accuracy(samples){
  const frames=samples.filter(t=>t.outcome)
  const brier=(f,k)=>frames.length?frames.reduce((s,t)=>s+(f(t)-Number(k(t)))**2,0)/frames.length:null
  const hit=t=>t.outcome.targeted
  const warn=f=>{
    const xs=frames.filter(f)
    return {alerts:xs.length,hits:count(xs,hit),bursts:count(xs,t=>t.outcome.burst)}
  }
  return {openings:samples.length,labeled:frames.length,targeted:count(frames,hit),bursts:count(frames,t=>t.outcome.burst),
    direct:warn(t=>t.direct),forecast:warn(t=>t.forecast.danger>=threshold),
    dangerBrier:brier(t=>t.forecast.danger,hit),victoryBrier:brier(t=>t.forecast.victory,t=>t.win)}
}
export function details(rows){
  const frames=rows.flatMap(t=>t.frames.map(f=>({...f,win:t.results.base.win})))
  const active=rows.filter(t=>t.step)
  const transitions=xs=>{
    const both=xs.filter(t=>t.step.after)
    const exposed=(t,k)=>t.step[k].attacks.length>0
    const total=k=>both.reduce((n,t)=>n+t.step[k].attacks.length,0)
    return {n:xs.length,both:both.length,before:count(both,t=>exposed(t,'before')),
      after:count(both,t=>exposed(t,'after')),attacksBefore:total('before'),attacksAfter:total('after'),
      removed:count(both,t=>exposed(t,'before')&&!exposed(t,'after')),
      added:count(both,t=>!exposed(t,'before')&&exposed(t,'after')),
      gained:count(xs,t=>!t.results.base.win&&t.results.toll.win),
      lost:count(xs,t=>t.results.base.win&&!t.results.toll.win)}
  }
  const changes=rows.flatMap(t=>t.changes.slice(1))
  return {n:rows.length,active:active.length,matched:rows.reduce((s,t)=>s+t.matched,0),
    calibration:accuracy(frames),updates:changes.length,
    changed:Object.fromEntries(['roles','intent','partners','redirect'].map(k=>[k,count(changes,t=>t[k])])),
    actions:grouped(rows.flatMap(t=>t.actions),a=>a[1],xs=>xs.length),
    first:transitions(active),byFirst:grouped(active,t=>t.step.reason,transitions)}
}
export function review(block=0,verify=false){
  const env=design(block),{db,key,dir}=env,summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual(get(dir,'plan'),env.plan)
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(({index,i,seat,players})=>({index,i,seat,players})),db.tasks)
  assert.deepEqual(summary.all,summarize(rows))
  const plan={revision,key,threshold,summary:digest(summary),method:'Opening forecasts on the untreated trajectory; compare only the first end substitution before any divergence.'}
  const id=digest(plan),target=join(dir,'review',id)
  const P=masked(runtime()),series=[]
  let j=0
  for(const map of db.maps){
    const ref=load(db,map)
    for(const seat of map.seats){
      assert.equal(rows[j].seat,seat)
      series.push(inspect(P,env,rows[j++],map,ref))
    }
    if(series.length%36===0)console.log('reviewed',series.length)
  }
  const result={id,hash:digest(series),all:details(series),
    byPlayers:grouped(series,t=>t.players,details),byLimits:grouped(series,t=>t.town?'limited':'open',details),
    byFog:grouped(series,t=>t.fog,details),byBatch:grouped(series,t=>t.index,details)}
  for(const [k,v] of Object.entries({plan,rows:series,summary:result}))write(target,k,v,verify)
  console.log(JSON.stringify({id,hash:result.hash,all:result.all}))
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{block:{type:'string'},verify:{type:'boolean'}}})
  review(Number(v.block??0),v.verify)
}
