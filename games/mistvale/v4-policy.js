// Public features only. The mission executor knows how to operate switches
// and objectives. Neither a book key nor a chapter number enters the Q net.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d}=M
  const fraction=s=>{
    const p=M.progress(s)
    return Math.min(1,p.current/Math.max(1,p.required))
  }
  function v4State(state){
    const s=M.v4Visible(state),map=M.mapOf(s)
    const own=s.units.filter(u=>!u.side),enemy=s.units.filter(u=>u.side)
    const leader=own.find(u=>u.type==='leader')
    const ranks=new Map(s.units.map(u=>[u,stats(u)]))
    const total=(xs,f)=>xs.reduce((n,u)=>n+Number(f(u,ranks.get(u))),0)
    const avg=(xs,f)=>total(xs,f)/Math.max(1,xs.length)
    const near=(u,xs)=>Math.min(20,...xs.map(v=>d(u,v)))
    const defend=map.mission==='hold'||!!map.defendKeep
    const goals=map.landmarks??map.beacons??[]
    const accessible=goals.filter(p=>!s.fog||M.explored(s,p))
    const bag=Object.entries(s.bag??{}).filter(([,v])=>v)
    const x=[s.round/map.limit,(map.limit-s.round+1)/12,s.round===1,fraction(s),
      defend,map.mission==='commander',map.mission==='villages'||map.mission==='beacons',
      !!s.dispatch,goals.length/5,avg(accessible,p=>near(p,own))/10,
      avg(accessible,p=>near(p,enemy))/10,!!map.portals?.length,!!s.fog,
      map.w/25,map.h/20,s.gold[0]/60,M.income(s,0)/20,M.recruitCells(s).length/4,
      M.recruitTypes(s).length/10,bag.length/5,!!s.bag.potion,!!s.bag.elixir,
      avg(own,u=>!!M.operationReserved(s,u)),avg(own,u=>!!u.gear),
      own.length/(own.length+enemy.length),Math.min(1,near(leader,enemy)/8)]
    for(const [us,them] of [[own,enemy],[enemy,own]]){
      const boss=us.find(u=>u.type==='leader')
      const danger=(u,r)=>them.some(v=>d(u,v)<=r.mp+r.reach)
      x.push(us.length/10,total(us,u=>u.hp)/400,avg(us,(u,r)=>u.hp/r.hp),
        boss?boss.hp/ranks.get(boss).hp:0,boss?near(boss,them)/15:1,
        avg(us,u=>near(u,them))/10,avg(us,u=>near(u,them)<=2),
        avg(us,u=>!!u.branch),avg(us,u=>!!u.hero),avg(us,(u,r)=>r.hp)/75,
        avg(us,(u,r)=>r.mp)/9,avg(us,(u,r)=>r.reach)/4,
        avg(us,(u,r)=>r.reach>=3),avg(us,(u,r)=>r.heal>0),
        avg(us,(u,r)=>!!r.mobility.fly),avg(us,(u,r)=>r.mobility.water==='aquatic'),
        avg(us,(u,r)=>r.attacks.some(w=>w.magic)),avg(us,(u,r)=>Math.max(...r.attacks.map(w=>w.damage*w.strikes)))/40,
        avg(us,u=>M.evasion(s,u))/70,avg(us,danger),
        avg(us,(u,r)=>them.some(v=>M.inReach(s,u,v,r.reach))),
        avg(us,u=>u.hp<=.5*ranks.get(u).hp),
        avg(us,u=>us.some(v=>v!==u&&d(u,v)===1)),
        avg(us,u=>!!u.z),avg(us,u=>!!u.guard))
    }
    return x.map(v=>Math.round(10000*Math.min(2,Math.max(-2,Number(v))))/10000)
  }
  // Active search can try intervening before a mission move. A formation
  // can decline this option if a pickup or combat would delay the mission.
  function initiative(s){
    const own=s.units.filter(u=>!u.side&&!u.acted&&!u.guard)
    const foes=s.units.filter(u=>u.side),m=M.mapOf(s)
    const lord=s.units.find(u=>!u.side&&u.type==='leader')
    let best=17,choice
    for(const u of own){
      if(M.operationReserved(s,u))continue
      const rank=stats(u)
      const advance=u.mp===rank.mp&&u.type!=='leader'
      const close=foes.filter(v=>d(u,v)<=rank.reach+(advance?u.mp:0))
      if(!close.length)continue
      const points=advance?[u,...M.moves(s,u.id,true)]:[u]
      for(const p of points){
        if(p!==u&&(s.fog&&p.path.some(t=>!M.explored(s,t))||M.defensePreview?.(s,u,p)))continue
        const a=p===u?u:{...u,x:p.x,y:p.y,z:p.z,mp:u.mp-p.cost}
        for(const v of close){
          if(!M.inReach(s,p,v,rank.reach))continue
          const chief=v.type==='leader'&&m.mission==='commander'
          const urgent=d(v,lord)<=stats(v).reach+1
          for(const [attack,w] of rank.attacks.entries()){
            if(d(p,v)>w.reach)continue
            const f=M.forecast(s,a,v,w),r=M.exchangeOdds(a,v,f)
            const pressure=foes.filter(b=>b!==v&&d(b,p)<=stats(b).reach+1).length
            const score=r.dealt+36*r.kill-1.1*r.taken-(u===lord?135:42)*r.loss+
              (chief?45+105*r.kill:urgent?19:0)+M.evasion(s,a)*.1+
              (p===u?5:0)+(f.defender?0:5)-pressure*(chief?2:8)
            if(score<=best)continue
            best=score
            choice=p===u?{kind:'attack',id:u.id,target:v.id,attack}:
              {kind:'move',id:u.id,x:p.x,y:p.y,z:p.z}
          }
        }
      }
    }
    return choice
  }
  function supplies(s){
    const m=M.mapOf(s)
    if(!s.bag||!m.loot)return
    const gear=['prism','cloak','boots','bell','medal','phoenix']
    const caches=m.loot.filter((p,i)=>!s.taken.includes(i)&&M.explored(s,p)&&
      gear.includes(p.item)&&!M.wildAt?.(s,p))
    if(!caches.length)return
    let best=0,cmd
    for(const u of s.units){
      if(u.side||u.acted||u.guard||!u.mp||u.type==='leader'||M.operationReserved(s,u))continue
      const nearby=caches.filter(p=>d(p,u)<=u.mp)
      if(!nearby.length)continue
      for(const p of M.moves(s,u.id,true)){
        const item=nearby.find(q=>!d(p,q))
        if(!item||s.fog&&p.path.some(q=>!M.explored(s,q))||M.defensePreview?.(s,u,p))continue
        const risk=s.units.some(v=>v.side&&M.inReach(s,v,p))
        const value=10-p.cost+(item.item==='boots'?4:0)-Number(risk)*6+(u.mp>p.cost?2:0)
        if(value>best){
          best=value
          cmd={kind:'move',id:u.id,x:p.x,y:p.y,z:p.z}
        }
      }
    }
    return cmd
  }
  // A threatened keep can exchange surplus materials for a screen. Do
  // not commit resources earmarked for engineering or trade objectives.
  function muster(s){
    const m=M.mapOf(s),left=m.limit-s.round
    if(!left||!s.eco||m.works||m.front==='trade'||m.mission==='foundry'||s.tide)return
    const lord=s.units.find(u=>!u.side&&u.type==='leader')
    const foes=s.units.filter(v=>v.side&&!v.guard)
    const own=s.units.filter(v=>!v.side)
    if(!lord||!foes.length||own.length>=Math.min(13,foes.length+5))return
    const cells=M.recruitCells(s)
    if(!cells.length)return
    const closest=p=>Math.min(...foes.map(v=>d(p,v)))
    const army=M.recruitTypes(s)
    if(!army.length)return
    const urgent=closest(lord)<=8||own.length<=4
    const stock=M.ecoStock(s,0),sale=[]
    for(const type of ['gem','crystal','metal','wood','stone']){
      const spare=stock[type]-(urgent?0:2)
      for(const amount of [5,3,1]){
        if(amount>spare)continue
        const action={kind:'economy',op:'sell',type,amount}
        const q=M.economy.quote(s,action)
        if(q){sale.push({action,gold:q.gold});break}
      }
    }
    sale.sort((a,b)=>b.gold-a.gold)
    const limits=M.townLimits(s),counts=M.townCounts(s)
    const remaining=k=>limits[k]?Math.max(0,limits[k]-counts[k]):Infinity
    const budget=sale.slice(0,Math.min(remaining('actions'),remaining('trade')))
      .reduce((v,x)=>v+x.gold,s.gold[0])
    const needHeal=urgent&&!own.some(u=>stats(u).heal)
    let best=-1,type,cost
    for(const t of army){
      const r=stats(M.twilightUnit(s,{type:t,side:0}))
      if(r.cost>budget)continue
      const shots=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
      const value=(r.hp*(urgent?.38:.21)+shots+12*(r.reach-1)+r.mp*1.8+
        (needHeal&&r.heal?16:0))/r.cost**.77
      if(value>best){best=value;type=t;cost=r.cost}
    }
    if(!type)return
    if(s.gold[0]<cost)return sale[0]?.action
    cells.sort((a,b)=>closest(a)-closest(b))
    return {kind:'recruit',type,...cells[0]}
  }
  function retreat(s){
    const m=M.mapOf(s)
    if(m.mission==='hold'||m.defendKeep)return
    const lord=s.units.find(u=>!u.side&&u.type==='leader')
    if(!lord||lord.acted||!lord.mp||lord.mp!==stats(lord).mp||M.operationReserved(s,lord))return
    const foes=s.units.filter(u=>u.side)
    function danger(p){
      const friends=s.units.filter(u=>!u.side&&u!==lord&&d(p,u)<=1)
      let n=0
      for(const v of foes){
        const r=stats(v),gap=d(v,p)-r.reach
        if(gap>r.mp||v.guard&&gap>0)continue
        n+=Math.max(...r.attacks.map(w=>w.strikes*w.damage))*(gap<=0?.76:gap<4?.53:.25)
      }
      return n-3*friends.length
    }
    if(danger(lord)<lord.hp*.55)return
    let best=danger(lord)-10,cmd
    for(const p of M.moves(s,lord.id,true)){
      if(s.fog&&p.path.some(q=>!M.explored(s,q))||M.defensePreview?.(s,lord,p))continue
      const risk=danger(p)+p.cost*.6-.1*M.evasion(s,{...lord,x:p.x,y:p.y})
      if(risk<best){
        best=risk
        cmd={kind:'move',id:lord.id,x:p.x,y:p.y,z:p.z}
      }
    }
    return cmd
  }
  function driver(s,index,variant){
    const round=s.round
    let prep=variant
    return function next(board=s){
      if(board.phase!=='playing'||board.side||board.round!==round)return null
      if(prep){
        const view=M.v4Visible(board)
        const a=prep===1?initiative(view):prep===2?supplies(view):prep===3?muster(view):retreat(view)
        if(a&&(a.kind!=='move'||!board.fog||M.moves(board,a.id).some(p=>!d(a,p))))return a
        prep=0
      }
      return M.v4Command(board,index)
    }
  }

  // The same synthetic draws are shared by competing plans. They are
  // independent of the real seed and also of the book and chapter.
  function sample(s,mode,variant,k){
    const stream=(Math.imul(s.round,0x85ebca6b)^Math.imul(k+11,0x9e3779b9))>>>0
    const copy=M.strategyFork(s,stream),next=driver(copy,mode,variant)
    const alive=new Set(copy.units.filter(u=>!u.side).map(u=>u.id))
    let casualties=0
    const actions=[]
    const uncertain=!!copy.fog?.some(row=>row?.includes('1'))
    const mask=copy.fog
    while(copy.phase==='playing'&&copy.round===s.round){
      const cmd=copy.side?M.ai(copy):next(copy)
      if(!cmd||actions.length>6*copy.units.length+180)return null
      const events=M.act(copy,cmd)
      if(!events)return null
      // Never disclose loot or enemies to later orders in this projection.
      // The actual scout reveals the cells when the live action executes.
      if(uncertain)copy.fog=mask
      actions.push(cmd)
      for(const e of events){
        if(e.kind==='recruit'&&!copy.units.find(u=>u.id===e.id)?.side)alive.add(e.id)
        if(e.kind==='death'&&alive.delete(e.id))casualties++
      }
    }
    return {copy,casualties,uncertain,commands:JSON.stringify(actions),count:actions.length}
  }
  function evaluate(s,trial,model){
    const {copy,casualties}=trial,m=M.mapOf(s)
    if(copy.phase==='lost')return -3
    const lord=copy.units.find(u=>!u.side&&u.type==='leader')
    const hp=lord?lord.hp/stats(lord).hp:0
    if(copy.phase==='won'&&!trial.uncertain){
      const swift=copy.round*5<=m.limit*2&&casualties<=1&&hp>=.75
      return 2.3+.4*Number(swift)+hp*.15+.15/(1+casualties)
    }
    let material=0,pressure=0
    for(const u of copy.units){
      material+=(u.side?-1:1)*M.strategyUnit(copy,u)
      if(!u.side&&u.type!=='leader'){
        for(const v of copy.units)if(v.side&&M.inReach(copy,v,u)){
          pressure+=Math.min(1,18/u.hp)
          break
        }
      }
    }
    const progress=trial.uncertain&&copy.phase==='won'?0:fraction(copy)-fraction(s)
    const q=copy.phase==='playing'?M.companyChoice(v4State(copy),model).q:0
    const finish=m.limit-s.round<=2
    const home=lord&&copy.units.some(v=>v.side&&d(lord,v)<=stats(v).reach)
    const health=.32*hp-.24*Number(hp<.4)-.11*Number(home)
    const advantage=.77*Math.tanh(material/700)-.09*casualties-.028*pressure
    return (finish?1.6:.9)*progress+health+advantage+.28*q
  }
  function* choose(s,model,search){
    if(!model||s.side||s.phase!=='playing'||s.config||s.vintage||s.atlas!==3)return null
    const x=v4State(s),prior=M.companyChoice(x,model)
    const ranked=M.v4Names.map((_,i)=>i).sort((a,b)=>prior.values[b]-prior.values[a])
    let best={mode:prior.index,variant:0},samples=0,commands=0
    if(search){
      const publicState=M.v4Visible(s)
      const busy=publicState.units.length>=17
      const plans=ranked.slice(0,busy?3:5).map(mode=>({mode,variant:0}))
      if(!plans.some(p=>p.mode===0))plans.push({mode:0,variant:0})
      plans.push({mode:ranked[0],variant:1})
      if(M.mapOf(s).loot?.some((p,i)=>!s.taken.includes(i)&&M.explored(s,p)&&p.item!=='fragment'))
        plans.push({mode:ranked[0],variant:2})
      if(muster(publicState))plans.push({mode:ranked[0],variant:3})
      if(retreat(publicState))plans.push({mode:2,variant:4})
      // Without contacts, avoid projecting an uncontested enemy phase.
      if(!s.fog||publicState.units.some(u=>u.side)||!s.fog.some(row=>row?.includes('1'))){
        const seen=new Map(),remaining=[]
        for(const plan of plans){
          yield
          const trial=sample(publicState,plan.mode,plan.variant,0)
          if(!trial)continue
          samples++
          commands+=trial.count
          const regularizer=prior.values[plan.mode]*.2-(plan.variant ? .025:0)
          const same=seen.get(trial.commands)
          if(same){
            if(same.regularizer<regularizer)Object.assign(same,plan,{regularizer})
            continue
          }
          const option={...plan,regularizer,scores:[evaluate(publicState,trial,model)]}
          seen.set(trial.commands,option)
          remaining.push(option)
        }
        const merit=p=>p.regularizer+p.scores.reduce((a,b)=>a+b,0)/p.scores.length
        remaining.sort((a,b)=>merit(b)-merit(a))
        const finalists=remaining.slice(0,busy?2:3)
        if(finalists.length>1){
          for(const p of finalists)for(let k=1;k<=(busy?1:2);k++){
            yield
            const trial=sample(publicState,p.mode,p.variant,k)
            if(!trial){p.scores.push(-3);continue}
            samples++
            commands+=trial.count
            p.scores.push(evaluate(publicState,trial,model))
          }
        }
        if(finalists.length)best=finalists.sort((a,b)=>merit(b)-merit(a))[0]
      }
    }
    const {mode,variant}=best
    return {index:mode,variant,samples,commands,plan:{name:M.v4Names[mode]},next:driver(s,mode,variant)}
  }
  // The browser can yield between simulations and cancel before the next
  // real command. The number and order of samples are independent of FPS.
  async function cooperative(iter,running){
    let started=performance.now()
    for(;;){
      if(!running())return null
      const step=iter.next()
      if(step.done)return step.value
      if(performance.now()-started>=25){
        await new Promise(resolve=>setTimeout(resolve,0))
        started=performance.now()
      }
    }
  }
  function v4Turn(s,model=s.fog&&M.v4Fog||M.v4Model,search=true,running){
    const iter=choose(s,model,search)
    if(running)return cooperative(iter,running)
    let step
    do{step=iter.next()}while(!step.done)
    return step.value
  }
  Object.assign(M,{v4State,v4Turn})
})()
