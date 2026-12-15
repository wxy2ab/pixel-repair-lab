// A short, interruptible setup before the ordinary V13.4 turn.
// No carried target IDs. Rebuild the front from the player's observation
// so a saved game, a seat rotation and a new turn make the same decisions.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {move,near,item,build,act}=M.v11Orders
  const active=u=>!u.acted&&!u.guard
  const seen=(s,p)=>!s.fog||M.explored(s,p)
  const count=(us,f)=>us.reduce((n,u)=>n+Number(f(u)),0)
  function front(c){
    const {line,range,chief,ranked}=c
    let top=-Infinity,choice
    for(const t of ranked){
      if(!t.goal)continue
      const distance=u=>d(u,t.goal)-range.get(u).reach
      const now=count(line,u=>distance(u)<=u.mp)
      const wave=count(line,u=>distance(u)<=u.mp+range.get(u).mp)
      const exposed=t.units.filter(v=>d(v,chief)<=10).length
      const hurt=t.lord?Math.max(0,range.get(t.lord).hp-t.lord.hp):0
      // Keep reinforcing the same side when a second force appears.
      const val=now*5+wave*2+t.region*2-t.guarded*1.3-t.near+
        (t.lord?8+hurt*.28:0)+Math.min(4,exposed)*2
      if(val>top){top=val;choice=t}
    }
    return choice
  }
  // Enemy structures reset on capture. Replacing a high-level market
  // forfeits several future payouts and consumes scarce rebuilding slots.
  function assets(c,focus,wide){
    const {s,map}=c,sites=new Map()
    const put=(p,type,worth,side)=>{
      if(!seen(s,p)||!side||side<0)return
      if(focus&&focus.side!==side)worth*=.76
      sites.set(M.villageKey(p),{p,type,worth})
    }
    for(const [i,p] of map.economy.plots.entries()){
      if(!seen(s,p))continue
      const b=s.eco.sites[i]
      if(!b?.side)continue
      const out=E.rankOf(b).output
      const healing=b.type==='sanctum'&&focus?.lord&&focus.side===b.side
      const gain=({market:18,forge:17,sanctum:healing?26:14,academy:11,mill:8,quarry:9})[b.type]??3
      put(p,b.type,gain+4*E.siteLevel(b)+2*(out.gold??0),b.side)
    }
    for(const p of map.economy.villages)put(p,'village',wide?18:12,s.villages[M.villageKey(p)])
    for(const [i,p] of map.economy.sources.entries())
      put(p,p.type,(p.type==='metal'||p.type==='gem'?10:6)+(wide?4:0),s.eco.owners[i])
    return sites
  }
  function raid(c,live,focus,used,sites,wide){
    const {s,line,range,foes,chief,threats,map}=c
    if(map.limit-s.round<2||line.length<4||threats.length>=2)return
    let top=wide?6:9,best
    const open=[...sites.values()].filter(({p})=>!M.wildAt?.(s,p)&&!s.units.some(v=>!d(p,v)))
    if(!open.length)return
    for(const u of line){
      if(!active(u)||!u.mp||used.has(u.id)||threats.length&&d(u,chief)<=8)continue
      const candidates=open.filter(({p})=>d(u,p)<=u.mp)
      if(!candidates.length)continue
      const cells=M.moves(live,u.id,true,true)
      const role=range.get(u)
      const fire=foes.some(v=>d(u,v)<=role.reach+u.mp)
      for(const {p,worth,type} of candidates){
        const at=cells.find(v=>!d(v,p))
        if(!at)continue
        const fort=M.defensePreview?.(s,u,p)
        if(fort?.failed||fort?.damage>=u.hp*.5)continue
        const direct=focus?.lord&&M.inReach(s,p,focus.lord,role.reach)
        const volley=foes.some(v=>M.inReach(s,p,v,role.reach))
        const danger=count(foes,v=>d(v,p)<=range.get(v).reach+range.get(v).mp)
        const loss=fire&&!volley?u.branch?20:12:0
        const old=focus?.goal?d(u,focus.goal)-d(p,focus.goal):0
        const gain=worth+Math.min(4,old)*1.4+(volley?6:0)+(direct?5:0)-loss-
          (fort?.damage??0)*.8-Math.min(6,danger)*(u.branch?4:2.6)-.5*at.cost
        if(gain>top){top=gain;best={u,at,type}}
      }
    }
    return best
  }
  function treasury(c,live){
    const {s,line,chief,threats,range,map}=c
    if(line.length<4||threats.length>1||chief.hp+12<range.get(chief).hp||
      M.townBlocked(s,'actions')||map.limit-s.round<=3)return
    if(map.limit-s.round>8&&s.round>=8&&s.round<=25&&!E.has(s,0,'market',null,4)){
      const a=build(s,'market',4,1)
      if(a&&['build','upgrade'].includes(a.op))return a
    }
    if(s.gold[0]>=39||line.length>20||M.townBlocked(s,'trade')||!M.recruitCells(live).length)return
    const stock=M.ecoStock(s)
    const val=k=>E.prices(s,k).sell
    const best=['stone','metal','crystal','wood','gem'].filter(k=>stock[k]>=(k==='gem'?10:8))
      .sort((a,b)=>val(b)-val(a))[0]
    if(best&&val(best)>=2){
      const q=act('sell',best,{amount:5})
      if(E.quote(s,q))return q
    }
  }
  // Bring fresh troops into range together. A move that would abandon
  // a shot or a threatened friendly keep is handed back to the parent.
  function assemble(c,live,target,used,sites,urgent){
    const {chief,s,range,line,foes,threats}=c
    const {goal}=target
    const candidates=line.filter(u=>active(u)&&u.mp&&!used.has(u.id)&&
      (!threats.length||d(chief,u)>8)&&d(u,goal)>range.get(u).reach&&
      d(u,goal)<=u.mp+range.get(u).reach+range.get(u).mp+4)
      .sort((a,b)=>d(a,goal)-d(b,goal))
    for(const u of candidates){
      used.add(u.id)
      const r=range.get(u),start=d(u,goal)
      const current=near(u,foes)<=r.reach+u.mp
      let high=0,choice
      for(const p of M.moves(live,u.id,true,true)){
        const end=d(p,goal),gain=start-end
        if(gain<=0)continue
        const fires=end<=r.reach&&M.inReach(s,p,goal,r.reach)
        const next=end<=r.reach+3&&u.mp-p.cost<r.mp
        if(!fires&&current&&!urgent&&!foes.some(v=>M.inReach(s,p,v,r.reach)))continue
        const fort=M.defensePreview?.(s,u,p)
        if(fort?.failed||M.wildAt?.(s,p))continue
        const risk=count(foes,v=>d(p,v)<=range.get(v).reach+range.get(v).mp)
        const group=count(line,b=>b!==u&&d(p,b)<=2)
        const cover=seen(s,p)?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
        const capture=sites.get(M.villageKey(p))?.worth??0
        const q=gain*3+(fires?30:next?4:0)+Math.min(3,group)*1.6+(cover-30)*.10+
          Math.min(17,capture*.7)-(fort?.damage??0)-risk*(fires||urgent?.6:2.6)
        if(q>high){high=q;choice=p}
      }
      if(choice)return move(u,choice)
    }
  }
  function extend(c,target){
    const {s,own,range,line}=c,pool=s.commands[0]
    if(pool.used||pool.points<2||!target.lord)return
    const ready=line.filter(u=>active(u)&&u.mp<range.get(u).mp&&
      d(u,target.lord)>u.mp+range.get(u).reach&&
      d(u,target.lord)<=Math.min(u.mp+3,range.get(u).mp)+range.get(u).reach)
    if(!ready.length)return
    const power=u=>count(ready,v=>d(u,v)<=1)
    const best=own.slice().sort((a,b)=>power(b)-power(a))[0]
    if(power(best)>=2||target.lord.hp<=36||M.mapOf(s).limit-s.round<=4)
      return {kind:'order',id:best.id,order:'march'}
  }
  M.v135Front=(initial,arm,track)=>{
    const economy=['supply','economy'].includes(arm)
    const cut=['raid','both','supply','net'].includes(arm)
    const push=['push','both','net'].includes(arm)
    const early=arm==='net'
    const used=new Set(),report=(kind,a)=>{track?.(kind);return a}
    let steps=0,side=0,orders=0,captures=0,assembled=0,marched=false
    return live=>{
      if(++steps>24||live.round<(economy?8:early?12:17))return
      const c=M.v7Context(M.v4Visible(live)),{s,line,threats,map,chief,range}=c
      if(!chief||line.length<2)return
      if(economy&&orders<2){
        const a=treasury(c,live)
        if(a){orders++;return report(a.op,a)}
        orders=2
      }
      if(!cut&&!push||s.round<(early?12:17)||threats.length>=2)return
      const target=side?c.ranked.find(t=>t.side===side):front(c)
      if(!target?.goal)return
      side=target.side
      const left=map.limit-s.round
      const wave=count(line,u=>active(u)&&d(u,target.goal)<=u.mp+range.get(u).reach+4)
      const ready=target.lord&&target.near<=13?M.v134Salvo(c,live,target.lord):null
      if(ready?.hits.length&&ready.damage>=target.lord.hp*.93)return
      const sites=assets(c,target,arm==='raid'||arm==='supply')
      if(cut&&captures<2){
        const point=raid(c,live,target,used,sites,arm==='raid'||arm==='supply')
        if(point){captures++;used.add(point.u.id);return report('capture/'+point.type,move(point.u,point.at))}
        captures=2
      }
      if(!push||line.length<5||wave<(left<=5?1:2))return
      if(assembled<7){
        const a=assemble(c,live,target,used,sites,left<=5||wave>target.guarded+2)
        if(a){assembled++;return report('wave',a)}
        assembled=7
      }
      if(!marched){
        const a=extend(c,target)
        if(a){marched=true;used.clear();assembled=0;return report('march',a)}
      }
    }
  }
})()
