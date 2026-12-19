// Reconstruct every public end-of-turn view from a single physical
// self-play. The live proposal receives neither actions nor future labels.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {inspect,indices} from './mistvale-evolution-sentinel-arena-control.mjs'

export function walk(M,g,base,choose){
  const seats=base.result.commands.map(()=>({checked:[],remnant:[],offer:null}))
  const seen=new Set()
  const view=()=>{const v=g.view();v.config.seed=0;return v}
  let orphan=false
  for(const [offset,[k,round,order]] of base.trace.entries()){
    assert.equal(g.s.phase,'playing','Commands after terminal')
    assert.equal(g.side,k)
    assert.equal(g.s.round,round)
    if(!seen.has(k)){M.wildUnits(view());seen.add(k)}
    if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
      orphan=true
      g.remnantTurns[k]++
    }
    if(order.kind==='end'){
      const seat=seats[k]
      if(orphan)seat.remnant.push(offset)
      else if(!seat.offer){
        const v=view()
        const proposed=choose(v)
        seat.checked.push(offset)
        if(proposed){
          const {action,x}=proposed
          assert.equal(action.kind,'move')
          assert.ok(v.units.some(u=>!u.side&&u.type==='leader'&&u.id===action.id&&u.hp>0))
          assert.ok(M.moves(v,action.id,false).some(t=>t.x===action.x&&t.y===action.y&&
            (t.z??0)===(action.z??0)),'Unreachable lord destination')
          assert.ok(Array.isArray(x)&&x.length&&x.every(Number.isFinite))
          seat.offer={...proposed,offset,round,original:order}
        }
      }
    }
    g.act(order)
    if(order.kind==='end'||g.side!==k)orphan=false
  }
  assert.notEqual(g.s.phase,'playing','Incomplete shared game')
  assert.deepEqual(g.result(),base.result)
  return seats
}
export function scan(M,proof,base,choose){
  inspect(proof,base)
  assert.deepEqual(base.events,[])
  const g=open(proof.row.config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
    return walk(M,g,base,choose)
  }finally{g.dispose()}
}

// Physical audit seats are selected solely by intervention eligibility,
// player count and fixed task order. Never inspect outcomes to choose one.
export function route(items){
  const selected=new Set()
  return items.map(({index,task:{players},observation:{offer}})=>{
    if(offer)return 'changed'
    const stratum=index+'/'+players
    if(selected.has(stratum))return 'reused'
    selected.add(stratum)
    return 'audit'
  })
}

export function pair(proof,base,observation,mode,trial){
  const {i,seat,config,terrain}=proof.row
  const shared=inspect(proof,base),{checked,remnant,offer}=observation
  assert.ok(['changed','audit','reused'].includes(mode))
  assert.equal(mode==='changed',!!offer)
  assert.equal(mode==='reused',!trial)
  const ends=base.trace.flatMap(([k,,a],j)=>k===seat&&a.kind==='end'&&
    (!offer||j<=offer.offset)?[j]:[])
  const valid=[...checked,...remnant.filter(j=>!offer||j<=offer.offset)].sort((a,b)=>a-b)
  assert.deepEqual(valid,ends)
  const sentinel=trial?inspect(proof,trial):shared
  if(trial)assert.equal(trial.combat,base.combat)
  let change=null
  if(offer){
    const {offset,round,action,original,x}=offer
    assert.equal(checked.at(-1),offset)
    assert.deepEqual(base.trace[offset],[seat,round,original])
    assert.equal(original.kind,'end')
    assert.equal(action.kind,'move')
    assert.equal(trial.events.length,1)
    const e=trial.events[0]
    assert.equal(e.stage,'sentinel')
    assert.equal(e.opening,true)
    for(const k of ['offset','round','action','original','x'])assert.deepEqual(e[k],offer[k])
    for(const k of ['risk','gain'])if(Object.hasOwn(offer,k)){
      assert.ok(Number.isFinite(offer[k]))
      assert.equal(e[k],offer[k])
    }
    const prefix=traceHash(base.trace.slice(0,offset))
    assert.equal(traceHash(trial.trace.slice(0,offset)),prefix,'Changed control prefix')
    assert.notEqual(sentinel.hash,shared.hash)
    const next=trial.trace[offset+1]
    if(next)assert.deepEqual([next[0],next[1],next[2].kind],[seat,round,'end'])
    change={offset,round,prefix,action,x:digest(x),ended:!!next,risk:e.risk??null,gain:e.gain??null}
  }else if(trial){
    assert.deepEqual(trial.events,[])
    assert.deepEqual(trial.result,base.result)
    assert.deepEqual(trial.trace,base.trace)
    assert.deepEqual(sentinel,shared)
  }
  return {i,seat,players:config.races.length,terrain,combat:base.combat,
    mode,checked:checked.length,remnant:remnant.length,change,results:{shared,sentinel}}
}
export function totals(rows,blocks=indices){
  const groups=Map.groupBy(rows,r=>r.i)
  assert.equal(groups.size,36*blocks.length)
  assert.equal(rows.length,108*blocks.length)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,groups.size)
  const played=rows.filter(r=>r.mode!=='reused')
  assert.equal(new Set(played.map(t=>t.link)).size,played.length)
  for(const [i,list] of groups){
    const a=list[0]
    assert.ok(blocks.includes(Math.floor(i/36)))
    assert.equal(a.players,2+i%3)
    assert.equal(list.length,a.players)
    assert.ok(list.every(t=>t.index===Math.floor(i/36)&&t.combat===a.combat&&
      t.terrain===a.terrain&&t.scan===a.scan&&t.controlLink===a.controlLink&&
      t.results.shared.hash===a.results.shared.hash))
    assert.ok(list.filter(t=>t.results.shared.win).length<=1)
  }
  const result=report(rows,['shared','sentinel'])
  const changed=rows.filter(t=>t.change)
  assert.equal(result.all.pairs.sentinelVsShared.changed,changed.length)
  const ids=f=>changed.filter(t=>f(t.results)).map(t=>t.i+'/'+t.seat)
  return {hash:digest(rows),controls:groups.size,seats:rows.length,played:played.length,
    checked:rows.reduce((n,r)=>n+r.checked,0),remnant:rows.reduce((n,r)=>n+r.remnant,0),
    changed:changed.length,changedMaps:new Set(changed.map(r=>r.i)).size,
    audit:played.filter(r=>r.mode==='audit').map(t=>t.i+'/'+t.seat),reused:rows.length-played.length,
    gained:ids(t=>t.sentinel.win&&!t.shared.win),lost:ids(t=>!t.sentinel.win&&t.shared.win),result}
}
