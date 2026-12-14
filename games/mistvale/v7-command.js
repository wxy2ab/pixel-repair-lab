// Large open expeditions. A decision is a doctrine for one blue turn.
// The executor rechecks orders, budget and legal destinations after every act.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const names=Object.freeze(['artillery','mobile','industry','breakthrough','reserve','columns'])
  const res=['wood','stone','metal','gem','crystal']
  const close=(u,us)=>us.reduce((n,v)=>Math.min(n,d(u,v)),64)
  const sum=(us,f)=>us.reduce((n,u)=>n+Number(f(u)),0)
  const ratio=(n,count)=>n/Math.max(1,count)
  const known=(s,p)=>!s.fog||M.explored(s,p)
  function supported(s){
    if(s?.phase!=='playing'||s.side||!s.config||!s.eco||s.config.book||s.mission||s.quest||
       s.puzzles||s.gold.length<2||s.gold.length>4)return false
    const m=M.mapOf(s),stage=M.stageConfig(s.config,s.chapter)
    return !stage.world&&['war','city'].includes(stage.mode)&&[3,4].includes(stage.size)&&
      m.w>=33&&m.realms?.length===1&&m.realms[0]===0&&!m.rules.puzzle&&M.battle(m)
  }
  // Never enumerate invisible units. Uncharted starting forts are legal
  // scout headings just as in the standard commander.
  function context(s){
    const map=M.mapOf(s),chief=s.units.find(u=>!u.side&&u.type==='leader')
    const own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side)
    const range=new Map(s.units.map(u=>[u,stats(u)]))
    const threats=foes.filter(v=>d(v,chief)<=range.get(v).mp+range.get(v).reach+1)
    const line=own.filter(u=>u!==chief),ranked=[]
    const cores=map.spawns.filter(u=>u.type==='leader')
    for(let i=1;i<s.gold.length;i++){
      const units=foes.filter(u=>u.side===i)
      const lord=units.find(u=>u.type==='leader')
      const home=cores.find(v=>v.side===i)
      const goal=lord??(home&&!known(s,home)?home:null)
      const guarded=goal?units.filter(u=>d(u,goal)<=4).length:units.length
      const near=goal?close(goal,line):Math.min(64,...units.map(u=>close(u,line)))
      const region=goal?line.filter(u=>d(u,goal)<=10).length:0
      const weight=goal?region*3-guarded*1.4-near*.83-(lord?lord.hp/10:3):units.length?-32-near:-100
      ranked.push({side:i,goal,units,lord,guarded,near,region,weight})
    }
    ranked.sort((a,b)=>b.weight-a.weight)
    return {s,map,chief,own,foes,threats,range,line,ranked}
  }
  function state(live){
    if(!supported(live))return null
    const s=M.v4Visible(live),c=context(s)
    const {map:m,own,foes,chief,threats,ranked,range}=c,r=m.rules
    const stock=M.ecoStock(s,0),t=M.townLimits(s),p=M.progress(s)
    const race=M.stageConfig(s.config,s.chapter).race
    const x=[s.round/m.limit,(m.limit-s.round)/40,s.round<3,s.round<6,m.w/41,m.h/31,
      (s.gold.length-2)/2,r.difficulty/2,r.richness/3,!!r.city,r.victory==='leaders',r.project!=='off',
      r.project==='beacon',Math.max(0,r.buildings-M.ecoCount(s,0))/6,M.projectLevel(s,0)/3,
      p.current/Math.max(1,p.required),!!s.fog,s.fog?.[0]?.split('1').length/(m.w*m.h)||0,
      s.gold[0]/45,M.income(s,0)/18,M.recruitCells(s).length/5,Math.min(5,t.actions||5)/5,!!t.trade,
      M.capitalLevel(s,0)/4,M.ecoCount(s,0)/6,
      ...res.map(k=>stock[k]/12),sum(res,k=>stock[k]*M.economy.prices(s,k).sell)/60,
      ...['mill','quarry','market','forge','academy'].map(k=>M.economy.has(s,0,k)),
      ...Array.from({length:4},(_,i)=>Number(M.time(s)===i)),
      ...Array.from({length:6},(_,i)=>Number(race===i)),
      threats.length/4,own.filter(u=>d(u,chief)<=3).length/6,close(chief,foes)/30,
      own.length/14,foes.length/20,chief.hp/stats(chief).hp,
      (s.commands?.[0]?.points??0)/6,!!s.bag.potion,!!s.bag.prism,!!s.bag.boots]
    for(const list of [own,foes]){
      const avg=fn=>ratio(sum(list,u=>fn(u,range.get(u))),list.length)
      x.push(sum(list,u=>M.strategyUnit(s,u))/1300,avg((u,r)=>u.hp/r.hp),
        avg((u,r)=>r.reach>=3),avg((u,r)=>r.mp/8),avg((u,r)=>!!r.mobility.fly),
        avg((u,r)=>r.attacks.some(w=>w.magic)),avg((u,r)=>!!r.heal),
        avg(u=>close(u,u.side?own:foes)<=3),avg(u=>M.evasion(s,u)/65),
        avg(u=>!!u.branch),avg(u=>!!u.gear),avg(u=>!!u.hero))
    }
    for(let i=0;i<3;i++){
      const a=ranked[i]
      x.push(...(a?[a.units.length/10,!!a.goal,!!a.lord,a.lord?a.lord.hp/stats(a.lord).hp:0,
        a.guarded/5,a.region/6,Math.min(1,a.near/35),sum(a.units,u=>u.hp)/400,
        a.goal?d(a.goal,chief)/45:0]:Array(9).fill(0)))
    }
    const wave=m.waves?.find(w=>w.round>s.round)
    x.push(wave?1/(wave.round-s.round):0,wave?.spawns?.length/5||0)
    if(!x.every(v=>Number.isFinite(+v)))throw Error('Invalid large map observation')
    return x.map(v=>Math.round(10000*Math.max(-2,Math.min(2,+v)))/10000)
  }
  function hire(c,mode,limit){
    const {s,map,chief,threats,own,foes,ranked}=c
    const cells=M.recruitCells(s)
    if(!cells.length||own.length>=(limit??15)||s.round>=map.limit)return
    const danger=threats.length>0||own.length<5
    const left=map.limit-s.round+1,works=map.rules.city&&
      (M.ecoCount(s,0)<map.rules.buildings||map.rules.project!=='off'&&M.projectLevel(s,0)<3)
    const stock=M.ecoStock(s,0),sell=[]
    const path=map.rules.project==='off'?null:(s.eco.projects?.[0]?.type??(map.rules.project==='beacon'?'beacon':'trade'))
    const reserve=path?M.projects[path].stages[M.projectLevel(s,0)]?.cost:null
    const quote=(op,type,extra)=>{
      const a={kind:'economy',op,type,...extra}
      return M.economy.quote(s,a)&&a
    }
    const saving=mode===2||mode===5
    if(left>6&&!danger){
      const priorities=saving?['mill','quarry','market']:['market']
      for(const type of priorities){
        if(M.economy.has(s,0,type))continue
        const a=quote('build',type)
        if(a)return a
      }
      if(saving&&M.capitalLevel(s,0)===1&&s.gold[0]>=18){
        const a=quote('capital','citadel')
        if(a)return a
      }
      if(saving&&s.round<7){
        const index=s.eco.sites.findIndex(p=>p?.side===0&&p.type==='market'&&!p.branch)
        const a=index>=0&&quote('upgrade','market',{index,branch:1})
        if(a)return a
      }
    }
    if(!danger&&(!foes.length&&!s.fog||left<4||own.length>=(limit??(saving?11:13))))return
    const keep=works&&!danger&&(left<=8||own.length>8)?12:0
    if(!danger&&works&&left<=6)return
    const limits=M.townLimits(s),used=M.townCounts(s)
    for(const k of res){
      const minimum=danger||mode===3?0:Math.max(reserve?.[k]??0,
        (saving||works)&&(k==='wood'||k==='stone')?4:saving?2:0)
      const spare=stock[k]-minimum,amount=spare>=5?5:spare>=3?3:1
      if(spare<1)continue
      const a=quote('sell',k,{amount})
      if(a)sell.push({a,gold:M.economy.quote(s,a).gold})
    }
    sell.sort((a,b)=>b.gold-a.gold)
    const available=k=>limits[k]?Math.max(0,limits[k]-used[k]):Infinity
    const budget=s.gold[0]-keep+sum(sell.slice(0,Math.min(available('trade'),available('actions'))),v=>v.gold)
    const target=threats.length?threats:ranked[0].goal?[ranked[0].goal]:foes
    const cheap=own.length<6
    const needsHeal=!own.some(u=>stats(u).heal)
    let best=-1,pick
    for(const type of M.recruitTypes(s)){
      const u=M.twilightUnit(s,{side:0,type}),r=stats(u)
      if(r.cost>budget)continue
      const power=Math.max(...r.attacks.map(a=>a.damage*a.strikes))
      const counter=ratio(sum(foes,v=>Math.max(...r.attacks.map(a=>M.matchup(a,v)))),foes.length)
      const speed=r.mp+3*Number(!!r.mobility.fly)
      const fast=mode===1||mode===3||!danger&&s.round>=7
      const guard=mode===4&&danger
      const value=power+(r.reach-1)*(fast?11:18)+speed*(fast?4:1.8)+r.hp*(guard?.75:.23)+
        (r.heal&&needsHeal?17:0)+counter*(mode===5?.7:.28)-own.filter(v=>v.type===type).length*(mode===0?0:2)
      const score=value/r.cost**(cheap||guard?1.03:.78)
      if(score>best){best=score;pick={type,cost:r.cost}}
    }
    if(!pick)return
    if(pick.cost>s.gold[0]-keep)return sell[0]?.a
    const weight=p=>close(p,target)-sum(threats,v=>Number(d(v,p)<d(v,chief)))
    cells.sort((a,b)=>weight(a)-weight(b))
    return {kind:'recruit',type:pick.type,...cells[0]}
  }
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
  // Assign distant units to visible strongholds or distinct unexplored
  // boundaries. No peeking at the side, HP or type of an unseen defender.
  function march(c,mode,live){
    const {s,map,own,foes,chief,threats,ranked}=c
    if(foes.length&&![1,3,5].includes(mode))return
    if(!foes.length&&!s.fog)return
    const scouting=s.fog&&!foes.length
    const goals=scouting?M.scoutGoals(s):null
    if(scouting&&!goals.length)return
    const enemies=ranked.filter(v=>v.goal||v.units.length)
    let best=0,pick
    for(const u of own){
      const r=stats(u)
      if(u.acted||u.guard||u===chief||u.mp!==r.mp||!u.mp)continue
      if(!scouting&&close(u,foes)<=r.mp+r.reach)continue
      const defend=threats.length&&d(u,chief)<=6
      const column=mode===5&&enemies.length>1&&u.id%3===0?enemies[1]:enemies[0]
      const targets=defend?threats:scouting?goals:column?.goal?[column.goal]:foes
      if(!targets.length)continue
      const cost=M.distanceTo(s,u,targets)
      const origin=cost(u)
      for(const p of M.moves(live,u.id,true)){
        const gain=origin-cost(p)
        if(gain<=0)continue
        const seen=known(s,p),village=seen&&map.tiles[p.y][p.x]==='v'&&s.villages[M.villageKey(p)]!==0
        const cache=seen&&M.lootAt(s,p)
        const terrain=seen?M.terrainInfo(s,p.x,p.y,u,0,r).defense:28
        const score=3*gain+(village?10:0)+(cache?6:0)+terrain*.05+
          (scouting&&!seen?7:0)-(M.defensePreview?.(s,u,p)?.damage??0)
        if(score>best){best=score;pick=move(u,p)}
      }
    }
    return pick
  }
  function commands(start,mode,operations){
    if(!Number.isInteger(mode)||!names[mode])throw Error('Invalid large map doctrine')
    const round=start.round
    let shopping=true
    return function next(live=start){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      const s=M.v4Visible(live),c=context(s)
      if(shopping){
        const limit=operations?.muster(c)
        const a=hire(c,mode,limit)
        if(a&&(a.kind!=='recruit'||M.recruitCells(live).some(p=>!d(a,p))))return a
        shopping=false
      }
      const extra=operations?.train(c)
      if(extra)return extra
      const {chief,threats,ranked}=c
      if(chief.hp<stats(chief).hp-10&&threats.length&&M.usable(s,chief,'potion'))
        return {kind:'use',item:'potion',id:chief.id}
      const urgent=threats.some(v=>d(v,chief)<=stats(v).reach+1)
      const focus=urgent||mode===5?0:ranked[0].side
      const orders={style:urgent&&mode===4?'warden':['balanced','raider','settler','raider','warden','balanced'][mode],heroMode:'assist',focus}
      // For the movement API the real board is authoritative. Do not allow
      // a speculative route through an occupied, unexplored cell.
      const intent={save:true,maneuver:()=>march(c,mode,live)}
      operations?.formation(c,intent,live)
      const a=M.standardAI(s,orders,intent)
      if(!a)return {kind:'end'}
      if(s.fog&&a.kind==='move'&&!M.moves(live,a.id).some(p=>!d(a,p)))
        return M.standardAI({...s,units:live.units},orders,{save:true})
      return a
    }
  }
  Object.assign(M,{v7Names:names,v7Supported:supported,v7Context:context,v7State:state,v7Commands:commands})
})()
