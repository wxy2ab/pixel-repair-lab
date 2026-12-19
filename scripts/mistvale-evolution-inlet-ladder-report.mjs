// Inspect committed SEARCH records and anonymous evaluation counts only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as teacher} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as team,next} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {root as climb,total} from './mistvale-evolution-inlet-ladder-climb.mjs'
import {progress} from './mistvale-evolution-inlet-ladder-release.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {pick,modes} from './mistvale-evolution-inlet-ladder-policy.mjs'
const eq=assert.deepEqual
// Both alternatives at the first opportunity were played to completion.
// Reuse their real results to separate excessive caution from poor ranking.
export function compareGates(tickets,choose=pick){
  const results=Object.fromEntries(['live','zero','forced',...modes].map(k=>
    [k,{played:0,converted:0,lost:0,improved:0,worse:0}]))
  let eligible=0
  for(const {model,config,rows} of tickets)for(const r of rows){
    if(!r.events.length)continue
    eligible++
    const e=r.events[0],b=r.previous
    const candidates=r.trials.filter(t=>t.ordinal===0)
    eq(candidates.map(t=>t.k),modes)
    const live=choose(config,e,model)
    eq(live,r.live)
    const zero=choose(config,e,{...model,threshold:0})
    const forced=choose(config,e,{...model,threshold:-Number.MAX_VALUE})
    assert.ok(modes.includes(forced))
    for(const [label,mode] of Object.entries({live,zero,forced,handoff:'handoff',focus:'focus'})){
      if(mode===null)continue
      const y=candidates.find(t=>t.k===mode).y,d=results[label]
      d.played++;d.converted+=+(!b.win&&y.win);d.lost+=+(b.win&&!y.win)
      if(b.win&&y.win){
        d.improved+=+improves(b,y)
        d.worse+=+improves(y,b)
      }
    }
  }
  return {eligible,...results}
}
export function checkClimb(r){
  if(!r.start){eq(r.steps,[]);return}
  let {link,y,edit}=r.start
  assert.ok(improves(r.b,y))
  const plan=[edit]
  for(const [j,s] of r.steps.entries()){
    eq([s.link,s.y],[link,y])
    const expected=s.trials.filter(t=>improves(y,t.y))
      .sort((a,b)=>a.y.rounds-b.y.rounds||a.y.losses-b.y.losses)[0]
    eq(s.accepted,expected?.arm??null)
    if(!expected){eq(j,r.steps.length-1);break}
    assert.ok(expected.edit.offset>plan.at(-1).offset)
    plan.push(expected.edit);link=expected.link;y=expected.y
  }
  assert.ok(plan.length<=4)
  eq(r.end,{link,y,plan})
}
export function flags(team,climb){
  const a=[]
  if(team.dry>=3)a.push('widen-team-search')
  if(team.bad>=2)a.push('raise-team-threshold')
  if(team.total.strict&&team.total.played===0)a.push('team-improvement-not-yet-used-live')
  if(climb.dry>=3)a.push('try-another-phase')
  if(climb.stats.edits>climb.stats.ranked)a.push('improvements-missed-by-budgeted-first-choice')
  return a
}
function read(root){
  const gates=[]
  const files=readdirSync(root),n=files.filter(t=>/^closed-\d+\.json$/.test(t)).length
  const plan=get(root,'plan')
  eq(plan.split,'search')
  let chain=digest(plan),recent=[],diag={total:{},bad:0,dry:0},stats=total([]),dry=0
  for(let j=0;j<n;j++){
    const dir=join(root,'map-'+j),seal=get(root,'closed-'+j),ticket=get(dir,'ticket')
    const rows=get(dir,'rows'),labels=get(dir,'labels'),model=get(dir,'model')
    eq([ticket.j,ticket.chain,seal.j,seal.chain,seal.source,ticket.source],
      [j,chain,j,chain,digest(get(teacher,'closed-'+j)),seal.source])
    eq([seal.ticket,seal.rows,seal.labels,seal.model],[ticket,rows,labels,model].map(digest))
    eq(rows.map(r=>[r.i,r.seat]),ticket.m.seats.map(k=>[ticket.m.i,k]))
    if(root===team){
      gates.push({model:ticket.model,config:ticket.m.config,rows:rows.filter(r=>r.events.length)
        .map(r=>({previous:r.previous,events:[r.events[0]],live:r.live,trials:r.trials}))})
      diag=next(diag,rows)
      eq(seal.diag,diag)
      eq(labels.length,rows.reduce((v,r)=>v+r.trials.length,0))
      recent.push({i:ticket.m.i,live:diag.now.live-diag.now.base,strict:diag.now.strict,adopted:diag.now.played})
    }else{
      rows.forEach(checkClimb)
      const delta=total(rows)
      for(const k in stats)stats[k]+=delta[k]
      dry=delta.improved?0:dry+1
      eq([seal.delta,seal.stats,seal.dry,labels.length],[delta,stats,dry,delta.trials])
      recent.push({i:ticket.m.i,edits:delta.edits,trials:delta.trials})
    }
    if(recent.length>4)recent.shift()
    chain=digest(seal)
  }
  return {maps:n,active:alive(root),stop:existsSync(join(root,'STOP')),recent,
    ...(root===team?{total:diag.total,dry:diag.dry,bad:diag.bad,gates:compareGates(gates)}:{stats,dry})}
}
export function summary(){
  const a=read(team),b=read(climb),n=readdirSync(teacher).filter(f=>/^closed-\d+\.json$/.test(f)).length
  return {teacher:{maps:n,active:alive(teacher),total:n?get(teacher,'closed-'+(n-1)).diag.total:null},
    team:a,climb:b,flags:flags(a,b),evaluation:progress()}
}
if(import.meta.main)console.log(JSON.stringify(summary(),null,2))
