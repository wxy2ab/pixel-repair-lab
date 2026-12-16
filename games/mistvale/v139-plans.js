// The formation is evaluated twice, with and without the partner's
// contribution. Both evaluations use the same weapon, hex and defender.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const attack=(u,v,i)=>({kind:'attack',id:u.id,target:v.id,attack:i})
  const pose=(u,p)=>({...u,x:p.x,y:p.y,z:p.z??0})
  const available=u=>!u.acted&&!u.guard&&u.hp>0
  const melee=r=>r.attacks.some(a=>a.range==='melee')
  const sort=(xs,f)=>xs.map(x=>[x,f(x)]).sort((a,b)=>b[1]-a[1]).map(t=>t[0])
  const byId=(s,id)=>s.units.find(u=>u.id===id)
  // Do not park the first mover on the second mover's only route.
  function stage(u,p,a,q){
    if(u===p)return a===q?[]:[move(a,q)]
    if(a===q)return [move(u,p)]
    if(!q.path.some(h=>!d(h,p)))return [move(u,p),move(a,q)]
    if(!p.path.some(h=>!d(h,q)))return [move(a,q),move(u,p)]
    return null
  }
  function place(s,units){
    const lookup=new Map(units.map(u=>[u.id,u]))
    return {...s,units:s.units.map(u=>lookup.get(u.id)??u)}
  }
  function exchange(s,u,v,i){
    const duel=M.forecast(s,u,v,M.stats(u).attacks[i])
    const odds=M.exchangeOdds(u,v,duel)
    return {...odds,net:odds.dealt-odds.taken+odds.kill*10-odds.loss*13}
  }
  const marked=(s,u,p)=>p!==u&&(s.fog&&!M.explored(s,p)||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))
  function formations(live,c){
    const {s,range,chief,line,foes}=c
    const ready=line.filter(available)
    if(!ready.length)return []
    const cells=new Map()
    function positions(u){
      if(!cells.has(u))cells.set(u,[u,...(u.mp?M.moves(live,u.id,true).filter(p=>
        !marked(s,u,p)&&(!s.fog||p.path.every(h=>M.explored(s,h)))):[])])
      return cells.get(u)
    }
    const selected=new Map(),pool=s.commands?.[0]
    const keep=p=>{
      const other=selected.get(p.kind)
      if(!other||p.gain+.45*p.value>other.gain+.45*other.value)selected.set(p.kind,p)
    }
    // A short list of targets includes the commander, imminent threats
    // and vulnerable enemies within reach of more than one attacker.
    const reachable=foes.filter(v=>ready.some(u=>d(u,v)<=range.get(u).reach+u.mp))
    const targets=sort(reachable,v=>100*Number(v.type==='leader')+35*Number(c.threats.includes(v))+
      5*range.get(v).reach-.5*v.hp-Math.min(...ready.map(u=>d(u,v)))).slice(0,4)
    for(const v of targets){
      const fighters=sort(ready.filter(u=>d(u,v)<=u.mp+range.get(u).reach),u=>{
        const r=range.get(u)
        return 10*(d(u,v)<=r.reach)+8*Number(u.type==='outrider')+r.reach*2+
          Math.max(...r.attacks.map(a=>a.damage*a.strikes))*.3-d(u,v)
      }).slice(0,6)
      const shots=[]
      for(const u of fighters){
        const r=range.get(u)
        const hits=positions(u).filter(p=>d(p,v)<=r.reach&&M.inReach(s,p,v,r.reach))
        if(!hits.length)continue
        const grade=p=>{
          const gap=d(p,v),adjacent=gap===1
          const safe=gap>range.get(v).reach
          const ground=M.terrainInfo(s,p.x,p.y,u,p.z??0,r).defense
          return 4*(p===u)+4*safe+ground*.085-1.5*gap-.2*(p.cost??0)+
            16*Number(adjacent&&melee(r)&&!!M.pincerPartner(pose(u,p),v,line))
        }
        const sorted=sort(hits,grade),best=sorted[0]
        const fixes=melee(r)?sorted.filter(p=>d(p,v)===1).slice(0,4):[]
        let top=-Infinity,idx
        for(const [i,w] of r.attacks.entries())if(w.reach>=d(best,v)){
          const rank=w.strikes*w.damage*(1+M.matchup(w,v)/100)
          if(rank>top){idx=i;top=rank}
        }
        if(idx===undefined)continue
        shots.push({u,p:best,idx,fixes,top})
      }
      // A partner may already be in place or move to complete a pincer,
      // deliver an aura, cover a ranged exchange or set up Crossfire.
      const offers=[]
      for(const h of shots){
        const {u,p,idx,fixes}=h
        const w=range.get(u).attacks[idx]
        for(const a of line){
          if(a===u)continue
          const aura=M.auraOf(a),front=['armor','line'].includes(M.formation(a))
          const mobile=available(a)&&a.mp
          const adjacent=d(a,v)<=1+(mobile?a.mp:0)
          const close=d(a,p)<=2+(mobile?a.mp:0)
          const helps=close&&(aura||front||a.type==='windward'||a.type==='boltguard')
          const cross=adjacent&&u.type==='outrider'&&d(p,v)>=2
          const surround=adjacent&&fixes.length&&melee(range.get(a))
          if(!helps&&!cross&&!surround)continue
          const places=mobile?positions(a):[a]
          if(surround){
            for(const b of fixes){
              const hit=pose(u,b)
              const q=places.find(q=>d(q,v)===1&&M.pincerPartner(hit,v,[pose(a,q)]))
              if(!q)continue
              const weapon=range.get(u).attacks.findIndex(t=>t.range==='melee')
              offers.push({kind:'pincer',u,a,p:b,q,idx:weapon,rank:35+h.top*.4+6*(q===a)+3*(b===u)})
              break
            }
          }
          if(!helps&&!cross)continue
          let best,score=0
          for(const q of places){
            const gap=d(p,q)
            if(!gap)continue
            const shot=cross&&d(q,v)===1
            const wall=w.range==='ranged'&&gap<=2&&
              (front&&gap===1&&d(q,v)===d(p,v)-1||a.type==='windward'&&gap===1||
               a.type==='boltguard'&&range.get(v).mobility.fly)
            const buff=aura&&gap<=aura.reach
            if(!shot&&!buff&&!wall)continue
            const value=shot*14+wall*15+(buff?aura.power:0)+4*(q===a)-.6*(q.cost??0)
            if(value>score){
              score=value
              best={kind:shot?'crossfire':wall?'screen':'aura',u,a,p,q,idx,rank:value+h.top*.4}
            }
          }
          if(best)offers.push(best)
        }
      }
      // Bound expensive previews per family. Never add a bonus if the
      // engine's caps, another protector or a stronger aura cancel it.
      const counts={}
      for(const b of offers.sort((a,b)=>b.rank-a.rank)){
        const {u,a,p,q,idx,kind}=b
        if((counts[kind]??0)>=2)continue
        counts[kind]=(counts[kind]??0)+1
        const hitter=pose(u,p),helper=pose(a,q)
        const before=place(s,[hitter])
        if(q===a)before.units=before.units.filter(t=>t.id!==a.id)
        const after=place(s,[hitter,helper])
        if(!M.inReach(after,hitter,v,range.get(u).attacks[idx].reach))continue
        const solo=exchange(before,hitter,v,idx),team=exchange(after,hitter,v,idx)
        if(team.net<=solo.net+.1||team.net<=0)continue
        const risk=q===a?0:foes.filter(e=>e!==v&&d(q,e)<=range.get(e).reach).length
        const gain=team.net-solo.net-risk*2-.25*(q.cost??0)
        const actions=stage(a,q,u,p)
        if(!actions)continue
        actions.push(attack(u,v,idx))
        // A stationary helper remains free for the rest of the turn.
        keep({kind,actions,actors:[a.id,u.id],target:v.id,gain,value:team.net,
          kill:team.kill,loss:team.loss,damage:team.dealt,saved:solo.taken-team.taken})
      }
      if(pool?.used||!pool||pool.points<3||shots.length<2)continue
      // Form a compact volley before spending the one team order. Compare
      // identical shots without Surge. Cap the second shot by remaining HP.
      const pairs=[]
      for(const h of shots)for(const j of shots){
        if(h===j||d(h.p,j.p)>1||!d(h.p,j.p))continue
        pairs.push({h,j,rank:h.top+j.top+4*(h.p===h.u)+4*(j.p===j.u)+
          6*Number(d(h.p,v)>range.get(v).reach)})
      }
      const pair=pairs.sort((a,b)=>b.rank-a.rank)[0]
      if(!pair)continue
      const list=[pair.h,pair.j],units=list.map(t=>pose(t.u,t.p))
      const actions=stage(pair.h.u,pair.h.p,pair.j.u,pair.j.p)
      if(!actions)continue
      const placed=place(s,units),charged=place(s,units.map(u=>({...u,order:'charge'})))
      let value=0,solo=0,left=v.hp,other=v.hp,loss=0
      for(const h of list){
        const p=exchange(placed,byId(placed,h.u.id),v,h.idx)
        const q=exchange(charged,byId(charged,h.u.id),v,h.idx)
        solo+=Math.min(other,p.dealt)-p.taken
        other=Math.max(0,other-p.dealt)
        value+=Math.min(left,q.dealt)-q.taken
        left=Math.max(0,left-q.dealt)
        loss+=q.loss
      }
      if(value>solo+.5&&value>0){
        actions.push({kind:'order',order:'charge',id:list[0].u.id},
          ...list.map(h=>attack(h.u,v,h.idx)))
        keep({kind:'volley',actors:units.map(u=>u.id),actions,target:v.id,gain:value-solo,
          value,damage:v.hp-left,loss})
      }
    }
    return [...selected.values()]
  }
  M.v139Formations=formations
})()
