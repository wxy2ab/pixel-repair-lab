// Attrition option. Sending every recruit to the front leaves nobody able
// to answer a second army. Keep a rotating garrison, replacing wounded units
// after each exchange. Send it forward too when the home front clears.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d}=M
  const {near,move,item,act,build}=M.v11Orders
  const urgent=[['academy'],['market',2],['capital',2],['mill'],['capital',3],
    ['market',3],['mill',3,2],['forge'],['quarry',2,2],['market',4],['mill',4,2],['capital',4]]
  const buy=(s,op,type,opts)=>{
    const a=act(op,type,opts)
    return M.economy.quote(s,a)?a:null
  }
  function recruit(c,live){
    const {s,line,threats,ranked,chief}=c
    if(line.length>=27||s.gold[0]<11)return
    const cells=M.recruitCells(live)
    if(!cells.length)return
    const options=M.recruitTypes(s).map(type=>{
      const r=stats(M.twilightUnit(s,{type,side:0}))
      const value=Math.max(...r.attacks.map(w=>w.strikes*(w.damage+2)))+
        r.reach*42+r.hp*.3+r.mp*3+Number(!!r.mobility.fly)*6
      return {type,cost:r.cost,value:value/r.cost**.72}
    }).sort((a,b)=>b.value-a.value)
    const p=threats.length?options.find(a=>a.cost<=s.gold[0]):options[0]
    if(!p||p.cost>s.gold[0])return
    const aim=threats[0]??ranked[0].goal??chief
    cells.sort((a,b)=>d(a,aim)-d(b,aim))
    return {kind:'recruit',...cells[0],type:p.type}
  }
  function support(c,live,k){
    const {s,chief,range,map}=c
    const open=!M.townLimits(s).actions
    if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
    if(range.get(chief).hp-chief.hp>=9&&M.usable(s,chief,'potion'))return item(chief,'potion')
    if(!M.townBlocked(s,'actions')){
      if(range.get(chief).hp-chief.hp>=9){
        const heal=buy(s,'craft','potion')
        if(heal)return heal
      }
      if(s.round>=(open?5:8)){
        const a=(!chief.gear&&buy(s,'craft','cloak'))||buy(s,'train','vigor',{id:chief.id})
        if(a)return a
      }
      if(!open&&s.round<15){
        for(const [name,n=1,b] of urgent){
          const a=build(s,name,n,b)
          if(a&&a.op!=='sell'&&a.op!=='buy')return a
        }
      }
      const r=map.rules
      if(s.round>=12&&r.city&&r.project!=='off'&&M.projectLevel(s)<3){
        const q=buy(s,'project',s.eco.projects?.[0]?.type??(r.project==='either'?'trade':r.project))
        if(q)return q
      }
    }
    if(!open||s.round>=5)return recruit(c,live)
  }
  M.v13Reserve=(s,k,model=M.v13Model,search=true)=>{
    const round=s.round,open=!M.townLimits(s).actions
    const stage=M.v13Front(s,0,model,search)
    const onward=M.v12dTurn(s),sent=new Set()
    const idle=M.v8Commands(s,5,{income:true,convoy:true})
    const first=M.v7Context(M.v4Visible(s))
    const n=first.line.length,left=first.map.limit-round
    const wait=left>=12&&round<(open?8:k===1?13:18)&&n<(k===1?15:22)
    let budget=0,shopping=true
    return {index:k,plan:{name:k===1?'watch':'relief'},next(live=s){
      if(live.phase!=='playing'||live.side||round!==live.round)return null
      if(++budget>=138+live.units.length*5)return {kind:'end'}
      const c=M.v7Context(M.v4Visible(live))
      const {chief,foes,line,range,threats,map}=c,v=c.s
      if(shopping){
        const a=support(c,live,k)
        if(a)return a
        shopping=false
      }
      // A forward group executes the same legal travel orders as the
      // general commander. Filter out unnecessary departures near the keep.
      let a=k===1?stage.next(live):open?onward.next(live):idle(live)
      if(!a)return {kind:'end'}
      if(a.kind==='move'){
        const u=line.find(b=>b.id===a.id)
        const radius=d(chief,a)
        const contact=u&&foes.some(b=>M.inReach(v,a,b,range.get(u).reach))
        const guard=left>9&&u&&range.get(u).reach>=2&&d(u,chief)<=5&&
          line.filter(b=>d(chief,b)<=5&&range.get(b).reach>=2).length<=(s.gold.length===2?3:5)
        if(u&&!contact&&radius>4&&(wait||guard)){
          if(!sent.has(u.id)){
            sent.add(u.id)
            let best=-Infinity,step
            for(const p of M.moves(live,u.id,true,true)){
              const r=d(chief,p)
              if(r<=1||r>4)continue
              const risk=foes.filter(b=>d(b,p)<=range.get(b).mp+range.get(b).reach).length
              const visible=!v.fog||M.explored(v,p)
              const prize=visible&&map.tiles[p.y][p.x]==='v'&&v.villages[M.villageKey(p)]!==0
              const score=(prize?18:0)-risk*5-d(p,a)-Math.abs(r-3)
              if(score>best){step=p;best=score}
            }
            if(step)return move(u,step)
          }
          const draft=recruit(c,live)
          if(draft)return draft
          if(!threats.length)return {kind:'end'}
        }
      }
      if(a.kind==='end'){
        const q=recruit(c,live)
        if(q)return q
        const pool=v.commands[0]
        if(round>=4&&!pool.used&&pool.points>=2)return {kind:'order',id:chief.id,order:'ward'}
      }
      return a
    }}
  }
})()
