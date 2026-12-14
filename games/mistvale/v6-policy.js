// A response to the board left by the actual last attack. Earlier
// simulations cannot know which defenders survive to the end of a turn.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d}=M
  const lord=s=>s.units.find(u=>u.type==='leader'&&!u.side)
  const end={kind:'end'}
  const usable=(s,item)=>M.usable(s,lord(s),item)
  const economy=(op,type,extra)=>({kind:'economy',op,type,...extra})
  const materials=['gem','crystal','metal','stone','wood']
  // Only deterministic transactions can be batched. Every command goes
  // through the same engine limits and checks as a human player's order.
  function proposal(s,build){
    const copy=M.strategyFork(s,0),actions=[]
    function take(a){
      if(!a||actions.length>=22||!M.act(copy,a))return false
      actions.push(a)
      return true
    }
    return build(copy,take)&&actions.length?actions:null
  }
  function raise(s,gold,keep,take){
    if(s.gold[0]>=gold)return true
    if(!s.eco)return false
    const stock=M.ecoStock(s,0)
    for(const k of materials){
      while(stock[k]>(keep[k]??0)&&s.gold[0]<gold){
        const price=M.economy.prices(s,k).sell
        const amount=[5,3,1].find(n=>n<=stock[k]-(keep[k]??0)&&
          (n===1||s.gold[0]+(n-1)*price<gold))
        if(!take(economy('sell',k,{amount})))break
      }
      if(s.gold[0]>=gold)return true
    }
    return false
  }
  function pay(s,cost,take){
    const stock=M.ecoStock(s,0)
    const needed=materials.reduce((x,k)=>x+Math.max(0,(cost[k]??0)-stock[k])*M.economy.prices(s,k).buy,cost.gold??0)
    if(!raise(s,needed,cost,take))return false
    for(const k of materials)while(stock[k]<(cost[k]??0)){
      if(!take(economy('buy',k)))return false
    }
    return true
  }
  function workshop(s,type,op='craft'){
    return proposal(s,(copy,take)=>{
      const id=lord(copy).id,train=op==='train'
      if(train||!usable(copy,type)){
        if(!copy.eco||!train&&copy.bag[type])return
        const {cost,need}=(train?M.economy.courses:M.economy.recipes)[type]
        if(!M.economy.has(copy,0,need)){
          if(!pay(copy,M.ecoBuildings[need].cost,take)||!take(economy('build',need)))return
        }
        if(!pay(copy,cost,take)||!take(economy(op,type,train?{id}:{})))return
      }
      return train||take({kind:type==='cloak'?'equip':'use',item:type,id})
    })
  }
  function options(s,c){
    const plans=[],seen=new Set()
    function add(type,path){
      const key=JSON.stringify(path)
      if(path&&!seen.has(key)){plans.push({type,path});seen.add(key)}
    }
    const {chief,exposed}=c
    const cells=M.recruitCells(s)
    if(cells.length){
      // Front-line guards screen only on a shortest ray to the shooter.
      // Consider a cheaper pair as well as the strongest single recruit.
      const ranked=[]
      for(const type of M.recruitTypes(s))for(const p of cells){
        const u=M.twilightUnit(s,{type,side:0,...p}),r=stats(u)
        const unit={...u,hp:r.hp}
        const shield=exposed.filter(v=>M.canScreen(v,chief,unit)).length
        const front=exposed.filter(v=>d(v,p)<d(v,chief)).length
        const merit=r.hp+shield*13+front*8+Number(!!M.auraOf?.(unit))*10
        ranked.push({cost:r.cost,merit,a:{kind:'recruit',type,...p}})
      }
      ranked.sort((a,b)=>b.merit-a.merit||a.cost-b.cost)
      const affordable=ranked.filter(r=>r.cost<=s.gold[0])
      const reserve={}
      if(s.tide?.cargo)M.tideCargo.forEach(([k,n],i)=>{if(s.tide.cargo[i]<3)reserve[k]=n})
      for(const [i,order] of [affordable,ranked,ranked.slice().sort((a,b)=>a.cost-b.cost||b.merit-a.merit)].entries()){
        const recruits=proposal(s,(copy,take)=>{
          for(let n=0;n<=(i===2?2:0);n++){
            const r=order.find(r=>M.recruitCells(copy).some(p=>!d(p,r.a)))
            if(!r||!raise(copy,r.cost,n?reserve:{},take)||!take(r.a))return n>0
            if(!M.recruitCells(copy).length)break
          }
          return true
        })
        while(recruits?.at(-1)?.op==='sell')recruits.pop()
        if(recruits?.length)add(20+i,recruits)
      }
    }
    if(chief.gear!=='phoenix'){
      if(usable(s,'phoenix'))add(23,[{kind:'equip',item:'phoenix',id:chief.id}])
      if(chief.gear!=='cloak')add(24,workshop(s,'cloak'))
    }
    if(chief.hp<stats(chief).hp-5)add(25,workshop(s,'potion'))
    if(!chief.training?.attribute)add(26,workshop(s,'vigor','train'))
    if(s.eco&&M.capitalLevel(s,0)===1){
      add(27,proposal(s,(copy,take)=>pay(copy,M.capitalPaths.citadel.stages[0].cost,take)&&
        take(economy('capital','citadel'))))
    }
    // A last movement instead of another purchase. Only legal, known
    // ground is considered. Never open a defended keep to save the lord.
    if(!c.defend&&chief.mp&&!chief.acted&&!M.operationReserved(s,chief)){
      const cells=M.moves(s,chief.id,true).filter(p=>!M.defensePreview(s,chief,p)&&
        (!s.fog||p.path.every(t=>M.explored(s,t))))
      const merit=p=>M.evasion(s,{...chief,x:p.x,y:p.y})-2*c.danger(p)-
        4*exposed.filter(v=>d(v,p)<d(v,chief)).length
      for(const p of cells.sort((a,b)=>merit(b)-merit(a)).slice(0,2))
        add(28,[{kind:'move',id:chief.id,x:p.x,y:p.y,z:p.z}])
    }
    return plans
  }
  function reply(s,path,k,statsOut){
    const seed=(Math.imul(0x9e3779b9,k+41)^Math.imul(0x85ebca6b,s.round))>>>0
    const board=M.strategyFork(s,seed),mask=board.fog,hidden=mask?.some(row=>row?.includes('1'))
    const ids=new Set(board.units.filter(u=>!u.side).map(u=>u.id))
    let losses=0,damage=0,commands=0
    function play(a){
      if(!a||++commands>6*board.units.length+150)return false
      const events=M.act(board,a)
      if(!events)return false
      if(hidden)board.fog=mask
      for(const e of events)if(e.kind==='death'&&ids.delete(e.id))losses++
      for(const u of board.units)if(!u.side)ids.add(u.id)
      return true
    }
    for(const a of path)if(!play(a))return null
    if(board.phase==='playing'&&!play(end))return null
    while(board.phase==='playing'&&board.round===s.round&&board.side){
      if(!play(M.ai(board)))return null
    }
    statsOut.samples++
    statsOut.commands+=commands
    const u=lord(board),hp=u?u.hp/stats(u).hp:0
    if(!u||board.phase==='lost')return {score:-5,hp:0,loss:true}
    damage=Math.max(0,lord(s).hp-u.hp)
    const success=board.phase==='won'&&!hidden
    const material=board.units.reduce((n,v)=>n+(v.side?-1:1)*M.strategyUnit(board,v),0)
    const score=(success?3:0)+hp-.016*damage-.12*losses+.17*Math.tanh(material/650)
    return {score,hp,damage,loss:false}
  }
  function* protect(live,out){
    const s=M.v4Visible(live),c=M.v5Context(s)
    if(!c.exposed.length||c.pressure<.34)return []
    const base={type:out.variant,path:[],results:[]}
    for(let k=0;k<3;k++){
      yield
      const res=reply(s,[],k,out)
      if(!res)return []
      base.results.push(res)
    }
    const critical=base.results.some(t=>t.loss||t.hp<.38&&t.damage>0)||
      base.results.reduce((sum,t)=>sum+t.damage,0)>c.chief.hp
    if(!critical)return []
    const plans=options(s,c)
    if(!plans.length)return []
    function grade(p){
      const scores=p.results.map(r=>r.score)
      const mean=scores.reduce((a,b)=>a+b,0)/scores.length
      return .64*mean+.36*Math.min(...scores)-.022*p.path.length-.025*Number(p.path.length>0)
    }
    const rank=(a,b)=>grade(b)-grade(a)
    for(const p of plans){
      p.results=[]
      for(let k=0;k<3;k++){
        yield
        p.results.push(reply(s,p.path,k,out)??{score:-5})
      }
    }
    const finalists=[base,...plans.sort(rank).slice(0,2)]
    for(const p of finalists)for(let k=3;k<5;k++){
      yield
      p.results.push(reply(s,p.path,k,out)??{score:-5})
    }
    const best=finalists.sort(rank)[0]
    if(grade(best)<=grade(base)+.08)return []
    out.variant=best.type
    return best.path
  }
  function wrap(start,turn){
    if(!turn)return null
    const round=start.round,out={...turn}
    const move=start.fieldwork?.kind==='ice'?M.iceOrders(start,turn.next):turn.next
    let queue
    function* order(s){
      if(s.side||s.round!==round||s.phase!=='playing')return null
      if(!queue){
        const a=move(s)
        if(a?.kind!=='end')return a
        queue=yield* protect(s,out)
      }
      return queue.shift()??end
    }
    out.next=(s=start)=>{
      const it=order(s)
      let step
      do{step=it.next()}while(!step.done)
      return step.value
    }
    out.nextAsync=async(s,running)=>{
      const it=order(s)
      let startTime=performance.now()
      while(running()){
        const step=it.next()
        if(step.done)return step.value
        if(performance.now()-startTime>=25){
          await new Promise(done=>setTimeout(done,0))
          startTime=performance.now()
        }
      }
      return null
    }
    return out
  }
  function v6Turn(s,model=M.v5Model,search=true,running){
    const turn=M.v5Turn(s,model,search,running)
    return running?Promise.resolve(turn).then(t=>wrap(s,t)):wrap(s,turn)
  }
  Object.assign(M,{v6Turn})
})()
