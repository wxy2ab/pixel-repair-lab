import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {menu,driver,identity,score,phases} from './mistvale-evolution-lineage-policy.mjs'

// Rank only finished games, retaining older witnesses on ties. Losses
// determine starting points, never a bound on what their descendants can do.
export function better(a,b){
  if(!a)return b
  const r=a.actual,s=b.actual
  if(r.result.win!==s.result.win)return s.result.win?b:a
  if(!s.result.win){
    if(s.rank!==r.rank)return s.rank<r.rank?b:a
    if(s.survived!==r.survived)return s.survived>r.survived?b:a
    return a
  }
  if(s.result.rounds!==r.result.rounds)return s.result.rounds<r.result.rounds?b:a
  if(s.result.losses!==r.result.losses)return s.result.losses<r.result.losses?b:a
  return b.data.events.length<a.data.events.length?b:a
}
export function ancestor(all,stage){
  const root=all.filter(t=>t.initial)
  if(!stage)return root.reduce(better,null)
  // Preserve a continuation even if its immediate ancestor finished last.
  return all.at(-1)
}
export function program(parent,offset,round,action){
  return [...parent.events.filter(e=>e.offset<offset).map(e=>({round:e.round,action:e.action})),
    {round,action}]
}
export function select(sites,stage,prior){
  const phase=phases[stage%phases.length]
  const target=stage===0?3:prior+(phase==='squad'?2:3)
  const pool=sites.flatMap(p=>p.menu.map(t=>{
    const merit=score(t,phase)-Math.abs(p.round-target)*(phase==='growth'?4:2.5)
    return {offset:p.offset,round:p.round,phase,merit,choice:t,extends:p.round>prior}
  }))
  pool.sort((a,b)=>Number(b.extends)-Number(a.extends)||b.merit-a.merit||a.offset-b.offset)
  if(!pool.length)return null
  const [winner]=pool
  return {...winner,alternatives:pool.length,top:pool.slice(0,4).map(t=>
    ({round:t.round,offset:t.offset,action:t.choice.action,score:t.merit}))}
}
export function fork(M,job,all,stage){
  const parent=ancestor(all,stage)
  assert.ok(parent)
  const {proof:{row:{config,seat}}}=job
  const {trace,events}=parent.data
  const prior=parent.edit?.round??1
  const horizon=Math.max(7,prior+6)
  const game=open(config)
  const sites=[]
  try{
    assert.equal(game.s.rng>>>0,job.base.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),job.base.terrain)
    // Carve out every branch we have already seen on this exact prefix.
    // A duplicate next action at a new state is still a distinct branch.
    let active=[job.base,...all.map(t=>t.data)]
    let previous=null
    for(const [offset,[k,round,action]] of trace.entries()){
      if(round>horizon)break
      assert.equal(game.side,k)
      assert.equal(game.s.round,round)
      if(k===seat&&round!==previous){
        previous=round
        const v=game.view()
        v.config.seed=0
        if(v.units.some(u=>!u.side&&u.type==='leader')){
          const known=new Set(active.map(d=>d.trace[offset]?.[2]).filter(Boolean).map(identity))
          const valid=menu(M,v).filter(t=>!known.has(identity(t.action)))
          if(valid.length)sites.push({offset,round,menu:valid})
        }
      }
      game.act(action)
      active=active.filter(d=>isDeepStrictEqual(d.trace[offset],trace[offset]))
    }
  }finally{game.dispose()}
  const edit=select(sites,stage,prior)
  if(!edit)return null
  const plan=program({events},edit.offset,edit.round,edit.choice.action)
  return {...edit,prior,parent:parent.link,plan}
}

export function review(job,all,stage,edit,data){
  const parent=ancestor(all,stage),{seat}=job.proof.row
  assert.equal(parent.link,edit.parent)
  assert.equal(edit.phase,phases[stage%phases.length])
  const result=check(job,data)
  const {offset,round,choice}=edit
  assert.deepEqual(parent.data.trace[offset].slice(0,2),[seat,round])
  assert.deepEqual(data.trace.slice(0,offset),parent.data.trace.slice(0,offset))
  assert.notDeepEqual(parent.data.trace[offset][2],choice.action)
  assert.deepEqual(data.trace[offset],[seat,round,choice.action])
  assert.deepEqual(edit.plan,program(parent.data,offset,round,choice.action))
  assert.deepEqual(data.events.map(({round,action})=>({round,action})),edit.plan)
  assert.equal(data.events.at(-1).offset,offset)
  for(const e of data.events){
    assert.equal(e.gold-e.bill.gold,e.reserve)
    assert.ok(e.reserve>=0)
    for(const [k,n] of Object.entries(e.bill))if(k!=='gold')assert.ok(n<=e.stock[k])
  }
  for(const k of ['action','bill','stock','gold','reserve'])assert.deepEqual(data.events.at(-1)[k],choice[k])
  for(const d of [job.base,...all.map(t=>t.data)])assert.notEqual(result.hash,d.hash)
  return outcome(data,seat)
}
export function play(M,job,edit){
  return match(M,job.proof,ctx=>driver(M,ctx,edit.plan))
}
