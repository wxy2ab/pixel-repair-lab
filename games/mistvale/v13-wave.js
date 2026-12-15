// Assembling a wave and moving the entire army with it amortizes the cost
// of a refill. Keep enough ranged units back when another front is active.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const {near,move,build,craft,pay,item,act,funds}=M.v11Orders
  const industry=[['academy'],['market',2],['capital',2],['mill'],['capital',3],
    ['market',3],['forge'],['mill',3,2],['quarry',2,2],['market',4],['capital',4],['mill',4,2]]
  const surge=[['academy'],['market',2],['capital',2],['sanctum',3],['mill'],['capital',3],['academy',2]]
  const commerce=[['academy'],['market',2],['capital',2,2],['mill',2,2],['capital',3,2],['sanctum',3],['academy',2]]
  const rich=[['mill'],['quarry'],['market',2,2],['quarry',2,2],['mill',2],['capital',2],
    ['mill',3],['quarry',3,2],['market',3,2],['forge'],['academy',2],['sanctum',3],['forge',2],['capital',3],
    ['quarry',4,2],['sanctum',4],['forge',3],['capital',4]]
  const direct=(s,op,type,opts)=>{
    const a=act(op,type,opts)
    return E.quote(s,a)?a:null
  }
  function invest(s,list,trade){
    if(M.townBlocked(s,'build'))return
    for(const [type,n=1,b] of list){
      const a=build(s,type,n,b)
      if(a&&(trade||!['sell','buy'].includes(a.op)))return a
    }
  }
  function recruit(c,live,open,keep){
    const {s,ranked,chief,line,threats}=c
    const money=(open?funds(s):s.gold[0])-keep
    if(money<11||line.length>=24)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const list=M.recruitTypes(s).map(type=>{
      const r=stats(M.twilightUnit(s,{type,side:0}))
      const speed=r.mp+(r.mobility.fly?3:0)
      const fire=Math.max(...r.attacks.map(w=>w.strikes*(w.damage+1)+w.reach*40))
      return {type,cost:r.cost,q:(fire+speed*5+r.hp*.28)/r.cost**.72}
    }).sort((a,b)=>b.q-a.q)
    const p=threats.length?list.find(t=>t.cost<=money):list[0]
    if(!p||p.cost>money)return
    const aim=threats[0]??ranked[0].goal??chief
    cells.sort((a,b)=>d(a,aim)-d(b,aim))
    return pay(s,{kind:'recruit',type:p.type,...cells[0]},{gold:p.cost},keep)
  }
  function economy(c,live,mode,open){
    const {s,chief,line,own,range,threats,foes,map}=c
    const u=own.find(M.promotable)
    if(u){
      const power=branch=>{
        const r=stats({...u,branch})
        return r.reach*18+r.mp*2+r.hp*.21+Math.max(...r.attacks.map(a=>a.damage*a.strikes))
      }
      return {kind:'promote',id:u.id,branch:power(1)>=power(2)?1:2}
    }
    if(M.usable(s,chief,'cloak')&&!chief.gear)return item(chief,'cloak','equip')
    const danger=threats.length||near(chief,foes)<=11
    if(range.get(chief).hp-chief.hp>9){
      if(M.usable(s,chief,'potion'))return item(chief,'potion')
      const heal=direct(s,'craft','potion')
      if(heal)return heal
    }
    const ready=s.round>=(open?5:mode===2?11:8)
    if(!M.townBlocked(s,'actions')){
      if(danger||ready){
        const a=!chief.gear&&direct(s,'craft','cloak')||direct(s,'train','vigor',{id:chief.id})
        if(a)return a
      }
      const r=map.rules
      if(r.city&&r.project!=='off'&&s.round>=(open?6:12)&&M.projectLevel(s)<3){
        const a=direct(s,'project',s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project))
        if(a)return a
      }
      const a=invest(s,open?rich:mode===0?surge:mode===1?commerce:industry,open)
      if(a)return a
      if(!open&&mode!==2&&(s.bag.tailwind??0)<4){
        const a=direct(s,'craft','tailwind')
        if(a)return a
      }
      const b=invest(s,[...industry,['sanctum',3],['forge',2],['academy',2],['heritage',3]],false)
      if(b)return b
    }
    const keep=danger?0:open?(s.round<4?42:line.length<12?25:100):M.capitalLevel(s)<3?5:0
    const a=recruit(c,live,open,keep)
    if(a)return a
    if((s.bag.tailwind??0)<4){
      const a=direct(s,'craft','tailwind')
      if(a)return a
    }
  }
  // The reserve holds a compact screen until the wave can cover the
  // remaining trip. A visible target can shorten the staging period.
  function screen(c,live,sent){
    const {s,chief,line,map,foes,range}=c
    for(const u of line){
      if(u.acted||u.guard||!u.mp||sent.has(u.id))continue
      sent.add(u.id)
      let best=0,pick
      const start=d(chief,u)
      for(const p of M.moves(live,u.id,true,true)){
        const radius=d(chief,p)
        if(radius<=1||radius>5||foes.some(v=>d(v,p)<=range.get(v).mp+range.get(v).reach))continue
        const seen=!s.fog||M.explored(s,p)
        const prize=seen&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const cover=seen?M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense:30
        const score=(start<=1?7:-5)+(prize?20:0)-Math.abs(radius-3)+.08*(cover-40)
        if(score>best){best=score;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  M.v13Wave=(s,k,model=M.v13Model,search=true)=>{
    const round=s.round,open=!M.townLimits(s).actions&&!M.townLimits(s).trade
    const sent=new Set(),base=M.v8Commands(s,k===1?0:5,{income:true,convoy:true})
    let shop=100,count=0,hold=false,pending,scan=true
    return {index:k,plan:{name:['rapid','convoy','reserve'][k]},next(live=s){
      if(live.side||live.phase!=='playing'||live.round!==round)return null
      if(++count>136+5*live.units.length)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live))
      const {chief,foes,threats,line,range,map}=c,v=c.s
      if(shop>0){
        shop--
        const a=economy(c,live,k,open)
        if(a)return a
        shop=0
        const winds=v.bag.tailwind??0
        const far=map.w>33,duel=v.gold.length===2
        hold=round<(open?7:k===2?(duel?10:16):k===1?15:13)&&
          line.length<(k===2?20:18)&&winds<(far?4:3)
      }
      if(pending){
        const a=pending;pending=null
        if(M.preview(v,a.id,a.target,a.attack))return a
      }
      if(scan&&foes.length){
        const edges=M.v13Search.lanes(v,live)
        if(edges.length){
          const e=M.v13Search.select(M.v13Search.encode(v,edges),model.combat,map.rules.victory==='leaders',search)
          if(e&&e.score>0&&(e.u!==chief||e.loss<.02)){
            const {u,v:target,p}=e,pool=v.commands[0],royal=target.type==='leader'
            if(!pool.used&&pool.points>=3)return {kind:'order',order:'charge',id:u.id}
            if(!u.gear&&M.usable(v,u,'prism'))return item(u,'prism','equip')
            const a=direct(v,'train','flurry',{id:u.id})||!u.gear&&direct(v,'craft','prism')
            if(a)return a
            if(royal&&!u.tonic){
              if(M.usable(v,u,'hawkbrew'))return item(u,'hawkbrew')
              const brew=craft(v,'hawkbrew')
              if(brew)return brew
            }
            const hit={kind:'attack',id:u.id,target:target.id,attack:e.index}
            if(p===u)return hit
            pending=hit
            return move(u,p)
          }
        }
        scan=false
      }
      if(hold&&!threats.length){
        const a=screen(c,live,sent)
        if(a){scan=true;return a}
        const pool=v.commands[0]
        if(!pool.used&&pool.points>=2&&round>=4)return {kind:'order',id:chief.id,order:'ward'}
        return {kind:'end'}
      }
      const a=base(live)
      if(a?.kind==='move'||a?.item==='tailwind')scan=true
      return a
    }}
  }
})()
