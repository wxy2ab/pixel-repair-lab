// Offline search of a completed loss only. A prior attack location
// tells us where to try, never how the other player must respond.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {pressure,infer} from './mistvale-evolution-pressure.mjs'
import {reposition} from './mistvale-evolution-pressure-policy.mjs'

const cell=u=>({x:u.x,y:u.y,z:u.z??0})
const live=(s,id)=>s.units.find(t=>t.id===id&&t.hp>0)
const front=(M,u)=>['armor','line'].includes(M.formation(u))
function rewind(M,job,game,step){
  const {row:{config}}=job.proof,g=open(config),seen=new Set()
  try{
    assert.equal(g.s.rng>>>0,job.base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),job.base.terrain)
    for(const [j,[k,r,a]] of game.trace.entries()){
      assert.equal(k,g.side)
      assert.equal(r,g.s.round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(step(g,j,k,r,a)===false)return
      g.act(structuredClone(a))
    }
    step(g,game.trace.length,null,null,null)
  }finally{g.dispose()}
}
// Count only primary attacks. The opportunity to protect must occur
// after the rear unit's original move and fire, before the turn ends.
export function tickets(M,job,game){
  const {seat}=job.proof.row,rows=[]
  let cohort=null,own=false
  function finish(s){
    if(!cohort)return
    for(const t of cohort.values()){
      if(!t.hits)continue
      const lost=+!live(s,t.id)
      rows.push({...t,lost,priority:2*lost+Math.min(3,t.hits)+.6*t.fired+.5*t.hero+.3*t.rear-.04*t.round})
    }
    cohort=null
  }
  rewind(M,job,game,(g,j,k,r,a)=>{
    const s=g.s
    if(k===null){finish(s);return}
    if(k===seat){
      if(!own){
        finish(s)
        if(!s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return
        cohort=new Map(s.units.filter(t=>!t.side&&t.hp>0&&!t.z&&!t.transport&&!t.guard&&t.type!=='leader')
          .map(t=>[t.id,{id:t.id,type:t.type,round:r,hero:+!!t.hero,rear:+!front(M,t),start:j,move:null,
            after:j,fired:0,hits:0,ranged:[],covered:0}]))
        own=true
      }
      const t=cohort?.get(a.id)
      if(!t)return
      if(a.kind==='move')t.move=j
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack')t.fired=1
      if(a.kind==='move'||a.kind==='attack'||a.kind==='skill')t.after=j+1
      return
    }
    own=false
    const t=cohort?.get(a.target)
    if(!t||!(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'))return
    t.hits++
    if(a.kind!=='attack')return
    const foe=live(s,a.id),victim=live(s,t.id)
    if(!foe||!victim||M.distance(foe,victim)<2||M.preview(s,a.id,t.id,a.attack).attacker.magic)return
    const guards=s.units.filter(u=>M.canScreen(foe,victim,u)).map(t=>t.id)
    if(guards.length)t.covered++
    t.ranged.push({id:foe.id,...cell(foe),guards})
  })
  return rows
}
export function interpose(M,s,t,model,original){
  const u=live(s,t.id)
  if(!u||u.side||u.z||!t.rear)return null
  const angles=t.ranged.filter(p=>!p.guards.length)
  const map=M.mapOf(s),d=M.distance
  let best=null
  for(const guard of s.units){
    if(guard.side||guard.id===u.id||guard.z||guard.acted||!guard.mp||guard.guard||guard.transport||
       guard.type==='leader'||guard.hp<=0||!front(M,guard)||d(guard,u)>guard.mp+1)continue
    for(const p of landings(M,s,guard.id,{root:true})){
      if(p.z||p.special||p.hold||d(p,u)!==1||(map.layers?.[0]??map).tiles[p.y][p.x]==='w')continue
      const action={kind:'move',id:guard.id,...cell(p)}
      if(original.kind==='move'&&guard.id===original.id&&!d(original,p))continue
      const next=place(s,guard.id,p),wall=live(next,guard.id)
      const count=angles.filter(a=>M.canScreen(a,u,wall)).length
      if(!count)continue
      const rows=pressure(M,next),rear=rows.find(v=>v.id===u.id),blocker=rows.find(v=>v.id===guard.id)
      if(!rear||!blocker)continue
      const risk=infer(model,rear.x),cost=infer(model,blocker.x)
      const score=t.priority+count+.6*risk.target-.45*cost.lost+.15*blocker.x.health+
        .03*blocker.x.recover+.002*blocker.x.evasion
      if(!best||score>best.score)best={score,action,count,risk,cost,guard:guard.type}
    }
  }
  return best
}
export function plans(M,job,game,model,after=-1){
  const {seat}=job.proof.row,rows=tickets(M,job,game)
  const sites=new Map()
  for(const t of rows){
    if(t.round>32||t.round<3)continue
    for(const [type,j] of [['interpose',t.after],['divert',t.move]]){
      if(j===null||j<=after||game.trace[j]?.[0]!==seat||game.trace[j]?.[1]!==t.round)continue
      if(type==='interpose'&&(!t.rear||t.covered===t.ranged.length))continue
      if(!sites.has(j))sites.set(j,[])
      sites.get(j).push({t,type})
    }
  }
  const queue=[]
  const end=Math.max(-1,...sites.keys())
  rewind(M,job,game,(g,offset,k,r,original)=>{
    if(offset>end)return false
    if(!sites.has(offset))return
    const v=g.view()
    v.config.seed=0
    const s=M.v4Visible(v)
    if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return
    for(const {t,type} of sites.get(offset)){
      const pick=type==='interpose'?interpose(M,s,t,model,original):reposition(M,v,original,model,{used:0})
      if(!pick)continue
      const score=type==='interpose'?pick.score:t.priority+pick.gain.value
      queue.push({...pick,score,stage:type,offset,original,round:r,target:t})
    }
  })
  queue.sort((a,b)=>b.score-a.score||a.offset-b.offset)
  return {rows,queue}
}
// Recreate the parent's driver state and every previously chosen edit.
// No forced opposing commands and no changes to MP, visibility or RNG.
export function rerun(M,job,parent,edit){
  const {seat}=job.proof.row
  const script=[...(parent.events??[]).filter(e=>e.offset<edit.offset),edit]
  let cursor=0,step=0
  const at=script.map(t=>parent.trace.slice(0,t.offset).filter(([k])=>k===seat).length)
  const data=match(M,job.proof,ctx=>initial=>{
    let driver=ctx.fallback(initial)
    return {next(v=initial){
      driver??=ctx.fallback(v)
      const original=driver.next(v)
      if(step++!==at[cursor])return original
      const pick=script[cursor++]
      assert.equal(pick.round,v.round)
      assert.ok(isDeepStrictEqual(original,pick.original))
      driver=null
      const {round,action,stage}=pick
      ctx.notify({round,action,stage,original})
      return action
    }}
  })
  assert.equal(script.length,cursor)
  verify(job,parent,edit,data)
  return data
}
export function verify(job,parent,edit,data){
  const {seat}=job.proof.row
  check(job,data)
  assert.deepEqual(parent.trace[edit.offset],[seat,edit.round,edit.original])
  assert.notDeepEqual(edit.action,edit.original)
  assert.deepEqual(parent.trace.slice(0,edit.offset),data.trace.slice(0,edit.offset))
  assert.deepEqual(data.trace[edit.offset],[seat,edit.round,edit.action])
  assert.equal(data.events.at(-1).offset,edit.offset)
  return outcome(data,seat)
}
