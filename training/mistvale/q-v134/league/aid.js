// Resolve opening support before the controller queues a move and its shot.
// Spending a cast costs the entire attack, including any move to a firing lane.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d}=M
  const lord=u=>u.type==='leader'
  const ready=u=>u.hp>0&&!u.acted&&!u.guard
  M.v134Aid=live=>{
    if(live.phase!=='playing'||live.side||live.skillCasts>=2)return
    const s=M.v4Visible(live),own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side)
    const chief=own.find(lord)
    if(!chief)return
    const ranks=new Map(s.units.map(u=>[u,stats(u)]))
    const threat=u=>foes.filter(v=>d(v,u)<=ranks.get(v).mp+ranks.get(v).reach)
    const shots=u=>foes.filter(v=>d(u,v)<=ranks.get(u).reach+(lord(u)?0:u.mp))
    const hit=(u,v)=>M.inReach(s,u,v,ranks.get(u).reach)
    let top=3,pick
    for(const caster of own){
      if(!ready(caster)||M.skillPoints(caster)<2)continue
      const r=ranks.get(caster),spells=M.abilities(caster).filter(k=>M.skillCost(k)<=M.skillPoints(caster))
      if(!spells.length)continue
      const opportunities=shots(caster)
      let cost=lord(caster)?0:opportunities.length?Math.max(...r.attacks.map(w=>w.damage*w.strikes))*.53:4
      for(const v of opportunities){
        if(!hit(caster,v))continue
        for(const w of r.attacks)if(d(caster,v)<=w.reach){
          const f=M.forecast(s,caster,v,w)
          const dealt=M.expected(f.attacker)
          cost=Math.max(cost,(Math.min(v.hp,dealt)+(dealt>=v.hp?13:0))*(lord(v)?2:1)-.55*M.expected(f.defender))
        }
      }
      for(const k of spells){
        const skill=M.skills[k]
        for(const u of skill.enemy?foes:own){
          if(caster===u||d(caster,u)>skill.reach)continue
          const p=M.skillPreview(s,caster.id,k,u.id)
          if(!p)continue
          let score=0
          if(skill.kind==='heal'){
            const danger=threat(u)
            score=p.amount+(p.cleanses??0)*6+(p.extra??[]).reduce((n,t)=>n+t.amount,0)-(p.selfCost??0)
            if(lord(u))score*=danger.length?2.6:1.35
            if(danger.length&&u.hp<=16)score+=7
          }else if(skill.kind==='attack'){
            score=p.expected+(lord(u)?68:20)*p.killChance+
              (p.extra??[]).reduce((n,t)=>n+t.expected+18*t.killChance,0)
          }else if(skill.kind==='debuff'){
            // Mark or break armor only if allies are ready to exploit it.
            const fire=own.filter(v=>v!==caster&&ready(v)&&d(v,u)<=ranks.get(v).reach+(lord(v)?0:v.mp))
            if(!fire.length||u.hp<23)continue
            const setup=['guard','evade','physicalDefense','magicDefense'].includes(skill.stat)
            if(setup&&fire.length>=2)score=Math.min(5,fire.length)*Math.min(5,Math.abs(skill.power)*.23)*(lord(u)?1.8:1)
            else if(!setup&&hit(u,chief))score=7
          }else if(skill.kind==='buff'){
            if(['guard','evade','physicalDefense','magicDefense'].includes(skill.stat)){
              const danger=threat(u).length
              if(!danger)continue
              score=Math.min(danger,3)*Math.min(6,skill.power*.30)*(lord(u)?2:1)
            }else{
              if(!ready(u))continue
              const rank=ranks.get(u)
              for(const v of shots(u)){
                if(v.hp<12)continue
                const value=Math.max(...rank.attacks.map(w=>w.strikes*w.damage))*Math.min(.24,skill.power*.01)
                score=Math.max(score,value*(lord(v)?1.65:1)*(hit(u,v)?1.3:.94))
              }
            }
          }
          if(score-cost>top){
            top=score-cost
            pick={kind:'skill',skill:k,id:caster.id,target:u.id}
          }
        }
      }
    }
    return pick
  }
})()
