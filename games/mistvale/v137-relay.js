// Second pass. Evaluate an early mobilization against waiting for the
// strongest full program. If waiting, check the result of hall development
// five turns later before choosing the continuation.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const memories=new WeakMap()
  const names=['base','reserveCorps','advance','supply','pressure']
  M.v137bNames=names
  M.v137bCarry=(previous,current)=>{
    const memory=memories.get(previous)
    if(memory&&current)memories.set(current,memory)
    memories.delete(previous)
  }
  M.v137bModel=Object.freeze({version:'13.7b',weights:M.v137bWeights})
  const count=(a,f)=>a.reduce((n,u)=>n+Number(f(u)),0)
  // Visible inputs only. The second decision sees the *actual* army
  // after the first five rounds, including any interruptions.
  function frame(s){
    const c=M.v7Context(M.v4Visible(s)),v=c.s
    const f=M.v136Frame(s)
    return {...f,heroes:count(c.line,u=>!!u.hero),
      teachers:count(c.line,u=>!u.hero&&c.range.get(u).reach>=3),
      slots:M.recruitCells(s).length,hall:Number(M.economy.has(v,0,'hall')),
      veterans:count(c.line,u=>!!u.hero?.bond)}
  }
  M.v137bFeatures=(f,past,rules)=>{
    const then=past[0]??f
    const x=M.v137Features(f,past,rules)
    const [win,stall]=M.v137Value(x,M.v137Weights.critic)
    return [...x,win,stall,f.heroes/12,f.veterans/10,+!f.heroes,+!f.teachers,
      +!f.slots,f.slots/6,f.hall,(f.heroes-then.heroes)/10,(f.teachers-then.teachers)/4,
      Math.min(f.range/6,1)*stall,win*(1-stall),f.targets?f.shots/Math.max(1,f.troops):0]
  }
  M.v137bPick=(x,weights,round)=>{
    const arms=round===12?['advance']:['supply','pressure']
    let best='reserveCorps',top=weights.threshold
    for(const name of arms){
      const h=weights.heads[name]
      const value=h.w.reduce((n,w,i)=>n+w*x[i],0)
      const score=h.mean+weights.adapt*(value-h.mean)-weights.penalty*h.error
      if(score>top){top=score;best=name}
    }
    return best
  }
  // Restore a lost ranged teacher before paying for more recruits.
  // Keep normal recruitment prices and legal occupied-cell checks.
  function teacher(live){
    const {s,chief,threats,line,range,map}=M.v7Context(M.v4Visible(live))
    if(threats.length||chief.hp+9<range.get(chief).hp||line.length>=26||
      !M.economy.has(s,0,'hall')||map.limit-s.round<6||line.some(u=>!u.hero&&range.get(u).reach>=3))return
    const cell=M.recruitCells(live)[0]
    if(!cell)return
    const picks=M.recruitTypes(s).map(type=>({type,r:M.stats(M.twilightUnit(s,{type,side:0}))}))
      .filter(p=>p.r.reach>=3).sort((a,b)=>a.r.cost-b.r.cost)
    const p=picks[0]
    if(p)return M.v11Orders.pay(s,{kind:'recruit',type:p.type,...cell},{gold:p.r.cost},5)
  }
  function play(s,base,name,track){
    const age=s.round-(name==='advance'?12:16)
    const record=k=>track?.(name+'/'+k)
    if(name==='pressure'&&s.round>=23&&s.round<=39){
      const tactic=s.round<27?'lock':s.round<32?'column':'burst'
      const c=M.v7Context(M.v4Visible(s))
      if(c.threats.length<2&&c.chief.hp>=26){
        const note=k=>record('front/'+k)
        base=tactic==='lock'?M.v137Operation(s,base,tactic,note):M.v136Option(s,base,tactic,note)
      }
    }
    if(age<0||age>=M.v137Duration('reserveCorps'))return base
    const company=M.v137Execute(s,base,'reserveCorps',age,k=>record(k.slice('reserveCorps/'.length)))
    if(name==='reserveCorps'||base===company)return company
    let left=5
    return {...company,next(live=s){
      if(left>0){
        left--
        const a=teacher(live)
        if(a){record('restore/'+(a.op??a.kind));return a}
        left=0
      }
      return company.next(live)
    }}
  }
  M.v137bTurn=(s,model=M.v137bModel,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const base=M.v135Turn(s,M.v135Model,search)
    if(!base||running&&!running())return wrap(null)
    const {seat,round,chapter}=s
    const mem=model.memory??memories.get(s)??{}
    if(!model.memory)memories.set(s,mem)
    if(mem.seat!==seat||mem.chapter!==chapter||mem.round!==round&&mem.round!==round-1){
      Object.assign(mem,{seat,chapter,round:0,history:[],name:'reserveCorps'})
    }
    if(mem.round!==round){
      mem.round=round
      if(round>=6&&round<=21){
        const f=frame(s)
        if(round===12||round===21&&mem.name!=='advance'){
          const rules=M.stageConfig(s.config,s.chapter)
          const x=M.v137bFeatures(f,mem.history,rules)
          const choice=model.fixed?(round===12?model.fixed==='advance'?'advance':'reserveCorps':model.fixed):
            M.v137bPick(x,model.weights,round)
          mem.name=choice
          model.decision?.({round,x,choice})
        }
        mem.history.push(f)
        if(mem.history.length>6)mem.history.shift()
      }
    }
    const early=mem.name==='advance',end=early?32:mem.name==='pressure'?40:36
    const name=round<(early?12:16)||round>=end?'base':mem.name
    const driver=name==='base'?base:play(s,base,name,model.track)
    model.trace?.({round,name,paused:name!=='base'&&driver===base})
    return wrap({...driver,index:names.indexOf(name),plan:{name},next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.round!==round||live.side||live.seat!==seat)return null
      return driver.next(live)
    }})
  }
})()
