// Semi-Markov controller. A choice is a finite program, not the next
// order. Only public observations enter memory. No work on live state
// until the engine accepts a command. Scores are never written to saves.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const clamp=x=>Math.max(-1,Math.min(1,x))
  const dot=(x,w)=>w.reduce((n,v,i)=>n+v*x[i],0)
  const rate=(x,w)=>Math.max(0,Math.min(1,dot(x,w)))
  M.v137Features=(f,past,rules)=>{
    const before=past.at(-4)??past[0]??f,early=past.at(-7)??past[0]??f
    const last=[...past.slice(-5),f]
    const peak=Math.max(...last.map(t=>t.opposition))
    const seen=last.filter(t=>t.targets).length/last.length
    const stagnant=last.filter(t=>!t.shots&&t.troops>=6).length/last.length
    const reach=Math.max(...last.map(t=>t.approach))
    const crowd=f.home/Math.max(1,f.troops)
    const local=f.hp/(f.hp+Math.max(peak,f.opposition)+180)
    return [...M.v136Inputs(f),+(rules.size===4),+(rules.fog==='all'),+(rules.richness===1),
      +(rules.richness===3),+!rules.townLimits?.actions,+(rules.townLimits?.actions===2),
      ...[0,1,2,3,4,5].map(i=>+(i===rules.race)),seen,stagnant,crowd*stagnant,
      clamp((f.hp-before.hp)/220),clamp((f.hp-early.hp)/280),clamp((f.troops-before.troops)/9),
      clamp((f.income-early.income)/16),clamp((f.gold-before.gold)/80),
      clamp((f.opposition-before.opposition)/300),clamp((peak-f.opposition)/300),
      clamp((f.pressure-before.pressure)/5),clamp((early.distance-f.distance)/14),
      clamp((f.push-early.push)/6),clamp((f.range-before.range)/6),clamp((f.lord-before.lord)/24),
      clamp((reach-f.approach)/6),local,local*f.fog,clamp(f.income/(12+f.troops*2)),
      clamp(f.gold/135)*crowd,clamp(f.range/10)*stagnant]
  }
  M.v137Value=(x,critic)=>[rate(x,critic.win),rate(x,critic.timeout)]
  M.v137Select=(f,past,rules,weights,profile,at=f.round)=>{
    const arms=weights.windows[at]
    if(!arms||at<profile.from||at>profile.to||f.left<2)return 'base'
    const x=M.v137Features(f,past,rules)
    const [win,stall]=M.v137Value(x,weights.critic)
    if(win>profile.protect||f.lord<21||f.threats>=3)return 'base'
    const v=[...x,win,stall]
    let best='base',top=profile.floor-profile.urgency*stall
    for(const name of arms){
      const compareWait=profile.wait&&name==='council'
      const head=weights.heads[compareWait?'advance':name]
      if(!compareWait&&head.mean<profile.cutoff)continue
      // Shrink noisy conditional effects towards the paired population
      // mean. Require an advantage over the zero-value incumbent.
      const gain=dot(v,head.return),cost=dot(v,head.loss)
      const score=head.mean+(gain-head.mean)*profile.adapt-
        profile.penalty*Math.max(0,cost)-profile.uncertainty*head.error
      if(score>top){best=name.replace(/^last-/,'');top=score}
    }
    return best
  }
  const memories=new WeakMap()
  // The browser commits each accepted order to a new structured clone.
  // Move the private record forward without changing the save or undo data.
  M.v137Carry=(previous,current)=>{
    const record=memories.get(previous)
    if(record&&current)memories.set(current,record)
    memories.delete(previous)
  }
  M.v137Memory=()=>({history:[]})
  M.v137Model=Object.freeze({version:'13.7',prior:M.v135Model,weights:M.v137Weights})
  M.v137Turn=(s,model=M.v137Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const base=M.v135Turn(s,model.prior,search)
    if(!base||running&&!running())return wrap(null)
    const {round,seat}=s
    const mem=model.memory??memories.get(s)??M.v137Memory()
    if(!model.memory)memories.set(s,mem)
    const stage=M.stageConfig(s.config,s.chapter)
    const {weights}=model,profile=model.profile??weights.profile
    if(mem.seat!==seat||mem.chapter!==s.chapter||mem.profile!==profile||
      mem.round!==round&&mem.round!==round-1){
      Object.assign(mem,{round:null,history:[],chapter:s.chapter,seat,profile,plan:'base',start:0,until:0})
    }
    if(mem.round!==round){
      const f=M.v136Frame(s)
      let name=mem.plan,start=mem.start
      if(round>=mem.until){
        name=M.v137Select(f,mem.history,stage,weights,profile)
        start=round
        mem.until=round+(name==='base'?1:M.v137Duration(name))
      }else if(model.reconsider){
        // Experimental ablation only. Apply the same model at each tick
        // in the same window, with the original program's elapsed time.
        name=M.v137Select(f,mem.history,stage,weights,profile,start)
        if(M.v137Step(name,round-start)==='base')name='base'
      }
      const arm=M.v137Step(name,round-start)
      Object.assign(mem,{round,plan:name,start})
      mem.history.push(f)
      if(mem.history.length>7)mem.history.shift()
      mem.trace={round,plan:name,start,arm,pause:false}
    }
    const name=mem.plan
    const driver=M.v137Execute(s,base,name,round-mem.start,model.track)
    mem.trace.pause=name!=='base'&&driver===base
    model.trace?.({...mem.trace})
    return wrap({...driver,index:M.v137Names.indexOf(name),plan:{name},next(live=s){
      if(running&&!running()||live.round!==round||live.phase!=='playing'||live.side||live.seat!==seat)return null
      return driver.next(live)
    }})
  }
})()
