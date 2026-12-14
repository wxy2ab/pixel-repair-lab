// One opportunity per unit on the side's next activation. Real damage,
// counter damage and repairs are converted to the recipient's effective
// health scale only after hit, mitigation and early exchange termination.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const clamp=p=>Math.max(0,Math.min(1,p))
  const leader=u=>u.type==='leader'
  function exchange(s,a,b,w){
    const odds=M.forecast(s,a,b,w)
    const {attacker,defender}=odds
    // Only omit the full HP distribution when neither side can ever
    // cancel one of the remaining strikes, even with perfect impacts.
    if(M.maxHit(attacker)*attacker.strikes<b.hp&&
        (!defender||M.maxHit(defender)*defender.strikes<a.hp))
      return {dealt:M.expected(attacker),taken:M.expected(defender)}
    return M.exchangeOdds(a,b,odds)
  }
  function spell({expected,killChance},v){
    // Each recipient's preview already includes the miss branch, impact
    // chances and HP cap. Only resolve whether a lethal hit spends a plume.
    return v.gear==='phoenix'?{dealt:expected,enemyRevive:killChance}:{dealt:expected,kill:killChance}
  }

  function ehpThreat(s,side,{map,turns,own,foes,armor}){
    const result={dealt:0,taken:0,healed:0,kill:0,loss:0,healedByUnit:{},
      byTargetSide:s.gold.map(()=>0),killBySide:s.gold.map(()=>0)}
    if(!own.length||turns<=0||s.phase!=='playing')return result
    const active=s.side===side,round=s.round+Number(side<s.side)
    // Do not copy a save or its private random streams into the preview.
    const view=Object.create(s,{side:{value:side},round:{value:round},units:{value:s.units.slice()}})
    const indices=new Map(view.units.map((v,i)=>[v.id,i]))
    const occupied=new Set(s.units.map(M.villageKey))
    for(const p of M.wildUnits?.(s)??[])if(!s.fog||M.explored(s,p))occupied.add(M.villageKey(p))
    const rows=s.fog?map.layers.map((layer,z)=>layer.tiles.map((line,y)=>
      Array.from(line,(tile,x)=>M.explored(s,{x,y,z})?tile:'m').join(''))):null
    // Keep the chance of surviving and the conditional mean health of
    // survivors. Subsequent attacks cannot hit an already dead target.
    const injuries=new Map()
    const actual=v=>view.units[indices.get(v.id)]
    function hit(v,odds){
      const alive=injuries.get(v.id)??1
      const target=actual(v)
      const amount=Math.min(target.hp,odds.dealt)
      const fatal=clamp(odds.kill??0)
      const revive=clamp(odds.enemyRevive??0)
      return {v,amount,alive,fatal,revive,dealt:alive*amount*armor(v).factor,
        kill:leader(v)?alive*fatal:0}
    }
    function commit(h){
      const {v,amount,alive,fatal,revive,dealt,kill}=h
      const target=actual(v)
      const next=alive*(1-fatal)
      injuries.set(v.id,next)
      result.dealt+=dealt
      result.byTargetSide[v.side]+=dealt
      // A commander can die at most once, across all focus-fire branches.
      result.killBySide[v.side]=clamp(result.killBySide[v.side]+kill)
      const extra=revive?revive*Math.ceil(M.stats(target).hp/2):0
      const hp=next<1e-8?0:Math.max(0,(target.hp-amount+extra)/(1-fatal))
      view.units[indices.get(v.id)]={...target,hp:Math.min(target.hp+extra,hp),
        gear:revive>0?undefined:target.gear}
    }
    function heal(v,amount){
      const target=actual(v)
      const raw=Math.min(amount,Math.max(0,M.stats(target).hp-target.hp))
      return {v,raw,healed:raw*armor(v).factor}
    }

    for(const source of own){
      if(source.hp<=0||active&&source.acted)continue
      const index=indices.get(source.id)
      const current=actual(source),rank=M.stats(current)
      const u=active?current:{...current,mp:rank.mp,acted:false,
        sp:Math.min(M.skillCap(current),M.skillPoints(current)+M.skillRegen(view,current))}
      const skills=M.abilities(u).map(id=>M.skills[id]).filter(k=>
        (k.kind==='attack'||k.kind==='heal'||k.art==='herro')&&k.spCost<=M.skillPoints(u))
      const limit=u.mp+skills.reduce((range,k)=>Math.max(range,k.reach),rank.reach)
      const splashHeal=skills.some(k=>k.art==='nalia')
      let best=0,pick
      function consider(a,damage,heals,taken=0,loss=0){
        const dealt=damage.reduce((n,h)=>n+h.dealt,0)
        const killed=damage.reduce((n,h)=>n+h.kill,0)
        const healed=heals.reduce((n,h)=>n+h.healed,0)
        // Lethal risk affects choice, not the returned HP accounting.
        const net=dealt+healed-taken+65*(killed-loss)
        if(net>best){
          best=net
          pick={a,damage,heals,taken,loss}
        }
      }
      function examine(v,friendly){
        const target=actual(v)
        if(!target?.hp||v.id===u.id)return
        const d=M.distance(u,target)
        if(d>limit||friendly&&!splashHeal&&target.hp>=M.stats(target).hp)return
        let last=-1,a
        function approach(reach){
          if(d>u.mp+reach)return
          if(reach===last)return a
          last=reach
          a=M.ehpPost(view,map,u,target,u.mp,reach,occupied,rows?.[u.z??0])
          // Include the new position in pincer, aura and skill checks.
          view.units[index]=a??u
          return a
        }
        if(!friendly)for(const w of rank.attacks){
          if(!approach(w.reach))continue
          const odds=exchange(view,a,target,w),impact=hit(v,odds)
          consider(a,[impact],[],impact.alive*odds.taken*armor(source).factor,
            leader(source)?impact.alive*clamp(odds.loss??0):0)
        }
        for(const k of skills){
          if(friendly===k.enemy||!approach(k.reach))continue
          const p=M.skillPreview(view,u.id,k.id,v.id)
          if(!p)continue
          const damage=[],heals=[]
          function effect(recipient,e){
            if(e.damage)damage.push(hit(recipient,spell(e,actual(recipient))))
            if(e.amount)heals.push(heal(recipient,e.amount))
          }
          effect(v,p)
          for(const e of p.extra??[]){
            const recipient=(friendly?own:foes).find(v=>v.id===e.id)
            if(recipient)effect(recipient,e)
          }
          consider(a,damage,heals,(p.selfCost??0)*armor(source).factor)
        }
      }
      for(const v of foes)examine(v,false)
      if(skills.some(k=>!k.enemy))for(const v of own)examine(v,true)
      view.units[index]=pick?.a??u
      if(!pick)continue
      occupied.delete(M.villageKey(source))
      occupied.add(M.villageKey(pick.a))
      for(const h of pick.damage)commit(h)
      for(const h of pick.heals){
        result.healed+=h.healed
        result.healedByUnit[h.v.id]=(result.healedByUnit[h.v.id]??0)+h.healed
        const v=actual(h.v)
        view.units[indices.get(v.id)]={...v,hp:v.hp+h.raw}
      }
      result.taken+=pick.taken
      result.loss=clamp(result.loss+pick.loss)
    }
    result.kill=1-result.killBySide.reduce((p,k)=>p*(1-k),1)
    return result
  }
  M.ehpThreat=ehpThreat
})()
