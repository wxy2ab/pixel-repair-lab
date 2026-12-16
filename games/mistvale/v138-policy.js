// The player evaluates its own observed state every turn. A decision covers
// multiple turns unless the keep comes under a new attack or time runs short.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const memos=new WeakMap(),names=Object.freeze(['base','reserve','levy','guard','battery','finish','march','intercept'])
  M.v138Names=names
  M.v138Model=Object.freeze({version:'13.8',weights:M.v138Weights})
  M.v138Carry=(previous,current)=>{
    const memory=memos.get(previous)
    if(memory&&current)memos.set(current,memory)
    memos.delete(previous)
  }
  function observe(s,history){
    const c=M.v7Context(M.v4Visible(s)),f=M.v136Frame(s)
    const {chief,range,line,foes,ranked}=c
    const count=(a,fn)=>a.filter(fn).length
    const last=history[0]??f
    const contact=foes.filter(v=>d(v,chief)<=range.get(v).reach+range.get(v).mp+3)
    const next=contact.reduce((n,u)=>n+Math.max(...range.get(u).attacks.map(
      w=>w.strikes*w.damage*(d(u,chief)<=w.reach+range.get(u).mp?1:.33))),0)
    const slot=M.recruitCells(s).length
    const shooters=count(line,u=>!u.hero&&range.get(u).reach>=3)
    const heroes=count(line,u=>u.hero)
    const targets=ranked.filter(o=>o.goal||o.units.length)
    const best=Math.max(0,...targets.map(o=>o.region))
    const threat=count(contact,u=>range.get(u).reach>=3)
    const seen=count(c.map.spawns,u=>u.side&&u.type==='leader'&&(!s.fog||M.explored(s,u)))
    const ratios=[f.hp/(f.opposition+150),next/Math.max(1,chief.hp),f.home/(line.length+1),
      f.range/(line.length+1),f.gold/(slot*12+10),f.shots/(f.guard+1)]
    const x={...f,heroes,shooters,slot,hall:+M.economy.has(c.s,0,'hall'),contact:contact.length,
      exposed:threat,fronts:targets.length,seen,best,
      promoted:count(line,u=>!u.hero&&u.branch&&range.get(u).reach>=3),
      army:ratios[0],risk:ratios[1],local:ratios[2],bows:ratios[3],cash:ratios[4],overlap:ratios[5],
      strength:f.hp-last.hp,loss:f.lord-last.lord,closing:last.distance-f.distance,
      pressureChange:f.pressure-last.pressure,rangeChange:f.range-last.range,
      approachChange:f.approach-last.approach,trade:+(M.townLimits(c.s).trade===1)}
    for(const k in x)x[k]=Math.round(x[k]*1000)/1000
    history.push(f)
    if(history.length>5)history.shift()
    return x
  }
  M.v138Options=(f,extended=true)=>{
    const options=['reserve']
    if(f.left>=3&&(f.slot||f.heroes||!f.hall)){
      options.push('levy','guard','battery')
    }else if(f.pressure)options.push('guard')
    if(f.troops>=2&&f.threats<2){
      if(f.targets||f.fog||f.eliminate)options.push('finish')
      if(f.round>=15)options.push('march')
    }
    if(extended&&f.contact)options.push('intercept')
    return options
  }
  function value(tree,f){
    while(Array.isArray(tree))tree=f[tree[0]]<=tree[1]?tree[2]:tree[3]
    return tree
  }
  M.v138Value=(f,trees)=>trees.reduce((n,t)=>n+value(t,f),0)/trees.length
  M.v138Pick=(f,w)=>{
    let choice='reserve',top=0
    if(!w)return choice
    for(const name of M.v138Options(f)){
      if(!w.trees[name])continue
      const q=M.v138Value(f,w.trees[name])+(w.bias?.[name]??0)
      if(q>top){top=q;choice=name}
    }
    return choice
  }
  M.v138Turn=(s,model=M.v138Model,search=true,running)=>{
    const wrap=t=>running?Promise.resolve(t):t
    if(!model||running&&!running())return wrap(null)
    const base=M.v135Turn(s,M.v135Model,search)
    if(!base||running&&!running())return wrap(null)
    const {seat,round,chapter}=s
    const mem=model.memory??memos.get(s)??{}
    if(!model.memory)memos.set(s,mem)
    if(mem.seat!==seat||mem.chapter!==chapter||mem.round!==round&&mem.round!==round-1)
      Object.assign(mem,{seat,chapter,history:[],round:0,until:0,name:'base',hot:false})
    if(mem.round!==round){
      const f=observe(s,mem.history)
      const hot=f.risk>=1||f.threats>=2
      if(round>=5&&(round>=mem.until||hot&&!mem.hot||f.left===3)){
        const x={...f,previousLevy:+['levy','guard','battery'].includes(mem.name),
          previousAdvance:+['finish','march'].includes(mem.name)}
        const choice=model.choose?.(x)??M.v138Pick(x,model.weights)
        mem.name=choice
        mem.until=round+5
        model.decision?.({x,choice})
      }
      mem.round=round
      mem.hot=hot
    }
    const name=mem.name
    const driver=M.v138Execute(s,base,name,model.track)
    model.trace?.({round,name})
    return wrap({...driver,index:names.indexOf(name),plan:{name},next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.round!==round||live.side||live.seat!==seat)return null
      return driver.next(live)
    }})
  }
})()
