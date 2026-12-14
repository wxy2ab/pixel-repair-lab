// Multi-army and city plans. The public opening selects a commitment,
// the tactical executor rechecks contact after each movement or purchase.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,economy:E}=M
  const {pay,act,build,craft,item,near,move}=M.v11Orders
  const names=Object.freeze(['watch','relief','convoy'])
  const ready=u=>!u.guard&&!u.acted
  const supported=s=>M.v7Supported(s)&&!M.v12Eligible(s)
  const limits=s=>{
    const l=M.townLimits(s)
    return !!(l.actions||l.trade)
  }
  function inputs(s){
    const m=M.mapOf(s),r=m.rules,t=M.townLimits(s)
    const [ranged,speed,hp]=M.v10Context(s).slice(9)
    return [s.gold.length,+(r.victory==='eliminate'),+r.city,+limits(s),m.w===41?1:0,
      m.fog?.mode==='all'?2:m.fog?.mode==='areas'?1:0,t.actions||0,t.trade||0,r.richness,
      +(r.project!=='off'),ranged,speed,hp]
  }

  // A completed branch pays on every following turn. Fund the prerequisite
  // before hoarding inputs, and reserve gold for a recruit if under pressure.
  const base=[['mill',1],['quarry',1],['market',1],['academy',1],['sanctum',1],['forge',1]]
  function civil(c,urgent){
    const {s,map,line,threats}=c,r=map.rules
    if(!r.city)return
    const keep=urgent?0:threats.length||line.length<5?19:6
    const need=M.ecoCount(s,0)<r.buildings
    const stage=M.projectLevel(s,0)
    if(r.project!=='off'&&stage<3&&!M.townBlocked(s,'project')){
      const path=s.eco.projects[0]?.type??(r.project==='either'?'trade':r.project)
      const p=M.projects[path].stages[stage]
      const a=E.projectReady(s,0,path,stage)?pay(s,act('project',path),p.cost,keep):
        build(s,p.need,stage===2?2:1,1,keep)
      if(a)return a
    }
    if(need&&!M.townBlocked(s,'build')){
      const a=M.v12Orders.slot(s,[...base,['hall',1],['armory',1]],keep)
      if(a)return a
    }
  }
  const network=[['mill',1],['quarry',1],['market',1],['academy',1],['market',2],
    ['capital',2,2],['quarry',2,2],['sanctum',2],['academy',2],['forge',1],['sanctum',3]]
  function supply(c,k){
    const {s,map,line,threats,foes,chief}=c
    const late=map.limit-s.round<=7
    if(threats.length>=2||line.length<3||near(chief,foes)<=5)return
    if(k===1&&s.round>=3||late){
      const a=civil(c,late)
      if(a)return a
    }
    if(!k||late)return
    if(limits(s)&&k===2&&s.round>=8){
      // Production outruns recruiting in a prolonged blockade. Buy a
      // fresh attack or a single long approach before the muster phase.
      const held=build(s,'sanctum',4,1,14)
      if(held&&held.op!=='buy'&&held.op!=='sell')return held
      const reserve=craft(s,!s.bag.skyhorn?'skyhorn':'tailwind',14)
      if(reserve?.op==='craft'&&(!s.bag.skyhorn||!s.bag.tailwind))return reserve
    }
    if(limits(s)&&!M.townBlocked(s,'build')&&s.round<=12){
      // One action is only valuable if it actually establishes production.
      // Reject trades so that ordinary recruitment still gets its own turn.
      for(const [type,n,b] of network){
        const a=build(s,type,n,b,10)
        if(a&&a.op!=='buy'&&a.op!=='sell')return a
      }
    }
    if(k===2&&s.round>=5&&line.length>=5&&!M.townBlocked(s,'craft')){
      const a=craft(s,!s.bag.tailwind?'tailwind':'skyhorn',25)
      if(a?.op==='craft'&&(a.type!=='skyhorn'||!s.bag.skyhorn))return a
    }
  }

  // Against multiple lords, compare the reachable firing lines of every
  // front. Under elimination a lone patrol still matters after a lord falls.
  function press(c,live,urgent){
    const {chief,s,range,line,threats,map,foes}=c
    if(!foes.length||threats.length>=2&&!urgent)return
    const remaining=map.rules.victory==='eliminate'
    let high=-Infinity,pick
    for(const v of foes){
      const lord=v.type==='leader'
      if(!lord&&(!remaining||!urgent))continue
      const possible=line.filter(u=>ready(u)&&d(u,v)<=u.mp+range.get(u).reach)
      if(!possible.length)continue
      const straight=possible.filter(u=>M.inReach(s,u,v,range.get(u).reach))
      const weight=(lord?60:0)+straight.length*19+possible.length*10-v.hp*.4-d(chief,v)*.2
      if(weight<=high)continue
      const a=M.v12Orders.volley({...c,ranked:[{lord:v}]},live)
      if(!a)continue
      if(!urgent&&possible.length===1&&v.hp>35&&threats.length)continue
      high=weight
      pick=a
    }
    return pick
  }
  // Keep the short-range units on guard until the last forts have been
  // reconnoitred. Spread the fastest remaining scouts over dark sectors.
  function sweep(c,live,sent){
    const {s,foes,line,ranked}=c
    if(foes.length||!s.fog||ranked.some(g=>g.goal))return
    const frontier=M.scoutGoals(s)
    if(!frontier.length)return
    const scouts=line.filter(u=>ready(u)&&u.mp&&!sent.has(u.id)).sort((a,b)=>b.mp-a.mp)
    for(const u of scouts){
      sent.add(u.id)
      const others=line.filter(t=>t!==u)
      let best=-Infinity,goal
      for(const p of frontier){
        const score=Math.min(12,near(p,others))*.72-d(u,p)
        if(score>best){goal=p;best=score}
      }
      const field=M.distanceTo(s,u,[goal]),start=field(u)
      let step,top=.1
      for(const p of M.moves(live,u.id,true)){
        const score=start-field(p)+(!M.explored(s,p)?2:0)
        if(score>top){step=p;top=score}
      }
      if(step)return move(u,step)
    }
  }
  function breakthrough(c){
    const {s,line,foes,range,map}=c
    for(const v of foes){
      if(v.type!=='leader')continue
      for(const u of line){
        if(u.guard||range.get(u).reach<2)continue
        const r=range.get(u),gap=d(u,v)
        if(u.acted&&M.inReach(s,u,v,r.reach)){
          if(M.usable(s,u,'skyhorn'))return item(u,'skyhorn')
          if(map.limit-s.round<=8){
            const a=craft(s,'skyhorn')
            if(a)return a
          }
        }
        if(!u.acted&&!u.mp&&gap>r.reach&&gap<=r.reach+r.mp){
          if(M.usable(s,u,'elixir'))return item(u,'elixir')
          const a=craft(s,'elixir')
          if(a)return a
        }
      }
    }
  }
  // Protect the home army while there is still time to consolidate. Once
  // a siege stalls, every spare slot can accelerate the assault.
  function crisis(c,live){
    const {s,chief,line,foes,range,threats}=c
    if(threats.length<2||chief.acted)return
    const wounds=range.get(chief).hp-chief.hp
    if(wounds>=9&&M.usable(s,chief,'potion'))return item(chief,'potion')
    if(!chief.mp||foes.length<2)return
    const from=c.map.spawns.find(p=>p.type==='leader'&&!p.side)
    if(!from||d(from,chief)>0)return
    const danger=p=>{
      let harm=0
      for(const v of foes){
        const r=range.get(v)
        if(d(v,p)>r.mp+r.reach)continue
        const hit=Math.max(...r.attacks.map(w=>d(v,p)>w.reach+r.mp?0:
          M.expected(M.forecast(s,v,{...chief,x:p.x,y:p.y},w).attacker)))
        harm+=hit*(d(v,p)>r.reach+r.mp*.65?.74:1)
      }
      return harm
    }
    const risk=danger(chief)
    if(risk<chief.hp*.35&&threats.length<3)return
    let best=risk*.77,pick
    for(const p of M.moves(live,chief.id,true)){
      if(s.fog&&!M.explored(s,p))continue
      const heat=danger(p)+2*d(from,p)+Math.min(5,near(p,line))
      if(heat<best){best=heat;pick=p}
    }
    if(pick)return move(chief,pick)
  }
  function returnHome(c,live){
    const {chief,map,foes}=c
    const home=map.spawns.find(p=>p.type==='leader'&&!p.side)
    if(!home||!chief.mp||!d(home,chief)||near(home,foes)<=5)return
    const at=M.moves(live,chief.id,true).find(p=>!d(p,home))
    if(at)return move(chief,at)
  }
  function option(s,k,running,search=true){
    if(running&&!running())return Promise.resolve(null)
    const round=s.round,hasLimit=limits(s)
    const limit=M.mapOf(s).limit
    // One slot requires early local production. With more room, keep
    // the opening intact until the army has time to fund field reserves.
    const scarce=M.townLimits(s).actions===1
    const commit=k>0&&(scarce||round>=limit*(k===1 ? .58 : .42))
    const plan=M.v11Turn(s,M.v11Model,search,running)
    function wrap(turn){
      if(!turn||running&&!running())return null
      let front=12,stock=k===2?2:1,extra=15,leaving=false,evacuated=false,home=false
      const sent=new Set()
      function next(live=s){
        if(live.phase!=='playing'||live.side||live.round!==round)return null
        const vis=M.v4Visible(live),c=M.v7Context(vis)
        const {map}=c,urgent=map.limit-round<=8
        if(!home){
          home=true
          const a=returnHome(c,live)
          if(a)return a
        }
        if(front>0&&(urgent||commit&&k===2&&round>=6&&(!hasLimit||!c.threats.length))){
          const a=press(c,live,urgent)
          if(a){front--;return a}
        }
        if(front>0&&(urgent||commit&&k===2&&round>=13)&&!c.threats.length){
          const b=breakthrough(c)
          if(b){front--;return b}
        }
        // A near-empty city can start its prerequisite even before
        // releasing field reserves. Delay competing upgrades until later.
        const missing=k===1&&map.rules.city&&round>=3&&M.ecoCount(vis,0)<2
        if(stock>0&&(commit||missing||urgent)){
          const a=supply(c,k)
          if(a){stock--;return a}
          stock=0
        }
        const a=leaving?{kind:'end'}:turn.next(live)
        if(a?.kind!=='end'||--extra<0)return a
        leaving=true
        if(!evacuated){
          evacuated=true
          const b=crisis(c,live)
          if(b)return b
        }
        if(!urgent&&(!commit||round<limit*.4))return a
        const scout=sweep(c,live,sent)
        if(scout)return scout
        if(urgent){
          const b=civil(c,true)
          if(b)return b
          if(front>0){
            for(const u of c.line){
              if(!u.acted||u.guard||!c.foes.some(v=>M.inReach(vis,u,v,c.range.get(u).reach)))continue
              if(M.usable(vis,u,'skyhorn'))return item(u,'skyhorn')
              const order=craft(vis,'skyhorn')
              if(order)return order
            }
          }
        }
        return a
      }
      return {...turn,index:k,plan:{name:names[k]},next}
    }
    if(running)return Promise.resolve(plan).then(wrap)
    return wrap(plan)
  }

  M.v12WideNames=names
  M.v12WideOption=option
  M.v12WideInputs=inputs
  M.v12WideSupported=supported
  M.v12WideChoice=(x,model)=>{
    const q=model.prior.slice()
    for(const [axis,table] of model.terms){
      const row=table[x[axis]]
      if(row)for(let k=0;k<q.length;k++)q[k]+=row[k]
    }
    return q.indexOf(Math.max(...q))
  }
  M.v12WideTurn=(s,model=M.v12WideModel,search=true,running)=>{
    if(!model||!supported(s))return null
    const k=M.v12WideChoice(inputs(s),model)
    return option(s,k,running,search)
  }
})()
