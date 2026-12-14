// Compare responses on the visible board only. Orders are recomputed
// after each real action. No projected combat result is played back.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d}=M
  const fraction=s=>{
    const p=M.progress(s)
    return Math.min(1,p.current/Math.max(1,p.required))
  }
  const active=u=>u.mp&&!u.acted&&!u.guard
  const march=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const safe=(s,u,p)=>!M.defensePreview(s,u,p)&&(!s.fog||p.path.every(q=>M.explored(s,q)))
  // If exactly one sail must be held, do not let a failed handover
  // end a turn with none. Avoid moving an assigned helmsman away.
  function helm(c,a){
    const {m,s,own}=c
    if(!Number.isInteger(s.quest?.stalls)||!a)return a
    const [wheel,...sails]=m.landmarks
    const man=p=>own.find(u=>!d(u,p))
    const crew=sails.map(man).filter(Boolean)
    if(a.kind==='move'){
      const target=sails.some(p=>!d(a,p))
      if(crew.length===1&&crew[0].id===a.id&&!target&&man(wheel)){
        // Only vacate if a replacement can reach a different empty sail.
        const swap=own.some(u=>active(u)&&u.id!==a.id&&u!==man(wheel)&&
          M.moves(s,u.id,true).some(t=>safe(s,u,t)&&sails.some(p=>!d(p,t))))
        if(!swap)return null
      }
    }
    if(a.kind==='end'){
      const goals=!man(wheel)?[wheel]:!crew.length?sails:[]
      for(const u of own){
        if(!active(u)||u===man(wheel)||crew.includes(u))continue
        const cells=M.moves(s,u.id,true).filter(t=>safe(s,u,t))
        if(crew.length>1)continue
        for(const p of goals)if(cells.some(q=>!d(q,p)))return march(u,p)
      }
      if(crew.length>1)for(const u of crew.filter(active)){
        const cell=M.moves(s,u.id,true).filter(p=>safe(s,u,p)&&!sails.some(t=>!d(p,t)))
          .sort((a,b)=>c.danger(a)-c.danger(b)||a.cost-b.cost)[0]
        if(cell)return march(u,cell)
      }
    }
    return a
  }
  // One optional response pulls a healthy screen back from the march.
  // Do this only when other units are still available for the objective.
  function screen(c){
    const {s,chief,own,exposed,guards}=c
    if(!exposed.length||own.length<4||guards.filter(u=>d(u,chief)<=1).length>=2)return
    let best=-Infinity,pick
    for(const u of own){
      if(u===chief||!active(u)||d(u,chief)<=1||d(u,chief)>u.mp+1||M.operationReserved(s,u))continue
      for(const p of M.moves(s,u.id,true)){
        if(d(p,chief)!==1||!safe(s,u,p))continue
        const score=u.hp+5*stats(u).reach-6*Math.min(...exposed.map(v=>d(p,v)))+
          .3*M.terrainInfo(s,p.x,p.y,u,p.z).defense-p.cost
        if(score>best){best=score;pick=march(u,p)}
      }
    }
    return pick
  }
  // Rebuild an enemy movement envelope from the current blockers. A
  // threat across an impassable channel should not trigger an evacuation.
  function shelter(c,rotate=false){
    const {s,chief,exposed,own,foes,home,defend}=c
    if(!active(chief)||M.operationReserved(s,chief)||!exposed.length)return
    const swap=defend&&!d(chief,home)
    if(swap&&(!rotate||c.pressure<1||chief.hp>.7*stats(chief).hp))return
    const preview=M.v4Visible(s)
    preview.side=1
    preview.units=s.units.filter(u=>u!==chief).map(u=>u.side?{...u,mp:stats(u).mp,acted:false}:u)
    const incoming=foes.filter(v=>d(v,chief)<=chief.mp+stats(v).mp+stats(v).reach).map(v=>{
      const r=stats(v)
      const moves=v.type==='leader'?[]:M.moves(preview,v.id,true)
      return {v,r,points:[v,...moves]}
    })
    function hazard(p){
      const cover=M.evasion(s,{...chief,x:p.x,y:p.y,z:p.z})
      let danger=0
      for(const {v,r,points} of incoming){
        if(v.guard&&d(v.guard,p)>3)continue
        let reach=Infinity
        for(const a of points){
          const gap=d(a,p)
          if(!gap||gap>=reach||!M.inReach(preview,a,p,r.reach))continue
          reach=gap
          if(gap===1)break
        }
        if(!Number.isFinite(reach))continue
        danger+=Math.max(0,...r.attacks.filter(w=>w.reach>=reach).map(w=>
          w.damage*w.strikes*Math.max(w.magic?.7:.28,1-cover/100)))
      }
      return danger
    }
    const start=hazard(chief)
    if(start<chief.hp*.57)return
    const tiles=M.moves(s,chief.id,true).filter(p=>safe(s,chief,p))
    let best=start-5,choice
    for(const p of tiles){
      const friends=own.filter(u=>u!==chief&&d(u,p)<=1)
      const value=hazard(p)+p.cost*.7+Number(swap)*d(p,home)-Math.min(3,friends.length)*1.4
      if(value<best){choice=p;best=value}
    }
    if(!choice)return
    const away=march(chief,choice)
    if(!swap)return [away]
    const copy=M.strategyFork(s,0)
    if(!M.act(copy,away)||copy.phase!=='playing')return
    const crew=copy.units.filter(u=>!u.side&&active(u)&&u.id!==chief.id&&!M.operationReserved(copy,u))
      .sort((a,b)=>b.hp-a.hp||d(a,home)-d(b,home))
    for(const u of crew){
      if(M.moves(copy,u.id,true).some(q=>!d(q,home)&&safe(copy,u,q)))return [away,march(u,home)]
    }
  }
  function medicine(c){
    const {s,chief:u}=c
    if(c.pressure<.26)return
    if(stats(u).hp-u.hp>=8)for(const item of ['potion','aurora','daybreak'])
      if(M.usable(s,u,item))return {kind:'use',id:u.id,item}
    if(c.pressure>.48&&!u.gear)for(const item of ['phoenix','cloak'])
      if(M.usable(s,u,item))return {kind:'equip',id:u.id,item}
  }
  function driver(start,index,variant,original){
    const startRound=start.round,next=original??M.v5Driver(start,index)
    let cover=variant===1,rotate=variant===2,backup,replacement,escaped=false
    const skipped=new Set()
    return function order(board=start){
      if(board.phase!=='playing'||board.side||board.round!==startRound)return null
      const s=M.v4Visible(board),c=M.v5Context(s)
      if(replacement){
        const a=replacement
        replacement=null
        if(M.moves(board,a.id,true).some(q=>!d(q,a)))return a
      }
      if(rotate){
        rotate=false
        const pair=shelter(c,true)
        if(pair){
          replacement=pair[1]
          escaped=true
          return pair[0]
        }
      }
      if(cover){
        cover=false
        const a=screen(c)
        if(a)return a
      }
      // Keep a refused order local to this planning pass. There is no
      // implicit pass action or mutation of the unit on the live board.
      for(let k=0;k<=c.own.length;k++){
        const v=skipped.size?M.v4Visible(board):board
        if(skipped.size)v.units=board.units.map(u=>skipped.has(u.id)?{...u,acted:true,mp:0}:u)
        const a=(backup??next)(v)
        if(!a)return a
        const b=helm(c,a)
        const risky=(!original||a.id===c.chief.id||c.front.length>0)&&M.v5Careless(c,a)
        if(b?.kind==='end'&&(!original||c.chief.hp<.75*stats(c.chief).hp||c.pressure>1.3)){
          const aid=medicine(c)
          if(aid)return aid
          if(!escaped&&c.pressure>=.32&&(!original||c.chief.hp<.7*stats(c.chief).hp||c.pressure>=1.25)){
            const shelterMove=shelter(c)
            escaped=true
            if(shelterMove)return shelterMove[0]
          }
        }
        if(b&&!risky)return b
        if(skipped.has(a.id))break
        skipped.add(a.id)
        backup??=M.v5Driver(v,0)
      }
      return {kind:'end'}
    }
  }
  function assess(s,c,copy,losses,hidden,model){
    if(copy.phase==='lost')return -5
    const lord=copy.units.find(u=>!u.side&&u.type==='leader')
    if(!lord)return -5
    const hp=lord.hp/stats(lord).hp
    if(copy.phase==='won'&&!hidden){
      const swift=copy.round*5<=c.m.limit*2&&losses<=1&&hp>=.75
      return 3+.55*Number(swift)+.17*hp+.2/(1+losses)
    }
    const after=M.v5Context(copy)
    const q=copy.phase==='playing'?M.companyChoice(M.v5State(copy),model).q:0
    const advance=hidden&&copy.phase==='won'?0:fraction(copy)-fraction(s)
    const material=copy.units.reduce((sum,u)=>sum+(u.side?-1:1)*M.strategyUnit(copy,u),0)
    const severe=after.exposed.filter(u=>!u.guard&&M.inReach(copy,u,lord)).length
    const risk=Math.max(0,after.pressure-.22)
    const reserve=c.defend?Math.min(3,after.guards.length)*.075-.24*Number(!after.guards.length&&after.exposed.length>0)-
      .55*Number(!after.own.some(u=>!d(u,c.home))):0
    const safety=.47*hp-.31*Number(hp<.45)-.16*severe-.21*Math.min(2,risk)+reserve
    let progress=(c.m.limit-s.round<=3?2:1.15)*advance
    // Price irreversible misses separately from gains. Future slots
    // cannot be bought back by killing units or farming another post.
    progress-=1.1*((copy.tide?.missed??0)-(s.tide?.missed??0))
    progress-=1.25*((copy.quest?.stalls??0)-(s.quest?.stalls??0))
    for(const [i,p] of c.front.entries()){
      if(copy.villages[M.villageKey(p)]!==0)continue
      const u=after.own.find(u=>!d(u,p))
      const secure=(u?u.hp/stats(u).hp:0)+(copy.eco&&M.fortLevel(copy,p)?1:0)
      progress+=(.065+.05*secure)*(i===0?1.6:1)
    }
    return safety+progress+.92*Math.tanh(material/800)-.12*losses+.24*q
  }
  function trial(s,c,p,k,model){
    const seed=(Math.imul(s.round,0x85ebca6b)^Math.imul(k+11,0x9e3779b9))>>>0
    const copy=M.strategyFork(s,seed),next=driver(copy,p.mode,p.variant)
    const mask=copy.fog,hidden=!!mask?.some(row=>row?.includes('1'))
    const ids=new Set(copy.units.filter(u=>!u.side).map(u=>u.id)),log=[]
    let losses=0
    while(copy.phase==='playing'&&copy.round===s.round){
      const cmd=copy.side?M.ai(copy):next(copy)
      if(!cmd||log.length>6*copy.units.length+150)return null
      const events=M.act(copy,cmd)
      if(!events)return null
      if(hidden)copy.fog=mask
      for(const e of events)if(e.kind==='death'&&ids.delete(e.id))losses++
      for(const u of copy.units)if(!u.side)ids.add(u.id)
      log.push(cmd)
    }
    let score=assess(s,c,copy,losses,hidden,model)
    // A reserve can look idle on the first turn and stop a breach on
    // the next. Extend only the leading plans under sustained pressure.
    const key=k?'':JSON.stringify(log)
    if(k===1&&copy.phase==='playing'&&c.defend&&M.v5Context(copy).pressure>.25){
      const turn=copy.round,responder=driver(copy,2,0)
      let n=0
      while(copy.phase==='playing'&&copy.round===turn){
        const a=copy.side?M.ai(copy):responder(copy)
        if(!a||++n>6*copy.units.length+150)return null
        const events=M.act(copy,a)
        if(!events)return null
        if(hidden)copy.fog=mask
        for(const e of events)if(e.kind==='death'&&ids.delete(e.id))losses++
        for(const u of copy.units)if(!u.side)ids.add(u.id)
        log.push(a)
      }
      score=.56*score+.44*assess(s,c,copy,losses,hidden,model)
    }
    return {score,key,commands:log.length}
  }
  function* choose(live,s,c,model,search){
    const prior=M.companyChoice(M.v5State(s),model)
    let best={mode:prior.index,variant:0},commands=0,samples=0
    if(search&&(!s.fog||c.foes.length||!s.fog.some(row=>row?.includes('1')))){
      const options=M.v5Names.map((_,mode)=>({mode,variant:0}))
      if(c.exposed.length&&c.own.length>=4)options.push({mode:2,variant:1})
      if(c.exposed.length)options.push({mode:2,variant:2})
      const seen=new Map()
      function* play(p,k){
        yield
        const result=trial(s,c,p,k,model)
        if(!result)return null
        samples++
        commands+=result.commands
        return result
      }
      for(const p of options){
        const t=yield* play(p,0)
        if(!t)continue
        const bias=.16*prior.values[p.mode]-.02*p.variant
        if(seen.has(t.key)&&seen.get(t.key).bias>=bias)continue
        seen.set(t.key,{...p,bias,scores:[t.score]})
      }
      function merit(p){
        const avg=p.scores.reduce((a,b)=>a+b,0)/p.scores.length
        return p.bias+.72*avg+.28*Math.min(...p.scores)
      }
      const rank=(a,b)=>merit(b)-merit(a)
      const risk=c.pressure>.35||s.tide?.missed!=null||s.quest?.stalls!=null
      const finalists=[...seen.values()].sort(rank).slice(0,risk?3:2)
      if(finalists.length>1)for(let k=1;k<=(risk?3:1);k++)for(const p of finalists){
        const result=yield* play(p,k)
        p.scores.push(result?.score??-5)
      }
      if(finalists.length)best=finalists.sort(rank)[0]
    }
    const {mode:index,variant}=best
    return {index,variant,samples,commands,plan:{name:M.v5Names[index]},next:driver(live,index,variant)}
  }
  async function cooperative(iter,running){
    let start=performance.now()
    while(running()){
      const step=iter.next()
      if(step.done)return step.value
      if(performance.now()-start>=25){
        await new Promise(resolve=>setTimeout(resolve,0))
        start=performance.now()
      }
    }
    return null
  }
  function v5Turn(s,model=M.v5Model,search=true,running){
    if(!model||s.side||s.phase!=='playing'||s.config||s.vintage||s.atlas!==3)return null
    const view=M.v4Visible(s),c=M.v5Context(view)
    const needed=c.defend&&(c.m.mission==='hold'&&c.pressure>.58||c.m.works||c.pressure>.95)||
      c.m.beaconTurns||s.tide?.missed!=null||s.tide?.cargo||s.quest?.stalls!=null||
      !c.m.recruits?.length&&s.fog&&!c.defend||
      c.pressure>.45&&!c.defend&&c.chief.hp<.82*stats(c.chief).hp
    if(search&&!needed){
      const secure=b=>b&&({...b,variant:b.variant+10,next:driver(s,b.index,0,b.next)})
      const base=M.v4Turn(s,undefined,true,running)
      return running?Promise.resolve(base).then(secure):secure(base)
    }
    const iter=choose(s,view,c,model,search)
    if(running)return cooperative(iter,running)
    let step
    do{step=iter.next()}while(!step.done)
    return step.value
  }
  Object.assign(M,{v5Turn})
})()
