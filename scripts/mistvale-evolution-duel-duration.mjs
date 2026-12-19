// Retrospective labels only. Resolve the archived, already played commands
// on the real FFA board. Never give this information to a live controller.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'

const difference=(dealt=0,taken=0,kill=0,loss=0)=>({dealt,taken,net:dealt-taken,
  kill,loss,lethal:kill-loss})
const fields=Object.keys(difference())
const empty=()=>({count:0,...difference()})
const get=(s,id)=>s.units.find(u=>u.id===id)
function add(group,event){
  group.count++
  for(const k of fields)group[k]+=event[k]
}
function project(M,s,a,ownAttack){
  // Use exactly the archived attack index (or the normal engine default).
  // Both sides retain all their other effects, gear, auras and current HP.
  const preview=M.preview(s,a.id,a.target,a.attack)
  assert.ok(preview,'Cannot reproduce ordinary attack')
  const {dealt,taken,kill,loss}=M.exchangeOdds(get(s,a.id),get(s,a.target),preview)
  return ownAttack?difference(dealt,taken,kill,loss):difference(taken,dealt,loss,kill)
}
function removeStatus(s,active){
  const units=s.units.map(u=>{
    const e=active.get(u.id)
    if(!e)return u
    const v={...u,effects:u.effects.filter(t=>t!==e)}
    if(!v.effects.length)delete v.effects
    return v
  })
  return {...s,units}
}

export function duration(M,record,gameData,point,arm){
  const cast=point.options[arm]?.[0]
  if(cast?.kind!=='skill'||!['buff','debuff'].includes(M.skills[cast.skill]?.kind))return null
  const {base,proof:{row:{seat,config}}}=record
  const {offset,round}=point,{skill,id:caster,target}=cast
  terminal(base,seat)
  validate(base,seat,point,arm,gameData)
  const out={skill,caster,target,round,offset,affected:[],ends:[],skipped:0,
    immediate:empty(),later:empty(),total:empty(),events:[]}
  const game=open(structuredClone(config)),{s}=game
  const owner=u=>(game.side+u.side)%s.gold.length
  // The hot-seat adapter rotates relative side numbers and adjusts e.until
  // in place. Follow the exact generated status object, so that cleansing,
  // expiry, revival or a second cast of the same spell cannot extend it.
  const active=new Map()
  try{
    s.rng=s.rng>>>0
    assert.equal(s.rng,gameData.combat)
    assert.equal(digest(M.mapOf(s).tiles),gameData.terrain)
    let remnant=false
    for(const [j,[actor,n,a]] of gameData.trace.entries()){
      assert.equal(s.phase,'playing')
      assert.equal(game.side,actor)
      assert.equal(s.round,n)
      if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        game.remnantTurns[actor]++
      }
      let event
      if(a.kind==='attack'&&(active.has(a.id)||active.has(a.target))){
        const defender=owner(get(s,a.target)),ownAttack=actor===seat
        if(!ownAttack&&defender!==seat)out.skipped++
        else{
          const withStatus=project(M,s,a,ownAttack)
          const withoutStatus=project(M,removeStatus(s,active),a,ownAttack)
          const diff=key=>withStatus[key]-withoutStatus[key]
          event={offset:j,round:n,actor,defender,ownAttack,id:a.id,target:a.target,
            attack:a.attack??null,withStatus,withoutStatus,
            ...difference(diff('dealt'),diff('taken'),diff('kill'),diff('loss'))}
        }
      }
      const effects=game.act(structuredClone(a))
      if(a.kind==='end'||game.side!==actor)remnant=false
      if(event){
        const strikes=effects.filter(e=>e.kind==='strike'&&
          (e.id===a.id&&e.target===a.target||e.id===a.target&&e.target===a.id))
        assert.ok(strikes.length,'Missing exchange in played trace')
        event.counter=strikes.some(t=>t.id===a.target)
        out.events.push(event)
        add(n===round?out.immediate:out.later,event)
        add(out.total,event)
      }
      if(j===offset){
        for(const e of effects){
          if(e.kind!=='skill'||e.id!==caster||e.skill!==skill)continue
          const u=get(s,e.target)
          const status=u?.effects?.find(t=>t.skill===skill&&t.source===caster)
          if(status)active.set(e.target,status)
        }
        assert.ok(active.has(target),'Cast did not apply the recorded status')
        out.affected=[...active.keys()]
      }
      for(const [id,status] of active){
        const u=get(s,id)
        // Same expiry rule as skillTurn, evaluated AFTER physical rotation.
        const expired=u&&(s.round>status.until||s.round===status.until&&s.side>=u.side)
        const reason=!u||u.hp<=0?'gone':expired?'expired':!u.effects?.includes(status)?'removed':
          s.phase!=='playing'?'terminal':null
        if(!reason)continue
        out.ends.push({id,reason,offset:j,round:s.round,seat:game.side})
        active.delete(id)
      }
    }
    assert.notEqual(s.phase,'playing')
    assert.deepEqual(game.result(),gameData.result)
    return out
  }finally{game.dispose()}
}
