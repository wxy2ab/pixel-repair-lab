// Controller sees only the public board. The offline caller has a separate
// pass over the *previous* game to decide when to try each alternative.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {position,override,price} from './mistvale-evolution-inlet-revisit-policy.mjs'

export const methods=['finish','cover','advance','rotate']
function defend(P,s,{own,foes,chief}){
  const field=publicField(P,s)
  const canHit=(v,p)=>P.distance(v,p)<=P.stats(v).reach+P.stats(v).mp
  let best
  for(const u of own){
    if(u.acted||u===chief||!u.mp||u.hp>.7*P.stats(u).hp||!foes.some(v=>canHit(v,u)))continue
    if(chief&&P.distance(u,chief)===1&&foes.some(v=>P.canScreen(v,chief,u)))continue
    const value=p=>{
      const support=own.filter(a=>a!==u&&P.distance(a,p)===1)
      const heals=support.some(a=>P.stats(a).heal>0)
      const shield=support.some(a=>['armor','line'].includes(P.formation(a)))
      const danger=foes.filter(v=>canHit(v,p))
      return 6*heals+4*shield+.13*P.evasion(s,{...u,x:p.x,y:p.y})-5*danger.length-
        3*danger.filter(v=>P.distance(v,p)<=P.stats(v).reach).length
    }
    const here=value(u)
    for(const p of landings(P,s,u.id,{root:true})){
      if(p.z||p.hold||p.special||!field.safe(p))continue
      const score=value(p)-here-.45*p.cost
      if(score>=5&&(!best||score>best.score))best={score,action:P.v11Orders.move(u,p)}
    }
  }
  return best?.action
}
function finish(P,s,{own,foes,chief}){
  let best
  for(const t of foes)for(const u of own){
    if(u===chief||u.acted||P.distance(t,u)>P.stats(u).reach)continue
    for(const [attack] of P.stats(u).attacks.entries()){
      const p=P.preview(s,u.id,t.id,attack)
      if(!p)continue
      const f=P.exchangeOdds(u,t,p)
      const score=price(f,t)+12*f.kill+14*(t.type==='leader')
      if(f.loss>.08||score<5||best&&score<=best.score)continue
      best={score,action:{kind:'attack',id:u.id,target:t.id,attack}}
    }
  }
  return best?.action
}
function tactic(M,ctx,base,method){
  if(!methods.includes(method))throw Error('Unknown tactic')
  if(method==='rotate'||method==='advance')return override(M,ctx,base,method)
  const P=masked(visible(M))
  return live=>{
    let driver,n=0
    return {next(v=live){
      if(!driver&&n++<(method==='cover'?1:3)){
        const s=P.v4Visible(v)
        const action=(method==='cover'?defend:finish)(P,s,position(P,s))
        if(action){
          ctx.notify({stage:'polish',why:method,round:v.round,action})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function revised(build,edits){
  const rules=new Map(edits.map(t=>[t.round,t.method]))
  assert.equal(rules.size,edits.length)
  return (M,ctx,base,record)=>{
    const original=build(M,ctx,base,record)
    return live=>rules.has(live.round)?tactic(M,ctx,original,rules.get(live.round))(live):original(live)
  }
}
// Scan past losses, never the outcome of a proposed branch. Dry-run only
// the very first action using an inert fallback so no AI memory changes.
export function options(M,mask,map,seat,data,edits){
  const game=open(map.config),points=[],P=masked(visible(M))
  try{
    assert.equal(game.s.rng=game.s.rng>>>0,data.combat)
    let prior,point
    for(const [offset,[k,round,was]] of data.trace.entries()){
      assert.deepEqual([game.side,game.s.round],[k,round])
      if(k===seat&&round!==prior){
        if(point)point.loss=game.result().losses[seat]-point.start
        prior=round
        point=null
        if(round>=5&&!edits.some(t=>t.round===round)){
          const live=game.view()
          live.config.seed=0
          const probe=mask.wrap(v=>({next(){
            const s=P.v4Visible(v),{x,chief}=position(P,s)
            if(!chief||!x.targets&&!x.outnumbered)return
            const choices=[]
            for(const method of methods){
              if(method==='rotate'&&!x.pairs)continue
              const a=tactic(M,{notify(){}},()=>({next(){}}),method)(v).next(v)
              if(a&&JSON.stringify(a)!==JSON.stringify(was))choices.push({method,action:a})
            }
            if(choices.length)return {round,offset,was,choices,x}
          }}))
          point=probe(live).next(live)
          if(point){point.start=game.result().losses[seat];points.push(point)}
        }
      }
      assert.ok(game.act(was))
    }
    if(point)point.loss=game.result().losses[seat]-point.start
    assert.deepEqual([game.winner,game.result().losses,game.s.round],[seat,data.result.losses,data.result.rounds])
    return points
  }finally{game.dispose()}
}
