// Options available to both the replay search and the lightweight player.
// All inputs are public rules or current observations. Only M.act resolves
// combat, purchases, recruitment and capture.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,item,move,near,build,sum}=M.v11Orders
  const free=u=>!u.acted&&!u.guard
  const context=live=>M.v7Context(M.v4Visible(live))
  const safe=(s,p)=>!s.fog||M.explored(s,p)
  const count=(a,f)=>sum(a,f)
  const health=(us)=>sum(us,u=>u.hp)
  const possible=(s,op,type,options)=>{
    const q=act(op,type,options)
    if(E.quote(s,q))return q
  }
  function target(c){
    const {ranked,line,range}=c
    let choice,top=-Infinity
    for(const t of ranked){
      if(!t.goal)continue
      const close=sum(line,u=>Math.max(0,16-d(u,t.goal)+range.get(u).reach))
      const score=close*.18-t.near-1.4*t.guarded+(t.lord?18-t.lord.hp*.13:0)
      if(score>top){top=score;choice=t}
    }
    return choice
  }
  M.v136Frame=live=>{
    const c=context(live),{s,map,chief,range,line,foes,threats,ranked}=c
    const t=target(c),left=map.limit-s.round
    const closing=t?line.filter(u=>d(u,t.goal)<=range.get(u).mp+range.get(u).reach+2):[]
    const ready=t?closing.filter(u=>d(u,t.goal)<=u.mp+range.get(u).reach):[]
    const pressure=foes.filter(v=>d(v,chief)<=10)
    const stock=M.ecoStock(s)
    return {round:s.round,left,sides:s.gold.length,one:+(M.townLimits(s).actions===1),
      fog:+!!s.fog,city:+!!map.rules.city,eliminate:+(map.rules.victory==='eliminate'),
      troops:line.length,hp:health(line),lord:chief.hp,missing:range.get(chief).hp-chief.hp,
      foes:foes.length,opposition:health(foes),threats:threats.length,pressure:pressure.length,
      income:M.income(s,0),gold:s.gold[0],materials:stock.metal+stock.gem+stock.crystal,
      distance:Math.min(32,t?.near??32),guard:t?.guarded??0,approach:closing.length,
      shots:ready.length,castle:t?.lord?.hp??0,targets:count(ranked,h=>!!h.lord),
      push:count(line,u=>!!u.branch||!!u.gear),home:count(line,u=>d(u,chief)<=6),
      speed:count(line,u=>range.get(u).mp>=6),range:count(line,u=>range.get(u).reach>=3),
      wind:+E.has(s,0,'sanctum',1,3),order:s.commands[0].points,
      unmet:+!!(map.rules.city&&(M.ecoCount(s,0)<map.rules.buildings||
        map.rules.project!=='off'&&M.projectLevel(s,0)<3))}
  }
  // A reserve can be raised without spending a town action. Sell only
  // the surplus which funds a real, unoccupied recruitment slot.
  function reserve(c,live){
    const {s,line,range,chief,threats,map}=c
    const left=map.limit-s.round
    if(line.length>=28||left<2||chief.hp+14<range.get(chief).hp)return
    const slots=M.recruitCells(live)
    if(!slots.length)return
    const aim=threats[0]??target(c)?.goal??chief
    const roster=M.recruitTypes(s).map(type=>{
      const r=M.stats(M.twilightUnit(s,{side:0,type}))
      const damage=Math.max(...r.attacks.map(w=>(w.damage+3)*w.strikes))
      const utility=(damage+r.reach*22+r.mp*3+(r.mobility.fly?8:0)+.22*r.hp)/r.cost**.81
      return {type,cost:r.cost,utility}
    }).sort((a,b)=>b.utility-a.utility)
    const best=roster[0]
    if(!best)return
    const charge=threats.length?0:Math.min(9,Math.max(0,16-line.length))
    if(s.gold[0]>=best.cost+charge){
      const cell=slots.sort((a,b)=>d(a,aim)-d(b,aim))[0]
      return {kind:'recruit',type:best.type,...cell}
    }
    if(!M.townBlocked(s,'trade')&&(line.length<15||threats.length)){
      const store=M.ecoStock(s)
      const choices=['stone','wood','crystal','metal','gem'].filter(k=>store[k]>=(k==='gem'?9:6))
      choices.sort((a,b)=>E.prices(s,b).sell-E.prices(s,a).sell)
      if(choices.length)return possible(s,'sell',choices[0],{amount:5})
    }
  }
  // A single well-placed command covers a whole front. Prefer promotion
  // and extra strikes for equipped units with a live target.
  function drill(c,defend){
    const {s,chief,own,line,range,foes,threats}=c
    const battle=line.filter(u=>free(u)&&near(u,foes)<=u.mp+range.get(u).reach)
    if(!battle.length)return
    const pool=s.commands[0]
    if(!pool.used&&pool.points>=(defend?2:3)){
      const score=u=>sum(battle,a=>d(u,a)<=1?1+Number(near(a,foes)<=range.get(a).reach)*.5:0)
      const center=own.slice().sort((a,b)=>score(b)-score(a))[0]
      if(score(center)>=2)return {kind:'order',order:defend?'ward':'charge',id:center.id}
    }
    if(threats.length>=2||chief.hp+10<range.get(chief).hp||M.townBlocked(s,'train'))return
    const value=u=>{
      const r=range.get(u)
      return Number(!!u.gear)*8+Number(!!u.branch)*5+r.reach*3+r.attacks[0].damage-near(u,foes)
    }
    for(const u of battle.sort((a,b)=>value(b)-value(a))){
      if(!u.gear&&!u.branch&&battle.length<3)continue
      const a=defend?possible(s,'train','vigor',{id:u.id}):
        possible(s,'train','flurry',{id:u.id})||possible(s,'train','focus',{id:u.id})
      if(a)return a
    }
  }
  // Walk the reinforcement column using movement-cost fields, not
  // straight-line distance. Leave troops with an immediate shot in place.
  function column(c,live,t,used){
    const {s,range,line,foes,chief,threats}=c
    const goal=t.goal
    const ordered=line.filter(u=>free(u)&&u.mp&&!used.has(u.id)&&
      (!threats.length||d(chief,u)>8)&&near(u,foes)>range.get(u).reach)
    for(const u of ordered.sort((a,b)=>d(a,goal)-d(b,goal))){
      used.add(u.id)
      const r=range.get(u),field=M.distanceTo(s,u,[goal]),begin=field(u)
      const close=near(u,foes)<=r.reach+u.mp
      let best=0,choice
      for(const p of M.moves(live,u.id,true,true)){
        const gain=begin-field(p)
        if(gain<=0)continue
        const known=safe(s,p)
        if(known&&(M.wildAt?.(s,p)||M.defensePreview(s,u,p)?.failed))continue
        const royal=t.lord&&M.inReach(s,p,goal,r.reach)
        const shot=royal||foes.some(v=>M.inReach(s,p,v,r.reach))
        if(close&&!shot&&d(u,goal)<12)continue
        const risk=sum(foes,v=>d(v,p)<=range.get(v).reach+range.get(v).mp)
        const cover=known?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
        const score=gain*4+(royal?55:shot?9:0)+cover*.06-
          Math.min(8,risk)*1.3+(known&&M.mapOf(s).tiles[p.y][p.x]==='v'?5:0)
        if(score>best){best=score;choice=p}
      }
      if(choice)return move(u,choice)
    }
  }
  function convoy(start){
    const used=new Set()
    let side=null,wind=0,opened=false
    return live=>{
      const c=context(live),{s,chief,range,line,threats,map}=c
      if(threats.length>=2||line.length<4||chief.hp<24)return
      const t=side===null?target(c):c.ranked.find(x=>x.side===side)
      if(!t?.goal)return
      side=t.side
      if(t.lord&&t.near<12&&M.v134Salvo(c,live,t.lord).damage>=t.lord.hp*.88)return
      const enough=line.length>=8&&map.limit-s.round>=5
      if(!opened&&enough&&!E.has(s,0,'sanctum',2)&&!E.has(s,0,'sanctum',1,3)){
        const a=build(s,'sanctum',3,1,15)
        if(a?.op==='build'||a?.op==='upgrade')return a
      }
      opened=true
      const advance=column(c,live,t,used)
      if(advance)return advance
      const spent=line.filter(u=>free(u)&&range.get(u).mp-u.mp>=2)
      if(spent.length>=3&&wind<2){
        if(M.usable(s,chief,'tailwind')){
          used.clear();wind++
          return item(chief,'tailwind')
        }
        const a=possible(s,'craft','tailwind')
        if(a)return a
      }
      const pool=s.commands[0]
      if(!pool.used&&pool.points>=2&&spent.length>=2){
        const score=u=>sum(spent,v=>d(u,v)<=1)
        const pick=c.own.slice().sort((a,b)=>score(b)-score(a))[0]
        if(score(pick)>=2){used.clear();return {kind:'order',order:'march',id:pick.id}}
      }
    }
  }
  M.v136Option=(s,base,arm,track)=>{
    if(arm==='base'||!base)return base
    if(arm==='flank'||arm==='burst')return M.v136Assault(s,base,arm,track)
    if(arm==='storm')return {...base,next:M.v8Commands(s,3,{income:true,convoy:true})}
    if(arm==='raid')return { ...base,next:M.v12Fortress(s,1).next }
    const queue=arm==='column'?convoy(s):arm==='wave'?M.v135Front(s,'both'):
      arm==='fund'?live=>reserve(context(live),live):
      arm==='drill'||arm==='ward'?live=>drill(context(live),arm==='ward'):null
    if(!queue)throw Error('Unknown replay action '+arm)
    let remaining=arm==='fund'?7:arm==='column'?65:arm==='wave'?24:4
    return {...base,next(live=s){
      if(remaining>0){
        const a=queue(live)
        if(a){remaining--;track?.(arm+'/'+(a.op??a.order??a.item??a.kind));return a}
        remaining=0
      }
      return base.next(live)
    }}
  }
})()
