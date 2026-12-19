// Offline outcome labels only. Neither the opposing command stream nor
// the result of a battle is accessible to any live policy.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

export function encounter(M,src,data){
  const {row:{config,seat}}=src.proof,g=open(config)
  try{
    const commanders=g.s.units.filter(u=>u.type==='leader').map(u=>u.id)
    assert.equal(commanders.length,config.sides)
    const chief=g.s.units.find(u=>!u.side&&u.type==='leader').id
    // The engine rotates the active army to side zero. Resolve the actual
    // commander's id when its physical seat first owns the turn.
    let own=seat===g.side?chief:null
    assert.equal(data.combat,g.s.rng=g.s.rng>>>0)
    assert.equal(data.terrain,digest(M.mapOf(g.view()).tiles))
    assert.equal(data.hash,traceHash(data.trace))
    const result={first:null,out:null,in:null}
    let turn,prior,orphan=false
    const live=id=>g.s.units.find(t=>t.id===id&&t.hp>0)
    for(const [offset,[actor,round,a]] of data.trace.entries()){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      if(!turn){
        turn={actor,round,refills:0,horns:0}
        if(actor===seat){
          const v=M.v4Visible(g.view()),u=v.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
          if(u){
            own??=u.id
            assert.equal(u.id,own)
            const rivals=v.units.filter(t=>t.side&&t.hp>0&&!t.guard&&!t.z&&!t.transport)
            const gaps=rivals.map(t=>M.distance(u,t)-M.stats(t).mp-M.stats(t).reach)
            const pals=v.units.filter(t=>t!==u&&!t.side&&t.hp>0&&M.distance(t,u)===1)
            prior={round,visible:rivals.length,direct:gaps.filter(g=>g<=0).length,
              guards:pals.filter(t=>['line','armor'].includes(M.formation(t))).length,
              hp:u.hp,evade:M.evasion(v,u),cash:M.v11Orders.funds(v)}
            if(round===6)result.six=prior
          }
        }
      }
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[actor]++
      }
      if(a.kind==='use'){
        if(['elixir','tailwind'].includes(a.item))turn.refills++
        if(['skyhorn','hourglass'].includes(a.item))turn.horns++
      }
      if(a.kind==='attack'&&commanders.includes(a.target)){
        const key=actor===seat?'out':a.target===own?'in':'third'
        result.first??=key
        if(key!=='third'){
          const victim=live(a.target)
          assert.ok(victim)
          result[key]??={offset,round,actor,target:a.target,prior:prior??null,attacker:a.id,
            type:live(a.id).type,hp:victim.hp,gear:victim.gear??null,
            refills:turn.refills,same:0,hits:0,horns:0,killed:false}
          const e=result[key]
          if(e.actor===actor&&e.round===round&&e.target===a.target){
            e.hits++
            e.same+=Number(e.attacker===a.id)
            e.horns=turn.horns
          }
        }
      }
      g.act(a)
      for(const e of [result.out,result.in]){
        if(e&&e.actor===actor&&e.round===round&&!live(e.target))e.killed=true
      }
      if(a.kind==='end'||g.side!==actor){turn=null;orphan=false}
    }
    assert.deepEqual(g.result(),data.result)
    assert.ok(own)
    return result
  }finally{g.dispose()}
}

export function describe(rows){
  const group=xs=>[xs.filter(t=>t.win).length,xs.length]
  const pair=(xs,f)=>[group(xs.filter(f)),group(xs.filter(t=>!f(t)))]
  const inbound=rows.filter(t=>t.in),warn=inbound.filter(t=>t.in.prior)
  const outbound=rows.filter(t=>t.out),six=rows.filter(t=>t.six)
  return {all:group(rows),first:Object.fromEntries(['in','out','third',null].map(k=>[k,group(rows.filter(t=>t.first===k))])),
    outgoing:group(outbound),finish:pair(outbound,t=>t.out.killed),
    incoming:group(inbound),fatal:group(inbound.filter(t=>t.in.killed)),
    warning:pair(warn,t=>t.in.prior.direct>0),refills:pair(inbound,t=>t.in.refills>0),
    repeat:pair(inbound,t=>t.in.same>1),horns:pair(inbound,t=>t.in.horns>0),
    six:group(six),treasury:pair(six,t=>t.six.cash>=175),
    guard:pair(six,t=>t.six.guards>0),rush:group(outbound.filter(t=>t.out.round<=6))}
}
