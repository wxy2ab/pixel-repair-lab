// V8 scores a whole formation, then verifies its most important alternatives.
// A search can be abandoned between commands. Only the chosen doctrine is
// retained. The real order stream is rebuilt from the live board.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const sum=(a,f)=>a.reduce((n,x)=>n+Number(f(x)),0)
  const worth={wood:2,stone:2,metal:4,gem:5,crystal:5,gold:1}
  const value=stock=>sum(Object.keys(worth),k=>worth[k]*(stock[k]??0))
  function planFor(s,index){
    const c=M.v7Context(s)
    const limit=c.map.limit
    return {
      income:!!M.townLimits(s).actions,
      convoy:!c.threats.length&&(s.round>limit*.38||
        s.round>=6&&[1,2,4].includes(index)&&c.line.length>=7)
    }
  }
  function score(s,dead,hidden){
    if(s.phase==='lost')return -50000
    if(s.phase==='won'&&!hidden)return 50000-300*dead-s.round
    const {map,chief,line,foes,ranked,range,threats}=M.v7Context(s)
    const left=Math.max(1,map.limit-s.round+1)
    const goals=ranked.map(v=>v.goal).filter(Boolean)
    const targets=goals.length?goals:foes
    const advance=sum(line,u=>{
      if(!targets.length)return 0
      const r=range.get(u)
      const turns=Math.max(0,Math.min(...targets.map(v=>d(u,v)))-r.reach)/r.mp
      return 46/(.6+turns)+(turns<=1?14:0)
    })
    const flank=sum(line,u=>{
      const inRange=foes.filter(v=>M.inReach(s,v,u,range.get(v).reach)).length
      return Math.min(3,inRange)*Math.min(2,26/u.hp)
    })
    const income=value(M.economy.production(s,0))+M.income(s,0)-M.ecoIncome(s,0)
    const assets=income*Math.min(3,left*.42)+Math.min(155,value(M.ecoStock(s,0))+s.gold[0])*.4
    const need=map.rules.city?Math.min(map.rules.buildings,M.ecoCount(s,0))+M.projectLevel(s,0):0
    const publicGain=s.fog?(s.fog[0].length-s.fog[0].split('1').length+1)*.29:0
    const leaders=sum(foes,v=>v.type==='leader'?360+v.hp*3:0)
    const strength=sum(line,u=>M.strategyUnit(s,u))*.85-sum(foes,u=>M.strategyUnit(s,u))*.9
    const danger=sum(threats,v=>Math.max(0,11-d(v,chief)))*7
    const loss=dead*(s.round<=map.limit*.4?265:90)
    return strength+assets+advance*(left<8?2:.9)-leaders+publicGain+
      need*(left<8?200:23)-flank*(hidden?32:9)-loss+chief.hp*6-danger
  }
  function* trial(s,mode,plan,k,hidden){
    const seed=(Math.imul(s.round,0x9e3779b9)^Math.imul(k+1,0x85ebca6b))>>>0
    const copy=M.strategyFork(s,seed),driver=M.v8Commands(copy,mode,plan)
    const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
    let n=0,dead=0
    const orders=[]
    while(copy.phase==='playing'&&copy.round===s.round){
      // A partially observed army has no reliable economy or reserves.
      // Stop before its turn, then price visible counterattack exposure.
      if(hidden&&copy.side)break
      if(++n>6*copy.units.length+135)return
      const a=copy.side?M.ai(copy):driver(copy)
      if(!a)return
      if(!copy.side&&k===0)orders.push(a)
      const events=M.act(copy,a)
      if(!events)return
      if(hidden)copy.fog=s.fog
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id))dead++
      for(const u of copy.units)if(!u.side)alive.add(u.id)
      if(n%5===0)yield
    }
    return {value:score(copy,dead,hidden),dead,n,key:k?'':JSON.stringify(orders)}
  }
  function* select(live,model,search){
    const prior=M.companyChoice(M.v8State(live),model),s=M.v4Visible(live)
    let index=prior.index,samples=0,commands=0
    yield
    if(search){
      const c=M.v7Context(s),left=c.map.limit-s.round+1
      const hidden=!!s.fog?.some(v=>v.includes('1'))
      const critical=c.threats.length>0
      const contact=c.line.some(u=>c.foes.some(v=>d(u,v)<=stats(u).mp+stats(u).reach+1))
      const close=left<7||s.round>c.map.limit*.52
      const urgent=close||critical
      const ranked=prior.values.map((_,i)=>i).sort((a,b)=>prior.values[b]-prior.values[a])
      const flank=ranked.find(i=>[1,2,4].includes(i))
      if(!critical&&!close&&s.round<6&&prior.q-prior.values[flank]<.14)index=flank
      if(!critical&&close)index=4
      const options=new Set([index,prior.index,flank,urgent?3:4])
      if(contact||critical)options.add(0)
      if(c.foes.length&&(contact||critical||s.round===1||close)&&!(hidden&&(s.domains||s.wards?.length))){
        const seen=new Map()
        function* play(i,k){
          yield
          const r=yield* trial(s,i,planFor(s,i),k,hidden)
          if(r){++samples;commands+=r.n}
          return r
        }
        for(const i of options){
          const result=yield* play(i,0)
          if(!result)continue
          const bias=prior.values[i]*320
          if(seen.has(result.key)&&seen.get(result.key).bias>=bias)continue
          seen.set(result.key,{i,bias,values:[result.value]})
        }
        function merit(r){
          return r.bias+.75*sum(r.values,x=>x)/r.values.length+.25*Math.min(...r.values)
        }
        const compare=(a,b)=>merit(b)-merit(a)
        const top=[...seen.values()].sort(compare).slice(0,2)
        if(top.length>1&&(critical||contact&&s.round%2===0))for(const r of top){
          const again=yield* play(r.i,1)
          if(again)r.values.push(again.value)
        }
        if(top.length)index=top.sort(compare)[0].i
      }
    }
    yield
    return {index,plan:{name:M.v8Names[index]},samples,commands,
      next:M.v8Commands(live,index,search?planFor(s,index):undefined)}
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
  M.v8Turn=function(s,model=M.v8Model,search=true,running){
    if(!model||!M.v7Supported(s))return null
    const iter=select(s,model,search)
    if(running)return cooperative(iter,running)
    let step
    do{step=iter.next()}while(!step.done)
    return step.value
  }
})()
