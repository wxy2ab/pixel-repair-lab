// Offline matched diagnostics. Inspect the true pre-contact board only
// after play is over. None of these aggregates are exposed to either actor.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {mapAt} from './mistvale-rl-arena.mjs'
const tempo=join(home,'../rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/tempo-ppo-a9955d3b32140432219d/5/vs-v1312/v1312')
const muster=join(home,'../rl/698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc/muster-9a551c13e918e96af71b')
const eq=assert.deepEqual
function army(M,group){
  const lord=group.find(t=>t.type==='leader')
  return {n:group.length,hp:group.reduce((s,u)=>s+u.hp,0),lord:lord?.hp??0,
    guards:lord?group.filter(t=>t!==lord&&M.distance(lord,t)<=2).length:0,
    isolated:group.filter(u=>!group.some(t=>t!==u&&M.distance(u,t)<=2)).length}
}
export function examine(M,m,k,data){
  const g=open(m.config)
  const early={hire:0,moves:0,leaderMoves:0,upgrade:0,capital:0,bond:0}
  const flow={attacks:0,incoming:0,damage:0,suffer:0,kills:0,fallen:0,exposed:0}
  const result={early,flow,contact:null,firstLord:null,out:data.result.outAt[k],win:data.result.winner===k}
  try{
    g.s.rng=g.s.rng>>>0
    eq([traceHash(data.trace),g.s.rng,digest(M.mapOf(g.view()).tiles)],[data.hash,data.combat,m.terrain])
    let tick,orphan
    for(const [i,[s,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round,g.s.phase],[s,r,'playing'])
      const now=r*m.players+s
      if(now!==tick){tick=now;orphan=false}
      const us=g.s.units
      const leader=us.find(u=>!u.side&&u.type==='leader')
      if(!orphan&&!leader){g.remnantTurns[s]++;orphan=true}
      if(r<=5&&s===k){
        early.hire+=+['recruit','hireHero'].includes(a.kind)
        early.moves+=+(a.kind==='move')
        early.leaderMoves+=+(a.kind==='move'&&a.id===leader?.id)
        early.upgrade+=+(a.op==='upgrade')
        early.capital+=+(a.op==='capital')
        early.bond+=+(a.kind==='bond')
      }
      const target=a.kind==='attack'&&us.find(t=>t.id===a.target)
      const owner=unit=>(s+unit.side)%m.players
      if(!target||!(target.side>0)||(s!==k&&owner(target)!==k)){
        assert.ok(g.act(a))
        continue
      }
      const other=s===k?owner(target):s
      const team=seat=>army(M,us.filter(u=>owner(u)===seat&&u.hp>0))
      if(!result.contact)result.contact={i,r,initiative:k===s,own:team(k),foe:team(other)}
      if(k!==s&&target.type==='leader'&&!result.firstLord)result.firstLord=r
      // Exactly three calendar rounds, including the first regular attack.
      if(r-result.contact.r>=3){assert.ok(g.act(a));continue}
      if(s===k)flow.attacks++
      else flow.incoming++
      const ids=new Map(us.map(u=>[u.id,owner(u)]))
      const strikes=g.act(a).filter(e=>e.kind==='strike'&&
        ((e.id===a.id&&e.target===a.target)||(e.id===a.target&&e.target===a.id)))
      for(const hit of strikes){
        const defender=ids.get(hit.target)===k
        flow[defender?'suffer':'damage']+=hit.damage
        flow[defender?'fallen':'kills']+=+(hit.hp===0)
        if(defender&&target.type==='leader'&&s!==k)flow.exposed+=hit.damage
      }
    }
    eq(g.result(),data.result)
    return result
  }finally{g.dispose()}
}
function total(rows){
  const sum=items=>Object.fromEntries(Object.keys(items[0]??{}).map(k=>[k,items.reduce((s,t)=>s+t[k],0)]))
  const a=rows.map(t=>t.contact).filter(Boolean)
  return {seats:rows.length,wins:rows.filter(t=>t.win).length,early:sum(rows.map(t=>t.early)),
    contacts:a.length,initiative:a.filter(t=>t.initiative).length,
    own:sum(a.map(t=>t.own)),foe:sum(a.map(t=>t.foe)),flow:sum(rows.map(t=>t.flow))}
}
export function report(){
  const spec=get(muster,'plan')
  eq([spec.split,spec.priorProbe],['search',[84,85,86]])
  const plan={engine:environment(),offlineOnly:true,split:'search',plan:digest(spec),
    code:version(['mistvale-rl-muster-report.mjs'])}
  const out=join(muster,'audit-'+digest(plan).slice(0,18)),rt=runtime()
  console.log(out)
  try{
    save(out,'plan',plan)
    const rows=[]
    for(const j of spec.priorProbe){
      const m=mapAt(j)
      for(const k of m.seats){
        const path=join(muster,'prior',j+'-'+k)
        if(!existsSync(join(path,'episode.json')))continue
        const before=join(tempo,String(j))
        const cases={baseline:get(before,'control'),tempo:get(before,'seat-'+k),muster:get(path,'episode')}
        eq(cases.muster.meta.weights,cases.tempo.meta.model)
        const entry={j,k}
        for(const [name,item] of Object.entries(cases)){
          eq([item.meta.j,item.meta.seed,item.meta.map],[j,681926+j,digest(m)])
          entry[name]=examine(rt.M,m,k,item.data)
        }
        save(out,j+'-'+k,entry)
        rows.push(entry)
      }
    }
    const totals=Object.fromEntries(['baseline','tempo','muster'].map(k=>[k,total(rows.map(t=>t[k]))]))
    if(rows.length===9)save(out,'summary',{totals,rows})
    console.log(JSON.stringify(totals))
  }finally{rt.close()}
}
if(import.meta.main)report()
