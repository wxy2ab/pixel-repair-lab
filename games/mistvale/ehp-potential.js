// Potential for ONE subsequent activation. The first activation is
// accounted separately by ehpThreat. No orders, rolls or persistent state.
;(() => {
  'use strict'
  const M=globalThis.MV
  const key=p=>((p.z??0)*1024+p.y)*1024+p.x
  const same=(p,q)=>M.distance(p,q)===0

  // Bounded best-first walk to a clear firing hex, including detours.
  // Costs are in movement points, with deadlines at real turn boundaries.
  function route(ctx,u,r,v,reach){
    const {s,map,turns,occupied,rows}=ctx
    const first=u.side===s.side?(u.acted?0:u.mp):r.mp
    const mp=r.mp,budget=first+(turns-1)*mp
    if(M.distance(u,v)<=reach&&M.sight(s,u,v,rows?.[u.z??0]))return {at:u,cost:0}
    if(!budget||!mp)return null
    const d=M.distance(u,v)
    if(d>budget+reach&&!map.portals?.length)return null
    if(Number.isFinite(d)&&d<=budget+reach){
      // Fast lane for open ground. Fall back to the weighted search at
      // a detour, transit-only tile or a forced stop.
      let a=u,spent=0,gap=d
      while(gap>reach){
        let best,low=Infinity
        for(const p of M.neighbors(a.x,a.y,a.z)){
          if(M.distance(p,v)!==gap-1||occupied.has(key(p))||
             u.guard&&M.distance(p,u.guard)>3||s.fog&&!M.explored(s,p))continue
          const cell=M.terrainInfo(s,p.x,p.y,u,p.z,r)
          if(cell.cost>=low||cell.transit||cell.cost>mp)continue
          const land=(map.layers?.[p.z]??map).tiles[p.y][p.x]
          if(land==='v'&&s.villages[M.villageKey(p)]!==u.side||s.eco&&M.defensePreview(s,u,p))continue
          best=p
          low=cell.cost
          if(low===1)break
        }
        if(!best)break
        const left=spent<first?first-spent:mp-(spent-first)%mp
        spent+=low+(low>left?left:0)
        if(spent>budget)break
        a=best
        gap--
      }
      if(gap<=reach&&spent<=budget&&M.sight(s,a,v,rows?.[a.z??0]))return {at:a,cost:spent}
    }
    const links=map.portals??[]
    if((u.z??0)!==(v.z??0)&&(u.guard||!links.length))return null
    const open=[{at:u,cost:0,score:0}]
    const seen=new Map([[key(u),0]])
    const info=new Map()
    const cap=map.portals?.length?128:Math.min(80,22+2*d)
    const estimate=p=>{
      const d=M.distance(p,v)
      if(Number.isFinite(d))return Math.max(0,d-reach)
      let best=Infinity
      for(const {a,b} of links)best=Math.min(best,M.distance(p,a)+M.distance(b,v),M.distance(p,b)+M.distance(a,v))
      return Number.isFinite(best)?Math.max(0,best-reach)+1:0
    }
    for(let step=0;open.length&&step<cap;step++){
      let i=0
      for(let j=1;j<open.length;j++)if(open[j].score<open[i].score)i=j
      const current=open[i]
      open[i]=open.at(-1)
      open.pop()
      const {at,cost,transit}=current
      if(seen.get(key(at))<cost)continue
      if(at!==u&&!transit&&M.distance(at,v)<=reach&&M.sight(s,at,v,rows?.[at.z??0]))return current
      if(cost>=budget)continue
      const remaining=cost<first?first-cost:mp-(cost-first)%mp
      function expand(p,portal){
        const id=key(p)
        if(occupied.has(id)||seen.get(id)<=cost+1||u.guard&&M.distance(p,u.guard)>3)return
        if(!links.length&&M.distance(p,v)+cost+1>budget+reach)return
        const tile=(map.layers?.[p.z??0]??map).tiles[p.y]?.[p.x]
        if(!tile||s.fog&&!M.explored(s,p))return
        let cell=info.get(id)
        if(!cell){
          cell=M.terrainInfo(s,p.x,p.y,u,p.z??0,r)
          info.set(id,cell)
        }
        if(cell.cost>mp||portal&&cell.transit||s.eco&&M.defensePreview(s,u,p)?.failed)return
        const pay=portal?(portal==='cave'?1:remaining):cell.cost
        if(transit&&pay>remaining)return
        let end=cost+pay+(pay>remaining?remaining:0)
        if(cell.transit&&pay>=remaining)return
        // A hostile village or fort ends movement. A rift also consumes
        // the rest of that activation, so it cannot be a firing post.
        const stop=tile==='v'&&s.villages[M.villageKey(p)]!==u.side||s.eco&&M.defensePreview(s,u,p)
        if(stop&&end!==budget){
          if(end<first)end=first
          else end=first+Math.ceil((end-first)/mp)*mp
        }
        const exhausted=portal==='rift'
        if(end>budget||exhausted&&end>=budget||seen.get(id)<=end)return
        seen.set(id,end)
        open.push({at:p,cost:end,transit:cell.transit,exhausted,score:end+2.1*estimate(p)})
      }
      for(const p of M.neighbors(at.x,at.y,at.z))expand(p)
      if(!u.guard&&!transit)for(const {a,b,kind} of links){
        if(same(at,a))expand(b,kind)
        else if(same(at,b))expand(a,kind)
      }
    }
    return null
  }

  function ehpPotential(s,side,{own,foes,turns,map,armor}){
    if(turns<=1||s.phase!=='playing'||!own.length||!foes.length)return 0
    const known=u=>u.hp>0&&(!u.side||!s.fog||M.explored(s,u))
    foes=foes.filter(known)
    if(!foes.length)return 0
    const occupied=new Set(s.units.filter(known).map(key))
    for(const p of M.wildUnits?.(s)??[])if(!s.fog||M.explored(s,p))occupied.add(key(p))
    const rows=s.fog?map.layers.map((layer,z)=>layer.tiles.map((line,y)=>
      Array.from(line,(tile,x)=>M.explored(s,{x,y,z})?tile:'m').join(''))):null
    const ctx={s,map,turns,occupied,rows}
    const start=s.round+Number(side<s.side)
    let total=0
    for(const u of own){
      if(!known(u))continue
      const r=M.stats(u),skills=M.abilities(u).map(id=>M.skills[id])
      const fresh=side!==s.side||!u.acted
      const sp=Math.min(M.skillCap(u),M.skillPoints(u)+M.skillRegen(s,u,start+1)+
        (side===s.side?0:M.skillRegen(s,u,start)))
      let reach=r.reach
      for(const k of skills)if(k.kind==='attack'&&k.spCost<=sp)reach=Math.max(reach,k.reach)
      // Prefer plausible nearby matchups. Try a second foe when the
      // nearest is sealed off. Never infer access solely from hex range.
      const targets=foes.map(v=>{
        let advantage=-50
        for(const w of r.attacks)advantage=Math.max(advantage,M.matchup(w,v))
        const d=M.distance(u,v)
        return {v,priority:(Number.isFinite(d)?d:map.w+map.h)-.03*advantage}
      }).sort((a,b)=>a.priority-b.priority)
      let best=0,spell=0,utility=0,contacts=0,closest=Infinity
      let tried=0
      for(const {v} of targets){
        if(contacts>=2)break
        if(contacts&&M.distance(u,v)>reach)continue
        if(++tried>3)break
        const path=route(ctx,u,r,v,r.reach)??(reach>r.reach&&route(ctx,u,r,v,reach))
        if(!path)continue
        const {at,cost}=path
        const first=side===s.side?(u.acted?0:u.mp):r.mp
        const eta=Math.max(1,Math.ceil((cost-first)/r.mp)+Number(path.exhausted??false))
        if(eta>=turns)continue
        contacts++
        const view=Object.create(s,{round:{value:start+eta},side:{value:side}})
        const a=at===u?u:{...u,...at,acted:false}
        const distance=M.distance(a,v)
        const position=1/(1+.30*cost/r.mp+.32*(eta-1))
        closest=Math.min(closest,cost/r.mp)
        const f=armor(v).factor
        function consider(raw){
          best=Math.max(best,Math.min(v.hp,raw)*f*position)
        }
        for(const w of r.attacks)if(w.reach>=distance){
          const odds=M.forecast(view,a,v,w)
          const counter=M.expected(odds.defender)
          // A prepared defender can cut short an otherwise strong attack.
          const risk=Math.min(1,counter/Math.max(1,u.hp))
          consider(M.expected(odds.attacker)*(1-(odds.first ? .48 : .17)*risk))
        }
        for(const k of skills){
          if(k.spCost>sp||k.reach<distance||!k.enemy)continue
          const n=M.skillInfo(a,k.id,undefined,view).power
          if(k.kind==='attack'){
            const raw=M.skillImpact(view,a,v,n,k).expected
            spell=Math.max(spell,raw*f*position)
            consider(raw)
          }
          else if(k.kind==='debuff')utility=Math.max(utility,Math.abs(n)*.28*position)
        }
      }
      if(!contacts)continue
      // Value a support alternative only when there is a compatible
      // recipient and a real deficit. It competes with the same attack.
      for(const k of skills){
        if(k.enemy||k.spCost>sp)continue
        const n=M.skillInfo(u,k.id,undefined,s).power
        for(const v of own){
          if(v===u||!known(v)||M.distance(u,v)>r.mp+k.reach)continue
          const deficit=k.kind==='heal'?Math.min(n+r.heal,M.stats(v).hp-v.hp)*armor(v).factor:
            k.kind==='restore'?Math.min(n,M.skillCap(v)-M.skillPoints(v))*2.5:Math.abs(n)*.23
          utility=Math.max(utility,deficit/(1+.30*closest))
        }
      }
      const progress=!u.branch&&r.xp?Math.min(1,(u.xp??0)/r.xp):0
      const growth=1+.08*progress*progress+.12*Number(progress===1)
      const survival=.62+.38*Math.sqrt(Math.min(1,u.hp/r.hp))
      // A ready unit can still improve position before its next activation.
      const options=Math.max(best,utility)+.12*Math.min(best,utility)+.05*Math.min(best,spell)
      total+=options*survival*growth*(fresh?1:.91)
    }
    return Math.min(total,foes.reduce((n,v)=>n+armor(v).hp,0))
  }
  M.ehpPotential=ehpPotential
})()
