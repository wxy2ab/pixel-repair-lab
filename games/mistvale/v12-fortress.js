// Spend the single action on compounding income before frontier upgrades.
;(()=>{
  'use strict'
  const M=globalThis.MV,{economy:E,distance:d,stats}=M
  const {item,near,act,build,finish}=M.v11Orders
  function town(s,op,type,extra){
    const a=act(op,type,extra)
    if(E.quote(s,a))return a
  }
  function upgrade(c){
    const p=c.own.find(M.promotable)
    if(!p)return
    const t=[1,2].map(branch=>stats({...p,branch})).map(r=>r.reach*14+r.hp*.21+r.mp*2+
      Math.max(...r.attacks.map(w=>w.damage*w.strikes)))
    return {kind:'promote',id:p.id,branch:t[0]>=t[1]?1:2}
  }
  function order(s,arr){
    for(const [type,n=1,branch=1] of arr){
      const a=build(s,type,n,branch)
      if(a&&a.op!=='buy'&&a.op!=='sell')return a
    }
  }
  const opening=[['market'],['academy'],['market',2],['capital',2],['mill'],['capital',3],['market',3]]
  const income=[['mill',4,2],['market',4],['quarry'],['forge'],['capital',4]]
  const tide=[['sanctum',3],['academy',2],['quarry',2,2]]
  function supply(c){
    const {s,foes,chief,range,line}=c
    const free=upgrade(c)
    if(free)return free
    const critical=near(chief,foes)<10
    if(critical&&s.round>=6){
      if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      const a=town(s,'train','vigor',{id:chief.id})||!chief.gear&&town(s,'craft','cloak')
      if(a)return a
    }
    if(!M.townBlocked(s,'build')){
      const a=order(s,opening)||order(s,income)||order(s,tide)
      if(a)return a
    }
    if(E.has(s,0,'sanctum',1,3)&&(s.bag.tailwind??0)<4){
      const a=town(s,'craft','tailwind')
      if(a)return a
    }
    const front=line.filter(u=>!u.acted&&!u.guard&&near(u,foes)<=u.mp+range.get(u).reach+1)
    const rank=u=>range.get(u).reach*5+range.get(u).mp+range.get(u).attacks[0].damage-near(u,foes)
    for(const u of front.sort((a,b)=>rank(b)-rank(a))){
      const a=town(s,'train','flurry',{id:u.id})
      if(a)return a
      if(!u.gear){
        if(M.usable(s,u,'prism'))return item(u,'prism','equip')
        const b=town(s,'craft','prism')
        if(b)return b
      }
    }
  }
  M.v12Fortress=function(s,k=0){
    // Compare a two-turn muster against immediate volleys and a fast pincer.
    const round=s.round,turn=M.v8Commands(s,k===1?0:5,{income:true,convoy:true})
    let budget=24,rush=false
    const seen=new Set()
    function advance(c,live){
      const {s,ranked,line,range,chief}=c,goal=ranked[0].goal
      if(!goal)return
      const a=M.v12Orders.volley(c,live)
      if(a)return a
      for(const u of line){
        if(u.acted||u.guard||!u.mp||seen.has(u.id))continue
        seen.add(u.id)
        let best=d(u,goal)+.2,pick
        for(const p of M.moves(live,u.id,true)){
          const cover=s.fog&&!M.explored(s,p)?0:M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense
          const n=d(p,goal)-cover*.012
          if(n<best){best=n;pick=p}
        }
        if(pick)return M.v11Orders.move(u,pick)
      }
      if(M.usable(s,chief,'tailwind')){
        seen.clear()
        return item(chief,'tailwind')
      }
    }
    function next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(budget>0){
        --budget
        const a=supply(M.v7Context(M.v4Visible(live)))
        if(a)return a
        budget=0
        // Chain refills so the opposition cannot strike between marches.
        const stock=live.bag.tailwind??0
        rush=stock>=3||stock>0&&round>=M.mapOf(live).limit-2
      }
      if(rush){
        const a=advance(M.v7Context(M.v4Visible(live)),live)
        if(a)return a
        rush=false
      }
      const a=turn(live)
      if(!k&&round<=2&&a?.kind==='move')return {kind:'end'}
      if(a?.item==='tailwind')return {kind:'end'}
      return a
    }
    return finish(s,{next,samples:0,commands:0},.77)
  }
})()
