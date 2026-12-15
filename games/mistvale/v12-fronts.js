// Three and four independent armies. Never share contacts between seats.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {act,item,near,move,build,craft}=M.v11Orders
  const {slot,draft,repel,volley}=M.v12Orders
  const works=[['market',1],['academy',1],['mill',1],['quarry',1],['sanctum',1],
    ['forge',1],['hall',1],['armory',1]]
  const industry=[['market',1],['academy',1],['market',2],['capital',2],
    ['mill',1],['capital',3],['market',3],['mill',3,2],['quarry',1],['forge',1],
    ['capital',4],['market',4],['mill',4,2],['sanctum',3],['academy',2]]
  // pay() assumes a purchase and its construction must fit within a
  // turn. For projects, buy the missing inputs over successive turns.
  function stageOrder(s,r){
    const stage=M.projectLevel(s,0)
    if(!r.project||r.project==='off'||stage>=3||M.townBlocked(s,'project'))return
    const type=s.eco.projects[0]?.type??(r.project==='either'?'trade':r.project)
    const {cost,need}=M.projects[type].stages[stage]
    if(!E.projectReady(s,0,type,stage))return build(s,need,stage===2?2:1)
    const complete=act('project',type)
    if(E.quote(s,complete))return complete
    if(M.townBlocked(s,'trade'))return
    const stock=M.ecoStock(s,0)
    const missing=Object.keys(cost).filter(k=>cost[k]>stock[k])
    if(!missing.length)return
    missing.sort((a,b)=>cost[b]-stock[b]-(cost[a]-stock[a]))
    for(const k of missing)for(const amount of [5,3,1]){
      if(cost[k]-stock[k]<amount-1)continue
      const a=act('buy',k,{amount})
      if(E.quote(s,a))return a
    }
    const k=Object.keys(stock).sort((a,b)=>stock[b]-(cost[b]??0)-stock[a]+(cost[a]??0))[0]
    const a=act('sell',k,{amount:5})
    if(stock[k]-(cost[k]??0)>=5&&E.quote(s,a))return a
  }
  function civil(c,early){
    const {s,map,threats}=c,r=map.rules
    if(!r.city||M.townBlocked(s,'actions'))return
    const left=map.limit-s.round,owned=M.ecoCount(s,0)
    const pending=r.project==='off'?0:3-M.projectLevel(s,0)
    const urgent=left<=4+pending*2+Math.max(0,r.buildings-owned)
    if(!urgent&&(threats.length>1||s.round<(early?5:10)))return
    if(owned>=3||urgent){
      const a=stageOrder(s,r)
      if(a)return a
    }
    if(owned<r.buildings)return slot(s,works)
  }
  // Select a single volley against a reachable lord or exposed remnant.
  // In elimination games, remove units still threatening the capital first.
  function intercept(c,live){
    const {s,chief,line,range,foes,map}=c
    let best=-Infinity,order
    for(const v of foes){
      const lord=v.type==='leader'
      if(!lord&&map.rules.victory!=='eliminate'&&d(v,chief)>9)continue
      const ready=line.filter(u=>!u.acted&&!u.guard&&d(v,u)<=u.mp+range.get(u).reach)
      if(!ready.length)continue
      const risk=d(chief,v)<=range.get(v).mp+range.get(v).reach
      const value=(lord?78:0)+(risk?55:0)-v.hp*.65+ready.length*5
      if(value<=best)continue
      const a=volley({...c,ranked:[{lord:v}]},live)
      if(a){best=value;order=a}
    }
    return order
  }
  // After all known forts have been visited, give separate unexplored
  // sectors to separate scouts. Re-evaluate after each contact.
  function scout(c,live,moved){
    const {s,line,ranked,foes}=c
    if(!s.fog||foes.length||ranked.some(q=>q.goal))return
    const goals=M.scoutGoals(s)
    if(!goals.length)return
    for(const u of line.filter(u=>u.mp&&!u.acted&&!u.guard&&!moved.has(u.id)).sort((a,b)=>b.mp-a.mp)){
      moved.add(u.id)
      const others=line.filter(v=>v!==u)
      let best=0,pick,before=near(u,goals)
      for(const p of M.moves(live,u.id,true)){
        const score=before-near(p,goals)+Math.min(6,near(p,others))*.35+(!M.explored(s,p)?3:0)
        if(score>best){best=score;pick=p}
      }
      if(pick)return move(u,pick)
    }
  }
  function prepare(c,live,k){
    const {s,chief,foes,line,threats}=c
    if(threats.length||near(chief,foes)<=8){
      if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      const a=!chief.gear&&craft(s,'cloak')
      if(a)return a
    }
    if(!M.townBlocked(s,'build')){
      for(const [type,n,b] of industry){
        const a=build(s,type,n,b)
        if(a&&a.op!=='buy'&&a.op!=='sell')return a
      }
    }
    if(line.length<14)return draft(c,live,14,0,k===3)
  }
  M.v12Fronts=function(s,k,search,running){
    const turn=k===0?M.v12Fortress(s):k===2?M.v12WideOption(s,1,running,search):
      {next:M.v8Commands(s,k===3?5:0,{income:true,convoy:true}),samples:0,commands:0}
    const wrap=base=>{
      if(!base||running&&!running())return null
      const round=s.round,sent=new Set()
      let budget=46,purchasing=true
      function next(live=s){
        if(live.phase!=='playing'||live.side||live.round!==round)return null
        if(--budget<0)return base.next(live)
        const c=M.v7Context(M.v4Visible(live))
        if(purchasing){
          const a=civil(c,k===2||k===3)||((k===1||k===3)&&prepare(c,live,k))
          if(a)return a
          purchasing=false
        }
        if(k===1||k===3){
          if(c.threats.length||k===1&&round<8){
            const a=repel(live,c)
            if(a)return a
          }
          const b=intercept(c,live)
          if(b)return b
          if(round>=12){
            const a=scout(c,live,sent)
            if(a)return a
          }
        }
        const a=base.next(live)
        if(k===1&&round<8&&a?.kind==='move'&&!c.threats.length)return {kind:'end'}
        return a
      }
      return {...base,next}
    }
    return running?Promise.resolve(turn).then(wrap):wrap(turn)
  }
})()
