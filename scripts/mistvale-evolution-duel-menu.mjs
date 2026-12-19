// Pure menu for one actor. In the browser enclose with matrix,
// evaluateMatrix and roleEffect. Algorithms below never simulate a random hit.
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'
import {roleEffect} from './mistvale-evolution-role-effects.mjs'

export function duelMenu(M,live,original){
  if(live?.phase!=='playing'||live.side!==0||
      !['attack','skill'].includes(original?.kind))return []
  const status=k=>k==='buff'||k==='debuff'
  if(original.kind==='skill'&&!status(M.skills[original.skill]?.kind))return []
  const s=M.v4Visible(live),id=original.id
  const visible=t=>!s.fog||M.explored(s,t)
  const units=s.units.filter(t=>visible(t)&&t.hp>0)
  const u=units.find(t=>t.id===id),target=units.find(t=>t.id===original.target)
  if(!u||u.side||u.acted||u.guard||!target||u===target)return []
  const weapons=M.stats(u).attacks
  const index=original.attack===undefined?weapons.findIndex(w=>w.reach>=M.distance(u,target)):original.attack
  if(original.kind==='attack'&&(!target.side||!Number.isInteger(index)||!weapons[index]))return []
  const frame=matrix(M,s),byId=new Map(units.map(t=>[t.id,t]))
  // Remove one action without erasing the actor's passive protection,
  // aura, occupied cell or ability to counter. All options pay this once.
  const spent={...frame,pairs:frame.pairs.map(p=>p.a===id?
    {...p,forward:{...p.forward,legal:false}}:p)}
  const before=evaluateMatrix(frame),rest=evaluateMatrix(spent)
  const cost=rest.score-before.score
  const lord=t=>t?.type==='leader'?1:0
  const sp=M.skillPoints(u),out=[]
  const positive=n=>Math.max(0,n)
  const key=(a,b)=>a+'/'+b
  const old=new Map(spent.pairs.map(p=>[key(p.a,p.b),p]))
  function add(action,v,extra){
    const same=action.kind===original.kind&&action.target===original.target&&
      (action.kind==='attack'?action.attack===index:action.skill===original.skill)
    const attack=+(action.kind==='attack'),kind=M.skills[action.skill]?.kind
    const f={attack,buff:+(kind==='buff'),debuff:+(kind==='debuff'),
      selfLord:lord(u),selfHero:+!!u.hero,selfHp:u.hp,selfSP:sp,
      targetLord:lord(v),targetHero:+!!v.hero,targetHp:v.hp,targetMax:M.stats(v).hp,
      targetReady:+!v.acted,distance:M.distance(u,v),targetGear:+!!v.gear,
      offense:before.features.offense,danger:before.features.danger,cost,
      dealt:0,taken:0,kill:0,loss:0,revive:0,enemyRevive:0,first:0,counter:0,
      support:0,follow:0,prevented:0,gain:0,killGain:0,saved:0,lordGain:0,
      spCost:0,power:0,duration:0,affected:1,healed:0,cleansed:0,
      ...extra}
    // net uses HP only. The two alternative rankings add preferences
    // for removal of a key unit or for coordination and status duration.
    const net=f.cost+f.gain+f.healed
    const commit=f.kill*(14+58*f.targetLord+7*f.targetHero+3*f.targetGear)-
      f.loss*(14+70*f.selfLord+7*f.selfHero)+3*(f.enemyRevive-f.revive)
    const kill=net+commit+14*(f.killGain+f.saved)+45*f.lordGain
    const support=net+.2*commit+.4*f.prevented+8*(f.killGain+f.saved)+18*f.lordGain+
      (attack?0:.75*positive(f.gain)+1.5*Math.min(3,f.support)+
        .45*f.cleansed-.45*f.spCost+.3*Math.min(2,f.duration)*+(f.gain>0))
    const scores={net,kill,support}
    if(!Object.values(f).every(Number.isFinite)||!Object.values(scores).every(Number.isFinite))
      throw Error('Invalid duel menu inputs')
    const row={action:same?{...original}:action,original:same,features:f,scores}
    if(same)out.unshift(row)
    else out.push(row)
  }
  // The matrix chooses one best attack per pair, possibly a costly spell.
  // Inspect every ordinary weapon within each validated public firing ray.
  for(const p of frame.pairs){
    if(p.a!==id||!p.forward.legal)continue
    const v=byId.get(p.b)
    if(!v||!v.side)continue
    const without={...spent,pairs:spent.pairs.filter(t=>t.b!==v.id)}
    const removed=evaluateMatrix(without)
    const threat=positive(rest.features.danger-removed.features.danger)
    const danger=spent.pairs.filter(t=>t.b===v.id&&lord(byId.get(t.a))&&t.reverse.potential)
      .reduce((n,t)=>Math.max(n,t.reverse.kill),0)
    for(const [attack,w] of weapons.entries()){
      if(w.reach<p.distance)continue
      const fc=M.forecast(s,u,v,w),hit=M.exchangeOdds(u,v,fc)
      // Greedy one-use allied strikes can retarget after an expected hit.
      // Keep the HP budget on the original victim, no double-counted kills.
      const foes=spent.foes.map(b=>b.id===v.id?{...b,hp:positive(b.hp-hit.dealt)}:b)
      const next=evaluateMatrix({...spent,foes})
      const follow=Math.min(0,next.features.offense-rest.features.offense)
      const prevented=hit.kill*threat,gain=hit.dealt-hit.taken+follow+prevented
      add({kind:'attack',id,target:v.id,attack},v,{...hit,first:+!!fc.first,
        counter:+!!fc.defender,follow,prevented,gain,lordGain:hit.kill*danger,
        support:positive(p.forward.focus-1)})
    }
  }
  for(const skill of M.abilities(u)){
    const def=M.skills[skill]
    if(!def||!status(def.kind)||sp<def.spCost)continue
    for(const v of units){
      if(v===u||def.enemy!==!!v.side||M.distance(u,v)>def.reach)continue
      const action={kind:'skill',id,target:v.id,skill}
      const t=roleEffect(M,s,action)
      if(!t)continue
      // Track each ready beneficiary once, even if it can hit five enemies.
      // Only credit the marginal improvement, not existing kill odds.
      const allies=new Set()
      let killGain=0,saved=0,lordGain=0
      for(const p of t.after.matrix.pairs){
        const q=old.get(key(p.a,p.b))
        if(!q)continue
        if(p.forward.legal&&q.forward.legal){
          const lift=p.forward.kill-q.forward.kill
          if(lift>0||p.forward.net>q.forward.net+1e-8)allies.add(p.a)
          killGain=Math.max(killGain,lift)
          if(lord(byId.get(p.b)))lordGain=Math.max(lordGain,lift)
        }
        if(p.reverse.potential&&q.reverse.potential){
          const drop=q.reverse.kill-p.reverse.kill
          saved=Math.max(saved,drop)
          if(lord(byId.get(p.a)))lordGain=Math.max(lordGain,drop)
        }
      }
      add(action,v,{cost:t.cost.net,gain:t.gain.net,prevented:t.gain.prevented,
        support:allies.size,follow:t.gain.offense,killGain,saved,lordGain,
        spCost:t.spCost,power:t.power,duration:t.duration,affected:t.affected.length,
        healed:t.healed,cleansed:t.cleansed})
    }
  }
  return out[0]?.original?out:[]
}
