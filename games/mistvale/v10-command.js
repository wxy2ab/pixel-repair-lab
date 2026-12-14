// Allocate a production slot before the usual purchases. Keep reserves
// unavailable to the routine skirmish planner until a keep is in reach.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats,economy:E}=M
  M.v10Context=live=>{
    const s=M.v4Visible(live),map=M.mapOf(s),r=map.rules,lim=M.townLimits(s)
    const types=M.recruitTypes(s),army=types.map(type=>stats(M.twilightUnit(s,{side:0,type})))
    // Only public, time-invariant contract features. No map identifiers,
    // side deployments, PRNG state or information under fog.
    return [lim.actions,lim.trade,+types.includes('skybow'),+(r.victory==='leaders'),
      map.w,+r.city,r.richness??0,r.city?+r.buildings:0,r.city&&r.project!=='off'?1:0,
      army.filter(a=>a.reach>=3).length,Math.max(0,...army.map(a=>a.mp)),
      army.reduce((n,a)=>n+a.hp,0)]
  }
  const count=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
  const nearest=(p,xs,ignore)=>xs.reduce((a,v)=>v===ignore?a:Math.min(a,d(p,v)),32)
  // Snapshot of one ally as seen at handoff. Never use any opponent's
  // resources, unseen movement or unrevealed terrain as features.
  M.v10RiskFactors=(c,u,p=u)=>{
    const {foes,own,chief,range,map,s}=c,r=range.get(u)
    let pressure=0,near=0,burst=0,magic=0,lanes=0
    for(const v of foes){
      const l=range.get(v),gap=d(v,p)-l.reach
      if(gap>(v.guard||v.type==='leader'?0:l.mp)+1)continue
      const power=Math.max(...l.attacks.map(a=>a.damage*a.strikes))
      pressure+=gap>0&&gap>=l.mp?.55:1
      if(gap<=0)near++
      burst+=power
      magic+=Number(l.attacks.some(a=>a.magic))
      lanes|=1<<v.side
    }
    let fog=0
    for(const [dx,dy] of ring){
      const x=p.x+dx,y=p.y+dy
      if(x>=0&&x<map.w&&y>=0&&y<map.h&&!M.explored(s,{x,y,z:0}))fog++
    }
    const cover=M.explored(s,p)?M.terrainInfo(s,p.x,p.y,u,0,r).defense:30
    return [s.round,u.hp,r.hp,Math.round(100*u.hp/r.hp),cover,+!!u.branch,
      +(u.gear==='drakeplate'),r.reach,r.mp,d(p,chief),nearest(p,own,u),
      count(own,v=>v!==u&&d(v,p)<=3),nearest(p,foes),foes.length,
      Math.round(pressure*10),near,burst,Math.round(10*burst/u.hp),magic,+(!!(lanes&(lanes-1))),fog]
  }
  const ring=[[0,5],[3,4],[4,2],[5,0],[4,-2],[3,-4],[0,-5],[-3,-4],[-4,-2],[-5,0],[-4,2],[-3,4]]
  M.v10Risk=(features,risk)=>{
    let y=risk.bias
    for(let node of risk.trees){
      while(Array.isArray(node))node=node[features[node[0]]<node[1]?2:3]
      y+=node
    }
    return 1/(1+Math.exp(-y))
  }
  M.v10Inputs=([slots,trades,air,lords,w,city,wealth,sites,project,ranged,speed,hp])=>
    [1,slots-2,trades-1,air,lords,+(w>33),city,wealth-2,sites/6,project,
      ranged-1,speed-8,(hp-195)/30,air*lords,air*(trades-1),air*city]
  M.v10Choice=(context,model)=>{
    const x=M.v10Inputs(context)
    const q=model.advantages.map(row=>row.reduce((s,v,i)=>s+v*x[i],0))
    // A mobile wing can renew attacks at the keep. When a separate
    // transaction cap bites in a city, produce inputs instead. In an
    // elimination game pay for speed to reach the remaining armies.
    const [actions,trades,air,leaders,width,city,wealth]=context
    const top=q.indexOf(Math.max(...q))
    if(air){
      if(!city||trades>=actions)return leaders?1:2
      if(leaders)return width<=33?5:1
      if(wealth>=3)return q[4]>q[6]?4:6
      return 3
    }
    // Prefer a defensive opening when the smaller board permits an
    // early rush. Break close ties on larger boards by postponing stock.
    if(width<=33&&q[5]+.09>=q[top])return 5
    if(trades>=actions&&q[1]+.11>=q[top])return 1
    return top
  }
  M.v10Opening=(s,model)=>{
    const context=M.v10Context(s)
    const [slots,,,,width,city]=context
    if(slots===2&&model.local){
      const types=M.recruitTypes(M.v4Visible(s))
      const family=width===33&&types.includes('reefbow')?'coast':
        width===41&&types.includes('boltguard')?'highland':null
      if(family){
        const leaders=context[3]
        const table=model.local[family][city*2+leaders]
        const best=table.reduce((a,b)=>b.wins>a.wins||b.wins===a.wins&&b.q>a.q?b:a)
        // With a short naval supply line and construction targets, use
        // local output to pay for the racial building. On poor ground
        // hold the two actions for the basic siege equipment instead.
        if(family==='coast'&&city&&leaders){
          const plan=table.find(row=>row.k===(context[6]>1?4:1))
          if(plan.wins===best.wins&&plan.q>=best.q-.08)return plan.k
        }
        // In close ties prefer an opening that responds to actual contact.
        const mobile=table.find(row=>row.k>=8&&row.wins===best.wins&&row.q>=best.q-.08)
        return (mobile??best).k
      }
    }
    return M.v10Choice(context,model)
  }
  function budgetView(s){
    if(!s.bag.skyhorn)return s
    const c=M.v7Context(M.v4Visible(s)),lords=c.foes.filter(v=>v.type==='leader')
    if(c.line.some(u=>lords.some(v=>M.inReach(c.s,u,v,c.range.get(u).reach))))return s
    const desc=Object.getOwnPropertyDescriptors(s)
    desc.bag={value:{...s.bag,skyhorn:0},writable:true,configurable:true,enumerable:true}
    return Object.create(Object.getPrototypeOf(s),desc)
  }
  function stock(live,k){
    if((k<3&&live.round<(k===1?12:9))||M.townBlocked(live,'actions'))return
    const s=M.v4Visible(live)
    const {line,threats}=M.v7Context(s)
    if(line.length<(k>=3?3:4)||threats.length>=3)return
    function order(op,type,extra){
      const a={kind:'economy',op,type,...extra}
      if(E.quote(s,a))return a
    }
    function build(type,level){
      const index=E.plotIndex(s,type)
      if(index<0)return
      const b=s.eco.sites[index]
      if(!b)return order('build',type)
      if(E.siteLevel(b)<level)return order('upgrade',type,{index,branch:1})
    }
    // Spend scarce actions on production paid from local stock. Check
    // the entire list because only a subset is affordable without a trade.
    const wind=k===2||k===4||k===6
    if(k>=3){
      if(wind){
        const a=order('heritage',M.heritagePlan(s).type)
        if(a)return a
      }
      for(const [type,n] of supply){
        const a=build(type,n)
        if(a)return a
      }
      if(s.round>=5){
        const a=order('capital',s.eco.capitals?.[0]?.type??'guild')
        if(a)return a
      }
      if(s.round<7)return
    }
    if(k===2){
      const a=order('heritage',M.heritagePlan(s).type)
      if(a)return a
    }
    const a=build('sanctum',4)
    if(a)return a
    if(wind&&!s.bag.tailwind){
      const a=order('craft','tailwind')
      if(a)return a
    }
    if((s.bag.skyhorn??0)<4)return order('craft','skyhorn')
  }
  const supply=[['mill',1],['quarry',1],['market',1],['academy',1],
    ['sanctum',2],['academy',2],['quarry',2],['forge',1]]
  M.v10Names=['reserve','siege','arsenal','workshops','guild','garrison','bastion','screen','breakout','intercept']
  M.v10Guide=(s,k,running,search=true)=>{
    // The coastal opening uses the same workshops in both phases.
    // Recheck contact at each turn rather than committing for five turns.
    if(k===8||k===9){
      const {foes,line,chief}=M.v7Context(M.v4Visible(s))
      const hold=s.round===1||line.length<7||(k===8?foes.some(v=>d(v,chief)<=5):!foes.length)
      const tag=turn=>turn&&({...turn,index:k,plan:{name:M.v10Names[k]}})
      const phase=M.v10Guide(s,hold?5:3,running,search)
      return running?phase.then(tag):tag(phase)
    }
    if(!Number.isInteger(k)||k<0||k>6)throw Error('Invalid supply option')
    const start=k?budgetView(s):s,round=s.round
    function wrap(turn){
      if(!turn)return null
      const next=turn.next
      let production=12
      return {...turn,index:k,plan:{name:M.v10Names[k]},next(live=s){
        if(live.phase!=='playing'||live.side||live.round!==round)return null
        if(!k)return next(live)
        if(production){
          const a=stock(live,k)
          if(a){production--;return a}
        }
        return next(budgetView(live))
      }}
    }
    if((k===5||k===6)&&round<=5){
      const turn=wrap({samples:0,commands:0,next:M.v8Commands(start,2,{income:true})})
      return running?Promise.resolve(running()?turn:null):turn
    }
    const turn=M.v9Turn(start,M.v9Model,search,running)
    return running?turn.then(wrap):wrap(turn)
  }
})()
