// Public-information, blue-relative potential in damage-equivalent HP.
// A route is a set of alternatives for ONE opponent, not extra attacks.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const sum=(a,f)=>a.reduce((n,v)=>n+f(v),0)
  const isChief=u=>u.type==='leader'
  const location=(u,p)=>({...u,x:p.x,y:p.y,z:p.z??0})
  const zero=()=>({fire:0,coordination:0,denial:0,exposure:0,reply:0,value:0})
  // Convert both losses at the same neutral reference accuracy. In particular
  // a forest must not increase the cost of a wound by cancelling its dodge.
  function conversion(s,u){
    const p=M.combatProfile(s,u,M.skillEffects(s,u))
    return 1/Math.max(.48,1-(p.physicalDefense+p.magicDefense)/200)/.85
  }
  function exchange(s,u,v,r,gap){
    let best
    for(const w of r.attacks){
      if(w.reach<gap)continue
      const f=M.forecast(s,u,v,w),a=f.attacker,b=f.defender
      const lethal=a.strikes*M.maxHit(a)>=v.hp||b&&b.strikes*M.maxHit(b)>=u.hp
      const risk=lethal?M.exchangeOdds(u,v,f):null
      const dealt=Math.min(v.hp,risk?.dealt??M.expected(a))
      const taken=Math.min(u.hp,risk?.taken??M.expected(b))
      const score=dealt-.6*taken
      if(!best||score>best.score)best={dealt,taken,score,kill:risk?.kill??0}
    }
    return best
  }
  function field(state,opts={}){
    const s=M.v4Visible(state)
    const allies=s.units.filter(u=>!u.side&&u.hp>0)
    const foes=s.units.filter(u=>u.side&&u.hp>0)
    const map=M.mapOf(s)
    const none={routes:[],score:zero}
    if(!allies.length||!foes.length||s.phase!=='playing'||s.round>=map.limit)return none
    const {routes}=opts.routes?opts:M.v132Routes(s,opts)
    if(!routes.length)return none
    const byId=new Map(s.units.map(u=>[u.id,u]))
    const ranks=new Map(s.units.map(u=>[u.id,stats(u)]))
    const factors=new Map(),factor=u=>{
      if(!factors.has(u.id))factors.set(u.id,conversion(s,byId.get(u.id)))
      return factors.get(u.id)
    }
    const covered=new Map()
    function sight(a,b,gap){
      if(gap===1)return true
      const z=a.z??0
      if(s.fog&&!covered.has(z)){
        const grid=M.atLayer(s,z).tiles
        covered.set(z,grid.map((line,y)=>Array.from(line,(v,x)=>M.explored(s,{x,y,z})?v:'m').join('')))
      }
      return M.sight(s,a,b,covered.get(z))
    }
    const leaders=map.rules?.victory==='leaders'||map.mission==='commander'
    const worth=u=>factor(u)*(isChief(u)?leaders?2.35:1.35:1)
    // A redirected attack can still hit us before we get to fire. Evaluate
    // the best reply from each landing, including the engine's first strike,
    // formation, screen, pincer, attack type, crit and counter rules.
    function score(placements=[]){
      const out=zero()
      const changes=new Map(placements.map(p=>[p.id,p]))
      const own=allies.map(u=>changes.has(u.id)?location(u,changes.get(u.id)):u)
      const units=own.concat(foes)
      const available=new Map(),incoming=new Map()
      for(const route of routes){
        const v=byId.get(route.foe.id)
        if(!v?.side)continue
        const enemy=ranks.get(v.id),price=worth(v)
        const opportunities=new Map()
        for(const step of route.steps){
          const enemyRound=s.round+step.turn-Number(v.side>=s.side)
          if(enemyRound+1>map.limit||!step.weight)continue
          const weight=step.weight*(step.turn===1?1:.54)
          const block=own.find(u=>!d(u,step))
          const pos=block?step.prev:step
          if(!pos||block&&own.some(u=>!d(u,pos)))continue
          const target=location(v,pos)
          const view=Object.create(s)
          view.units=units.map(u=>u.id===v.id?target:u)
          view.round=enemyRound
          view.side=v.side
          const fire=[],turn=view.round
          let danger
          for(const u of own){
            const r=ranks.get(u.id),gap=d(u,target)
            if(!gap||gap>Math.max(enemy.reach,r.reach)||!sight(u,target,gap))continue
            if(gap<=enemy.reach){
              const attack=exchange(view,target,u,enemy,gap)
              if(attack){
                const loss=attack.dealt*worth(u)
                const score=loss-attack.taken*price*.65
                if(!danger||score>danger.score)danger={...attack,u,score,loss}
              }
            }
            if(gap<=r.reach)fire.push({u,r,gap})
          }
          let remaining=v.hp
          if(danger?.score>0){
            const {u,dealt,taken}=danger
            const prior=incoming.get(u.id)??0
            const wounds=Math.min(Math.max(0,u.hp-prior),weight*dealt)
            incoming.set(u.id,prior+wounds)
            out.exposure+=wounds*worth(u)
            out.reply+=weight*taken*price*.75
            remaining-=taken
          }else danger=null
          if(block&&!isChief(block)){
            const survival=1-(danger?.u===block?danger.kill:0)
            out.denial+=weight*survival*(.8+step.choke*7)*Math.min(1,block.hp/18)
          }
          if(remaining<=0||!fire.length)continue
          view.round=turn+1
          view.side=0
          const hits=[]
          for(const {u,r,gap} of fire){
            const hit=exchange(view,u,target,r,gap)
            if(!hit)continue
            const ready=danger?.u===u?1-danger.kill:1
            const raw=Math.max(0,hit.dealt-.55*hit.taken*factor(u)/price)*ready
            if(raw>0)hits.push({u,raw})
          }
          // Saturate damage at surviving HP. Credit finishing together
          // only if no single shooter could have finished unaided.
          const raw=sum(hits,h=>h.raw)
          if(!raw)continue
          const cap=Math.min(raw,remaining)
          const cross=hits.length>1&&hits.every(h=>h.raw<remaining)?
            Math.min(1,cap/remaining)**2*Math.min(6,remaining*.26):0
          for(const {u,raw:part} of hits){
            const q=opportunities.get(u.id)??{fire:0,coordination:0}
            const share=weight*price*(part/raw)
            q.fire+=cap*share
            q.coordination+=cross*share
            opportunities.set(u.id,q)
          }
        }
        // A shooter covering several columns has just one action.
        for(const [id,q] of opportunities){
          const prev=available.get(id)
          if(!prev||q.fire+q.coordination>prev.fire+prev.coordination)available.set(id,q)
        }
      }
      for(const {fire,coordination} of available.values()){
        out.fire+=fire
        out.coordination+=coordination
      }
      out.value=out.fire+out.coordination+out.denial+out.reply-out.exposure
      return out
    }
    return {routes,score}
  }
  M.v132Field=field
  M.v132Potential=(s,options)=>field(s,options).score()
})()
