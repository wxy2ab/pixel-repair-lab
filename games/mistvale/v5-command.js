// Six whole-turn responses. Each plan re-reads the live board after a
// move, casualty, terrain event or change of objective. No book IDs.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,villageKey:key}=M
  const names=Object.freeze(['formation','withdraw','garrison','reinforce','relief','intercept'])
  const post=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const alive=u=>!u.side&&!u.acted&&!u.guard
  const lord=s=>s.units.find(u=>!u.side&&u.type==='leader')
  const near=(p,units)=>Math.min(30,...units.map(u=>d(p,u)))
  const same=(a,b)=>!d(a,b)
  const holds=(s,p)=>s.villages[key(p)]===0
  function objectives(s){
    const m=M.mapOf(s)
    const points=s.tide?M.tideFront(s):s.quest?M.bookOf(s).front?.(s):
      m.beacons??(m.front==='watch'?m.landmarks.filter((p,i)=>s.round<M.signalRounds[i]):m.winches?m.landmarks.slice(0,2):[])
    return (points??[]).filter(p=>p&&M.explored(s,p))
  }
  function context(s){
    const m=M.mapOf(s),chief=lord(s),own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side)
    const defend=m.mission==='hold'||!!m.defendKeep
    const front=objectives(s),home=m.spawns.find(u=>!u.side&&u.type==='leader')??chief
    const guards=own.filter(u=>u!==chief&&d(u,chief)<=3)
    const ranks=new Map(s.units.map(u=>[u,stats(u)]))
    const exposed=foes.filter(v=>{
      const r=ranks.get(v)
      return d(v,chief)<=r.reach+(v.guard?Math.min(3,r.mp):r.mp)
    })
    const danger=(p,except)=>{
      let total=0
      for(const v of foes){
        if(v===except)continue
        const r=ranks.get(v),gap=d(v,p)-r.reach
        if(gap>r.mp||v.guard&&gap>3)continue
        const power=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
        total+=power*(gap<=0?.78:gap<=2?.62:.34)
      }
      return total
    }
    const pressure=danger(chief)/Math.max(1,chief.hp)
    return {s,m,own,foes,chief,home,defend,front,guards,exposed,danger,pressure,ranks}
  }
  function state(live){
    const s=M.v4Visible(live),c=context(s)
    const {m,front,guards,foes,chief,exposed,defend}=c
    const n=Math.max(1,front.length)
    const totals=[c.pressure,guards.length/5,exposed.length/5,near(chief,foes)/15,
      guards.filter(u=>stats(u).reach>1).length/4,Number(defend),Number(!!m.beaconTurns||m.front==='watch'),
      front.length/4,front.filter(p=>holds(s,p)).length/n,front.filter(p=>near(p,foes)<=4).length/n,
      front.filter(p=>c.own.some(u=>same(u,p))).length/n,
      Number(!!s.eco),Number(!!m.works),Number(!!m.fieldCap&&M.atCapacity(s)),
      Number(c.foes.length>0&&c.own.length<c.foes.length),Number(s.round<=2)]
    return M.v4State(s).concat(totals.map(x=>Math.round(Math.min(2,x)*10000)/10000))
  }
  // Value the next delivery before converting supplies to gold. Job
  // counters and recipe costs are the same ones shown on the town panel.
  function reserves(s,m){
    const need={wood:2,stone:2,metal:0,gem:0,crystal:0}
    if(m.mission==='foundry'||m.front==='trade'||m.works||s.tide){
      Object.assign(need,{wood:4,stone:3,metal:2,gem:1,crystal:1})
      if(s.tide?.cargo){
        M.tideCargo.forEach(([type,n],i)=>{need[type]=Math.min(2,3-s.tide.cargo[i])*n})
        need.crystal=need.gem=0
      }
      if(s.quest?.made&&s.quest.sent){
        const forge=M.economy.has(s,0,'forge')
        Object.assign(need,{wood:forge?0:3,metal:forge?0:2,stone:forge?0:3,gem:0,crystal:0})
        for(const [i,type] of ['boots','cloak'].entries()){
          if(s.quest.made[i]>=4)continue
          for(const [k,n] of Object.entries(M.economy.recipes[type].cost))need[k]+=n
        }
      }
    }
    return need
  }
  function reinforce(c,mode){
    const {s,m,chief,foes,guards,front,defend}=c
    if(!s.eco||!foes.length||s.round>=m.limit||M.atCapacity(s))return
    const urgent=c.pressure>.28||defend&&guards.length<3
    if(!urgent&&mode!==3&&mode!==4)return
    if(c.own.length>=Math.min(15,foes.length+5)&&!urgent)return
    const cells=M.recruitCells(s)
    if(!cells.length)return
    const resources=M.ecoStock(s,0),spare=reserves(s,m)
    const works=m.works||m.mission==='foundry'||m.front==='trade'||s.tide?.cargo
    const gold=s.gold[0]-(works&&!urgent?9:0)
    const sales=[]
    for(const type of Object.keys(spare)){
      let n=resources[type]-spare[type]
      if(!works&&urgent&&mode===3)n=resources[type]
      if(n<1)continue
      const amount=n>=5?5:n>=3?3:1
      const a={kind:'economy',op:'sell',type,amount},q=M.economy.quote(s,a)
      if(q)sales.push({a,gold:q.gold})
    }
    sales.sort((a,b)=>b.gold-a.gold)
    const limits=M.townLimits(s),counts=M.townCounts(s)
    const remain=k=>limits[k]?Math.max(0,limits[k]-counts[k]):Infinity
    const budget=sales.slice(0,Math.min(remain('actions'),remain('trade'))).reduce((sum,p)=>sum+p.gold,gold)
    let best=0,pick
    for(const type of M.recruitTypes(s)){
      const r=stats(M.twilightUnit(s,{type,side:0}))
      if(r.cost>budget)continue
      const reach=r.reach-1
      const sustain=!guards.some(u=>stats(u).heal>0)&&r.heal?10:0
      const power=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
      const value=(power+sustain+reach*(mode===3?17:9)+r.hp*(mode===2?.56:.24)+
        (r.mp+Number(!!r.mobility.fly)*2)*(mode===4?3:1))/r.cost**.88
      if(value>best){best=value;pick={type,cost:r.cost}}
    }
    if(!pick)return
    if(gold<pick.cost)return sales[0]?.a
    const goals=urgent?foes:front.filter(p=>!holds(s,p))
    const threat=goals.length?goals:foes
    cells.sort((a,b)=>near(a,threat)-near(b,threat)||d(a,chief)-d(b,chief))
    return {kind:'recruit',type:pick.type,...cells[0]}
  }
  function retreat(c){
    const {s,chief,own,defend,danger}=c
    if(!alive(chief)||!chief.mp||M.operationReserved(s,chief)||c.pressure<.38)return
    if(defend&&same(chief,c.home))return
    let best=danger(chief)-6,pick
    for(const p of M.moves(s,chief.id,true)){
      if(s.fog&&p.path.some(t=>!M.explored(s,t))||M.defensePreview(s,chief,p))continue
      const escort=own.filter(u=>u!==chief&&d(u,p)<=1).length
      const cover=M.terrainInfo(s,p.x,p.y,chief,p.z).defense
      const score=danger(p)+.65*p.cost-.14*cover-2*escort
      if(score<best){best=score;pick=post(chief,p)}
    }
    return pick
  }
  function intercept(c,aggressive){
    const {s,chief,own,exposed,foes,danger,ranks}=c
    const targets=aggressive?foes.filter(v=>exposed.includes(v)||c.front.some(p=>d(v,p)<=3)):exposed
    if(!targets.length)return
    let best=aggressive?7:12,pick
    for(const u of own){
      if(!alive(u)||u===chief)continue
      const r=ranks.get(u)
      const walk=u.mp===r.mp&&!M.operationReserved(s,u)
      const local=targets.filter(v=>d(v,u)<=r.reach+(walk?u.mp:0))
      if(!local.length)continue
      const cells=walk?M.moves(s,u.id,true):[]
      // Shortlist firing positions before pricing each exact exchange.
      for(const v of local){
        let cover=-Infinity,cell
        for(const p of [u,...cells]){
          if(!M.inReach(s,p,v,r.reach)||p!==u&&
            (s.fog&&p.path.some(t=>!M.explored(s,t))||M.defensePreview(s,u,p)))continue
          const terrain=M.terrainInfo(s,p.x,p.y,u,p.z).defense
          const score=.17*terrain+(p===u?3:0)+(d(p,v)>ranks.get(v).reach?6:0)+
            (d(p,chief)===1?4:0)-.25*danger(p,v)
          if(score>cover){cover=score;cell=p}
        }
        if(!cell)continue
        const a=cell===u?u:{...u,x:cell.x,y:cell.y,z:cell.z,mp:u.mp-cell.cost}
        for(const [i,w] of r.attacks.entries()){
          if(w.reach<d(a,v))continue
          const odds=M.forecast(s,a,v,w),risk=M.exchangeOdds(a,v,odds)
          if(M.operationReserved(s,u)&&risk.taken>u.hp*.25&&risk.kill<.93)continue
          const score=risk.dealt+42*risk.kill-1.1*risk.taken-42*risk.loss+
            (M.inReach(s,v,chief)?16:0)+cover
          if(score>best){best=score;pick=a===u?{kind:'attack',id:u.id,target:v.id,attack:i}:post(u,a)}
        }
      }
    }
    return pick
  }
  function relief(c){
    const {s,front,own,foes}=c
    for(const p of front){
      if(holds(s,p)){
        if(s.eco&&M.fortLevel(s,p)<1&&near(p,foes)<=7){
          const a={kind:'economy',op:'fortify',type:'village',x:p.x,y:p.y,z:p.z??0}
          if(M.economy.quote(s,a))return a
        }
        continue
      }
      if(s.units.some(u=>same(u,p))||M.atLayer(s,p.z).tiles[p.y][p.x]!=='v')continue
      const candidates=own.filter(u=>alive(u)&&u.type!=='leader'&&d(p,u)<=u.mp&&!M.operationReserved(s,u))
      candidates.sort((a,b)=>b.hp-a.hp||d(p,a)-d(p,b))
      for(const u of candidates){
        if(M.moves(s,u.id,true).some(q=>same(q,p)&&(!s.fog||q.path.every(t=>M.explored(s,t)))))return post(u,p)
      }
    }
  }
  function careless(c,cmd){
    if(!cmd||cmd.kind!=='attack')return false
    const {s,chief,danger}=c
    const u=c.own.find(v=>v.id===cmd.id),v=c.foes.find(v=>v.id===cmd.target)
    if(!v||!u||u!==chief&&!M.operationReserved(s,u))return false
    const duel=M.preview(s,u.id,v.id,cmd.attack)
    if(!duel?.defender)return false
    const risk=M.exchangeOdds(u,v,duel)
    if(v.type==='leader'&&c.m.mission==='commander'&&risk.kill>.85)return false
    const next=danger(u,risk.kill>.8?v:undefined)
    return risk.loss>.025||risk.taken>0&&risk.kill<.85&&
      (risk.taken+next>u.hp*.65||risk.taken>.22*u.hp)
  }
  function driver(start,mode){
    if(!Number.isInteger(mode)||!names[mode])throw Error('Invalid response')
    const round=start.round
    const prior=M.companyChoice(M.v4State(start),start.fog?M.v4Fog:M.v4Model).index
    const index=[prior,5,2,4,3,prior][mode]
    const spent=new Set()
    let purchasing=[2,3,4].includes(mode),preempt=[2,4,5].includes(mode)
    let retreating=mode===1,reinforcing=mode===4
    return function next(board=start){
      if(board.phase!=='playing'||board.side||board.round!==round)return null
      const s=M.v4Visible(board),c=context(s)
      const can=a=>a&&(!board.fog||a.kind!=='move'||M.moves(board,a.id).some(p=>same(p,a)))
      if(c.chief.hp<stats(c.chief).hp-8&&c.pressure>.23&&M.usable(s,c.chief,'potion'))
        return {kind:'use',id:c.chief.id,item:'potion'}
      if(purchasing){
        const a=reinforce(c,mode)
        if(can(a)&&(a.kind!=='recruit'||M.recruitCells(board).some(p=>same(a,p))))return a
        purchasing=false
      }
      if(retreating){
        retreating=false
        const a=retreat(c)
        if(can(a))return a
      }
      if(reinforcing){
        const a=relief(c)
        if(can(a))return a
        reinforcing=false
      }
      if(preempt){
        const a=intercept(c,mode!==2)
        if(can(a))return a
        preempt=false
      }
      // Withhold risky retaliation and leave a local reserve. The actor is
      // skipped in a read-only view, not marked spent on the real board.
      for(let i=0;i<=c.own.length;i++){
        const view=spent.size?M.v4Visible(board):board
        if(spent.size)view.units=board.units.map(u=>spent.has(u.id)?{...u,acted:true,mp:0}:u)
        const a=M.v4Command(view,index)
        const local=(mode===2||mode===3)&&a?.kind==='move'&&c.defend&&
          c.guards.length<=(mode===2?3:2)&&c.guards.some(v=>v.id===a.id)&&d(a,c.chief)>3
        if(!local&&!careless(c,a))return a
        if(spent.has(a.id))break
        spent.add(a.id)
      }
      return {kind:'end'}
    }
  }
  Object.assign(M,{v5Names:names,v5Context:context,v5State:state,v5Driver:driver,v5Careless:careless})
})()
