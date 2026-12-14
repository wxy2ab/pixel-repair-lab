// V9. Score the resource investment, the line that survives the next
// reply, and the time left to finish. Rebuild real orders on each call.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
  const prices={wood:2,gem:5,stone:2,metal:4,crystal:5,gold:1}
  const value=stock=>sum(Object.keys(prices),k=>prices[k]*(stock[k]??0))
  const elite=u=>u.gear==='drakeplate'
  function assess(s,dead,hidden){
    if(s.phase==='lost')return -50000
    if(s.phase==='won'&&!hidden)return 50000-450*dead-s.round
    const c=M.v7Context(s),{map,chief,foes,line,range,ranked}=c
    const due=map.limit*.4-s.round,fast=due>=0
    const baseGoals=ranked.map(r=>r.goal).filter(Boolean)
    const goals=baseGoals.length?baseGoals:foes
    const advance=sum(line,u=>{
      if(!goals.length)return 0
      const r=range.get(u)
      const steps=Math.max(0,Math.min(...goals.map(v=>d(u,v)))-r.reach)/r.mp
      return (elite(u)?1.4:.75)*(70/(.9+steps)+Math.max(0,8-steps)*3)
    })
    const production=value(M.economy.production(s,0))+M.income(s,0)-M.ecoIncome(s,0)
    const capital=production*Math.max(.4,Math.min(4,4-s.round*.22))+
      Math.min(150,value(M.ecoStock(s,0))+s.gold[0])*.19
    const army=sum(line,u=>M.strategyUnit(s,u)*.8+u.hp*.32+Number(elite(u))*20+
      Number(!!u.training?.skill)*14+Number(!!u.training?.temper)*9)
    const exposed=M.v9Exposure(c)
    const risk=sum(exposed,({u,n,cost})=>{
      const fatal=Math.min(2,Math.max(.04,cost-.68))*(n>=2?1.22:.75)
      return (fatal*135+cost*18)*(u===chief?4:1)
    })
    const rivals=sum(foes,v=>M.strategyUnit(s,v)+(v.type==='leader'?445+3*v.hp:0))
    const project=map.rules.city?Math.min(map.rules.buildings,M.ecoCount(s,0))+M.projectLevel(s,0):0
    return army+capital+project*22-rivals+chief.hp*5+advance*(due<=4?1.65:1)-
      risk*(hidden?.9:.21)-dead*(fast?458:160)
  }

  // A fog simulation cannot infer what is garrisoned beyond the explored
  // cells. Stop at handoff and price the visible enemies' legal reach.
  function* forecast(s,index,k,hidden,escort){
    const seed=(Math.imul(s.round,0x9e3779b9)^Math.imul(k+1,0x85ebca6b))>>>0
    const copy=M.strategyFork(s,seed),next=M.v9Commands(copy,index,escort)
    const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
    const path=[]
    let n=0,dead=0
    while(copy.phase==='playing'&&copy.round===s.round){
      if(hidden&&copy.side)break
      if(++n>6*copy.units.length+150)return
      const a=copy.side?M.ai(copy):next(copy)
      if(!a)return
      if(!copy.side&&!k)path.push(a)
      const events=M.act(copy,a)
      if(!events)return
      if(hidden)copy.fog=s.fog
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id))dead++
      for(const u of copy.units)if(!u.side)alive.add(u.id)
      if(n%5===0)yield
    }
    return {merit:assess(copy,dead,hidden),key:k?'':JSON.stringify(path),n}
  }
  function* select(live,model,search){
    const prior=M.companyChoice(M.v9State(live),model),s=M.v4Visible(live)
    let index=prior.index,samples=0,commands=0
    const escort=search&&s.round<=7&&s.gold.length===4&&M.stageConfig(s.config,s.chapter).fog==='all'
    yield
    if(search){
      const {map,line,foes,threats,range}=M.v7Context(s)
      const urgent=threats.length>0
      const hidden=!!s.fog?.some(v=>v.includes('1'))
      const contact=line.some(u=>foes.some(v=>d(u,v)<=Math.max(
        range.get(u).reach+u.mp,range.get(v).reach+range.get(v).mp)+1))
      const ranked=prior.values.map((_,i)=>i).sort((a,b)=>prior.values[b]-prior.values[a])
      const core=ranked.find(i=>i===0||i===2||i===4)
      const building=s.round<=6&&line.filter(elite).length<2
      // The tempo opening reached the highest survival rate in uncapped
      // four-army drills. Break close Q ties in its favor on multiple fronts.
      const multiple=s.gold.length===4
      if(building&&prior.q-prior.values[3]<(multiple?.16:.035))index=3
      if(index===5&&!urgent)index=ranked.find(i=>i!==5)
      if((contact||urgent)&&!(hidden&&(s.domains||s.wards?.length))){
        const options=new Set([index,core,prior.index,3])
        if(!building||urgent)options.add(2)
        if(urgent||line.length<=3)options.add(5)
        const seen=new Map()
        function* play(i,k){
          yield
          const r=yield* forecast(s,i,k,hidden,escort)
          if(r){++samples;commands+=r.n}
          return r
        }
        for(const i of options){
          const r=yield* play(i,0)
          if(!r)continue
          const bias=prior.values[i]*410+(multiple&&i===3?36:0)
          if(seen.has(r.key)&&seen.get(r.key).bias>=bias)continue
          seen.set(r.key,{i,bias,values:[r.merit]})
        }
        const merit=r=>r.bias+.62*sum(r.values,v=>v)/r.values.length+.38*Math.min(...r.values)
        const compare=(a,b)=>merit(b)-merit(a)
        const top=[...seen.values()].sort(compare).slice(0,2)
        if(top.length===2&&(urgent||s.round%2===0)){
          for(const r of top){
            const second=yield* play(r.i,1)
            if(second)r.values.push(second.merit)
          }
        }
        if(top.length)index=top.sort(compare)[0].i
      }
    }
    yield
    return {index,plan:{name:M.v9Names[index]},samples,commands,next:M.v9Commands(live,index,escort)}
  }
  async function cooperative(iter,running){
    let start=performance.now()
    while(running()){
      const step=iter.next()
      if(step.done)return step.value
      if(performance.now()-start>=20){
        await new Promise(resolve=>setTimeout(resolve,0))
        start=performance.now()
      }
    }
    return null
  }
  // On maps with very few town actions, stockpiles can grow faster than
  // we can sell them. Spend one action directly on a threatened soldier,
  // without using a trade slot. Leave the last turns free for city goals.
  function replenish(s){
    if(s.round<7||M.townCounts(s).actions)return
    // Smaller engagements on a two-action budget need both actions
    // for income and mobility. Do not postpone city victory projects.
    if(M.townLimits(s).actions<3&&s.gold.length<4)return
    const m=M.mapOf(s)
    if(m.rules.city&&s.round>m.limit-6)return
    const supplies=M.ecoStock(s,0)
    if(value(supplies)<145)return
    const c=M.v7Context(M.v4Visible(s))
    if(c.line.length<5||c.threats.length>=3)return
    const risk=M.v9Exposure(c)
    for(const {u,cost} of risk){
      if(cost<.5)continue
      const missing=c.range.get(u).hp-u.hp
      if(missing>=13){
        if(M.usable(s,u,'potion'))return {kind:'use',item:'potion',id:u.id}
        const a={kind:'economy',op:'craft',type:'potion'}
        if(M.economy.quote(s,a))return {action:a,patient:u.id}
      }
      for(const type of ['vigor','temper','flurry','ironhide']){
        const a={kind:'economy',op:'train',type,id:u.id}
        if(M.economy.quote(s,a))return a
      }
    }
  }
  function budgeted(turn,s){
    if(!turn)return null
    const next=turn.next,round=s.round
    let done=false,patient
    return reserve({...turn,next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(patient){
        const u=live.units.find(u=>u.id===patient)
        patient=0
        if(M.usable(live,u,'potion'))return {kind:'use',id:u.id,item:'potion'}
      }
      if(!done){
        done=true
        const a=replenish(live)
        if(a){patient=a.patient;return a.action??a}
      }
      return next(live)
    }})
  }
  function reserve(turn){
    return turn&&{...turn,index:5,plan:{name:M.v9Names[5]}}
  }
  M.v9Turn=function(s,model=M.v9Model,search=true,running){
    if(!model||!M.v7Supported(s))return null
    // When town actions are scarce and three rivals can attack at once,
    // open with ranged recruits and recurring income. Avoid buying speed
    // with scarce actions before the first volley has been funded.
    const capped=M.townLimits(s).actions
    // A large share of the initial flying roster is fragile at range.
    // In full fog muster in place until a second wave is affordable.
    const wing=search&&(capped===2||capped===3)&&s.gold.length===4&&
      M.recruitTypes(M.v4Visible(s)).includes('skybow')
    // When every action can be a trade, the separate trade quota is
    // redundant. Let the reserve search choose between trading, training
    // and recruiting together instead of pre-empting either scarce action.
    if(wing&&M.townLimits(s).trade>=capped){
      const turn=M.v8Turn(s,M.v8Model,true,running)
      return running?turn.then(reserve):reserve(turn)
    }
    const muster=wing&&capped===2&&M.stageConfig(s.config,s.chapter).fog==='all'
    function supply(turn){
      if(!turn||!wing)return turn
      const next=turn.next,round=s.round
      let checks=0
      return {...turn,next(live=s){
        if(live.phase!=='playing'||live.side||live.round!==round)return null
        return (++checks<20&&M.v9WingOrder(live,muster))||next(live)
      }}
    }
    if(search&&capped===2&&s.gold.length===4&&s.round<=4){
      const turn=supply(reserve({samples:0,commands:0,next:M.v8Commands(s,muster?2:0,{income:true,convoy:false})}))
      return running?Promise.resolve(running()?turn:null):turn
    }
    // Detect an approaching wave before it is in immediate attack range.
    // An unarmored force may not survive even one round of concentrated fire.
    let outmatched=false
    if(search&&!capped&&s.round<=4){
      const {chief,line,foes,range}=M.v7Context(M.v4Visible(s))
      const incoming=foes.filter(v=>v.type!=='leader'&&d(v,chief)<=range.get(v).mp*2+range.get(v).reach)
      outmatched=incoming.length>=Math.max(3,line.length*.55)&&!line.some(elite)
    }
    if(search&&(capped||outmatched||s.round>M.mapOf(s).limit*.4)){
      const turn=M.v8Turn(s,M.v8Model,true,running)
      const finish=capped?t=>supply(budgeted(t,s)):reserve
      return running?turn.then(finish):finish(turn)
    }
    const iter=select(s,model,search)
    if(running)return cooperative(iter,running)
    let step
    do{step=iter.next()}while(!step.done)
    return step.value
  }
})()
