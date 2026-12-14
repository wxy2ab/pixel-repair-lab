// Public ice rules only. Re-evaluate after every order, including captures,
// casualties and portal arrivals. The browser can replace the board each time.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const water=(s,p)=>!p.z&&M.atLayer(s,0).tiles[p.y][p.x]==='w'
  const ready=u=>!u.guard&&!u.acted&&u.mp>0&&u.type!=='leader'
  const known=(s,p)=>!s.fog||M.explored(s,p)
  function iceOrders(start,baseNext){
    if(start.fieldwork?.kind!=='ice')return baseNext
    const round=start.round,waiting=new Map(),skipped=new Set()
    return function next(s=start){
      if(s.phase!=='playing'||s.side||s.round!==round)return null
      const m=M.mapOf(s),risk=M.iceRisk(s),own=s.units.filter(u=>!u.side)
      const on=z=>own.filter(u=>u.z===z)
      const held=z=>s.villages[M.villageKey(m.beacons[z])]===0
      const fronts=[1,2].filter(z=>!held(z))
      const reserve=own.filter(u=>!u.z&&ready(u)&&!waiting.has(u.id))
      const foes=s.units.filter(u=>u.side&&known(s,u))
      const danger=(p)=>foes.reduce((n,v)=>n+Number(d(p,v)<=stats(v).mp+stats(v).reach),0)
      const cache=new Map()
      function moves(u){
        if(!cache.has(u.id))cache.set(u.id,M.moves(s,u.id,true).filter(p=>!s.fog||p.path.every(q=>known(s,q))))
        return cache.get(u.id)
      }
      // A flag protects a realm even after a patrol leaves. Claim an open
      // lamp before allocating additional relief to that realm.
      for(const z of fronts){
        const lamp=m.beacons[z]
        const u=on(z).filter(v=>ready(v)&&d(v,lamp)<=v.mp&&moves(v).some(p=>!d(p,lamp)))
          .sort((a,b)=>b.hp-a.hp)[0]
        if(u)return move(u,lamp)
      }
      // Maintain one surface prism while either outpost can still be lost.
      // Test a real legal landing, since some fliers can only cross water.
      if(fronts.length&&!risk.prism){
        const options=[]
        for(const u of own){
          if(u.z||u.guard||u.type==='leader'||u.gear==='phoenix')continue
          if(u.gear!=='prism'&&!M.usable(s,u,'prism'))continue
          for(const p of [u,...moves(u)]){
            if(!water(s,p))continue
            const score=3*stats(u).reach+.1*u.hp-8*danger(p)-d(p,m.beacons[0])-
              (p.cost??0)+Number(u.gear==='prism')*6-Number(!!u.gear&&u.gear!=='prism')*5
            options.push({u,p,score})
          }
        }
        if(options.length){
          const {u,p}=options.sort((a,b)=>b.score-a.score)[0]
          if(p!==u)return move(u,p)
          return {kind:'equip',id:u.id,item:'prism'}
        }
        if(!s.bag.prism&&!own.some(u=>u.gear==='prism')){
          const loot=m.loot?.find(p=>p.item==='prism'&&known(s,p)&&M.lootAt(s,p))
          if(loot){
            const u=reserve.filter(u=>d(u,loot)<=u.mp&&moves(u).some(p=>!d(p,loot)))
              .sort((a,b)=>d(a,loot)-d(b,loot))[0]
            if(u)return move(u,loot)
          }
        }
      }
      const prism=own.find(u=>u.gear==='prism'&&water(s,u))
      // Empty realms take precedence. A lone unit fighting for a lamp
      // gets a partner if the surface still has defenders to spare.
      const relief=fronts.filter(z=>on(z).length===1&&on(0).length>4)
      for(const z of [...risk.gaps,...relief]){
        const urgent=risk.gaps.includes(z)
        const enRoute=own.find(u=>waiting.get(u.id)===z)
        if(enRoute){
          if(urgent&&risk.damage&&M.usable(s,enRoute,'elixir')){
            waiting.delete(enRoute.id)
            return {kind:'use',id:enRoute.id,item:'elixir'}
          }
          continue
        }
        const choices=[]
        for(const {a,b} of m.portals){
          const entry=a.z===z?b:b.z===z?a:null
          if(!entry||!known(s,entry))continue
          const exit=entry===a?b:a
          if(!known(s,exit)||s.units.some(u=>!d(u,exit)))continue
          const source=entry.z??0
          if(source&&(!urgent||!held(source)&&on(source).length<2))continue
          for(const u of on(source)){
            if(!ready(u)||u===prism||waiting.has(u.id)||!M.canStand(s,exit,u)||
              M.defensePreview?.(s,u,exit)?.failed)continue
            const score=u.hp*.4+stats(u).reach*3-6*danger(exit)-d(exit,m.beacons[z])
            if(!d(u,entry)){
              if(M.portalAt(s,u)?.can)return {kind:'travel',id:u.id}
              continue
            }
            if(s.units.some(v=>!d(v,entry)))continue
            const dest=moves(u).find(p=>!d(p,entry))
            if(dest){
              choices.push({u,p:dest,score:score-dest.cost+(dest.cost<u.mp?200:100)})
            }else if(urgent&&!source){
              const field=M.routes(s,u,[entry])
              const cost=p=>field.get(M.villageKey(p))?.cost??Infinity
              const p=moves(u).filter(p=>cost(p)<cost(u)).sort((a,b)=>cost(a)-cost(b))[0]
              if(p)choices.push({u,p,score:score-10*cost(p)-5*danger(p),approach:true})
            }
          }
        }
        if(choices.length){
          const {u,p,approach}=choices.sort((a,b)=>b.score-a.score)[0]
          if(approach||p.cost===u.mp)waiting.set(u.id,z)
          return move(u,p)
        }
      }
      // Let the normal driver handle combat and recruitment. Decline an
      // order that would immediately abandon a post or remove ice coverage.
      for(let i=0;i<=own.length;i++){
        const view=skipped.size?M.v4Visible(s):s
        if(skipped.size)view.units=s.units.map(u=>skipped.has(u.id)?{...u,acted:true,mp:0}:u)
        const a=baseNext(view)
        if(!a||a.kind==='end')return a
        const u=own.find(u=>u.id===a.id)
        if(!u)return a
        const transfer=a.kind==='travel'||a.kind==='recall'
        const abandon=transfer&&fronts.includes(u.z)&&on(u.z).length===1
        const extinguish=fronts.length&&u===prism&&(transfer||a.kind==='equip'||a.kind==='unequip'||
          a.kind==='move'&&!water(s,a))
        if(!abandon&&!extinguish&&!(waiting.has(u.id)&&(a.kind==='move'||transfer)))return a
        if(skipped.has(u.id))break
        skipped.add(u.id)
      }
      return {kind:'end'}
    }
  }
  M.iceOrders=iceOrders
})()
