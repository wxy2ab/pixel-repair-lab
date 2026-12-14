// Use learned turn values to shortlist plans, then check a few branches on
// the visible position. Simulated commands are discarded after comparison.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d}=M
  const sum=(us,f)=>us.reduce((n,u)=>n+f(u),0)
  const nearest=(p,us)=>us.reduce((n,u)=>Math.min(n,d(u,p)),64)
  const quote=(s,op,type,detail)=>{
    const a={kind:'economy',op,type,...detail}
    return M.economy.quote(s,a)&&a
  }
  function operations(mode){
    // Do not buy and resell the same inputs. Finish deployment before
    // funding a course and limit orders even in an unrestricted market.
    let budget=8
    return {
      muster({s,map,foes,chief,threats}){
        if(!foes.length&&!s.fog)return
        const wealth=s.gold[0],left=map.limit-s.round
        // Rich colonies can sustain a larger army across several fronts.
        // Limited trade maps must still pay from their available treasury.
        if(foes.length&&left>=6&&s.round>=10&&s.gold.length>2&&
          !M.townLimits(s).trade&&M.ecoStock(s,0).wood>=75)return 22
        if(wealth<23||left<4||!threats.length&&foes.length&&
          nearest(chief,foes)>7*left)return
        const surge=threats.length||map.rules.victory==='eliminate'||s.gold.length>2
        return Math.min(surge?23:19,13+Math.floor(wealth/14))
      },
      train(c){
        const {s,map,own,chief,foes,line}=c,eco=M.economy
        const pool=s.commands?.[0],siege=c.threats.length>=3
        if(siege&&pool&&!pool.used&&pool.points>=2&&M.recipients(s,chief.id,'ward').length)
          return {kind:'order',id:chief.id,order:'ward'}
        if(budget&&c.threats.length&&chief.hp+12<=stats(chief).hp&&!s.bag.potion){
          const potion=quote(s,'craft','potion')
          if(potion){budget--;return potion}
        }
        // Convert surplus ore into attack power where reinforcements would
        // arrive late. Each upgrade, craft, equip and temper is a separate
        // real town or inventory command, including on rationed maps.
        if((s.gold.length>2||s.gold[0]>65&&s.round>=18)&&s.round>=6&&budget&&line.length&&foes.length&&
          (!map.rules.city||map.limit-s.round>=10||M.projectLevel(s,0)===3)){
          const idx=s.eco.sites.findIndex(p=>p?.type==='forge'&&!p.side)
          const site=s.eco.sites[idx],stock=M.ecoStock(s,0)
          const heavy=stock.crystal>=5&&stock.metal>=10
          const empty=line.filter(u=>!u.guard&&!u.gear)
          if(empty.length&&site?.branch===1){
            const priority=u=>nearest(u,foes)-stats(u).attacks[0].strikes*1.5-(u.training?.skill?3:0)
            const u=empty.sort((a,b)=>priority(a)-priority(b))[0]
            for(const item of ['drakeplate','prism']){
              if(M.usable(s,u,item))return {kind:'equip',id:u.id,item}
              if(item==='drakeplate'&&!heavy)continue
              const craft=quote(s,'craft',item)
              if(craft){budget--;return craft}
            }
          }
          if(stock.metal>=4&&stock.stone>=4&&stock.crystal>=1){
            const upgrade=!site?quote(s,'build','forge'):!site.branch||heavy&&site.level<4?
              quote(s,'upgrade','forge',{index:idx,branch:1}):null
            if(upgrade){budget--;return upgrade}
          }
          const trained=line.find(u=>['drakeplate','prism'].includes(u.gear)&&!u.training?.temper)
          if(trained){
            const temper=quote(s,'train','temper',{id:trained.id})
            if(temper){budget--;return temper}
          }
        }
        if(!budget||s.gold[0]<24||line.length<5||!foes.length||M.townBlocked(s,'actions'))return
        if(map.rules.city&&map.limit-s.round<9&&(M.ecoCount(s,0)<map.rules.buildings||
          map.rules.project!=='off'&&M.projectLevel(s,0)<3))return
        const index=s.eco.sites.findIndex(p=>p?.type==='academy'&&!p.side)
        const site=s.eco.sites[index]
        const advance=site&&!site.branch&&quote(s,'upgrade','academy',{index,branch:1})
        if(advance){budget--;return advance}
        if(!site||M.townBlocked(s,'train'))return
        const ordered=own.slice().sort((a,b)=>nearest(a,foes)-nearest(b,foes))
        const skill=site.branch===1?'flurry':'focus'
        const types=site.branch?[skill,'vigor']:['vigor']
        for(const type of types){
          const course=eco.courses[type]
          const u=ordered.find(v=>!v.guard&&!v.training?.[course.slot]&&
            (v===chief||type===skill||v.hp<=stats(v).hp*.8||mode===4))
          if(!u)continue
          const lesson=quote(s,'train',type,{id:u.id})
          if(lesson){budget--;return lesson}
          const stock=M.ecoStock(s,0)
          for(const [k,n] of Object.entries(course.cost)){
            if(stock[k]>=n)continue
            const buy=quote(s,'buy',k)
            if(buy&&s.gold[0]+eco.quote(s,buy).gold>=22){budget--;return buy}
          }
        }
      },
      formation(c,intent){
        const {s,map,line,foes,chief,threats}=c
        // With fog the filtered army can be empty while the war is
        // still live. A vacant enemy workshop is no reason to give up
        // the only keep that can muster the next wave.
        if(s.fog&&line.length)intent.exclude=a=>a.kind==='move'&&a.id===chief.id
        if(foes.length>=2&&s.gold.length>2){
          // A shot from the edge of range often saves a whole unit.
          // Count immediate and next-move attackers separately. A lord
          // stays on its keep whenever its army can still deploy.
          const {range}=c
          const pressure=p=>{
            let n=0
            for(const v of foes){
              const r=range.get(v),gap=d(p,v)-r.reach
              if(gap<=0)n+=1.65
              else if(!v.guard&&v.type!=='leader'&&gap<=r.mp)n+=gap<=r.mp*.7?1:.55
            }
            return n
          }
          const regroup=!threats.length&&map.limit-s.round>=6&&s.round%4!==0&&line.length<12
          intent.exposure=(u,p,cover,attack)=>{
            if(!attack&&!regroup)return 0
            const danger=pressure(p)
            if(!danger)return 0
            let company=0
            for(const v of line)if(v!==u&&d(v,p)<=3&&++company===2)break
            const risk=danger-company*.38
            if(!attack)return risk>1?-Math.min(25,risk*7):0
            return Math.min(4,(cover-35)*.17)-Math.min(26,Math.max(0,risk)*5.5)
          }
          if(regroup){
            const maneuver=intent.maneuver
            intent.maneuver=()=>{
              const a=maneuver()
              if(!a||pressure(a)<1.5)return a
            }
          }
        }
        if(line.length<4||map.limit-s.round<5||threats.length||foes.length<4)return
        // An isolated vanguard can wait one move for a supporting column.
        // Never hold a unit that is in range, threatened or ready to finish
        // a lord. Reassess the screen when the next unit receives orders.
        const wait=new Set()
        for(const u of line){
          if(u.acted||u.mp!==stats(u).mp||d(u,chief)<5)continue
          const dist=nearest(u,foes)
          if(dist<5||dist>u.mp+stats(u).reach+1)continue
          const guards=foes.filter(v=>d(u,v)<=dist+2)
          if(guards.length<3||guards.some(v=>v.type==='leader'||d(u,v)<=stats(v).reach+1))continue
          if(!line.some(v=>v!==u&&d(u,v)<=4)&&line.some(v=>v!==u&&d(u,v)<=9))wait.add(u.id)
        }
        if(!wait.size)return
        const original=intent.maneuver
        intent.maneuver=()=>{
          const a=original()
          if(!wait.has(a?.id))return a
        }
        intent.exclude=a=>a.kind==='move'&&(wait.has(a.id)||a.id===chief.id)
      }
    }
  }
  const drive=(s,i)=>M.v7Commands(s,i,operations(i))

  function evaluate(copy,hidden){
    if(copy.phase==='lost')return -20000
    if(copy.phase==='won'&&!hidden)return 20000
    const {own,chief,foes,line,ranked,threats}=M.v7Context(copy)
    const risk=sum(threats,v=>Math.max(0,12-d(chief,v)))*5
    const guards=nearest(chief,line)
    const attack=sum(line,u=>Math.max(0,12-nearest(u,foes)))*1.65
    const lord=sum(ranked,f=>f.lord?210+f.lord.hp*3:0)
    const imbalance=sum(own,u=>M.strategyUnit(copy,u))-.82*sum(foes,u=>M.strategyUnit(copy,u))
    return imbalance-lord+attack+chief.hp*4-risk-Math.min(guards,6)*threats.length*5+
      M.income(copy,0)*6+M.ecoCount(copy,0)*16+M.projectLevel(copy,0)*55+Math.min(copy.gold[0],60)
  }
  function* choice(live,model,search){
    const prior=M.companyChoice(M.v7State(live),model)
    let index=prior.index,samples=0,commands=0
    yield
    if(search){
      const s=M.v4Visible(live),c=M.v7Context(s)
      const hidden=!!s.fog?.some(r=>r.includes('1'))
      const danger=c.threats.length>0
      const contact=c.line.some(u=>nearest(u,c.foes)<=stats(u).mp+stats(u).reach)
      const critical=danger||s.round===1||contact&&s.round%4===0
      if(critical&&c.foes.length&&!(hidden&&(s.wards?.length||s.domains))){
        const sorted=prior.values.map((v,i)=>i).sort((a,b)=>prior.values[b]-prior.values[a])
        const options=new Set([index,sorted[1],danger?4:s.round===1?2:0])
        let best=-Infinity
        for(const mode of options){
          const copy=M.strategyFork(s,Math.imul(s.round,0x9e3779b9))
          const next=drive(copy,mode)
          let n=0,usable=true
          while(copy.phase==='playing'&&copy.round===s.round){
            if(copy.side&&hidden)break
            const a=copy.side?M.ai(copy):next(copy)
            if(!a||++n>6*copy.units.length+180||!M.act(copy,a)){usable=false;break}
            if(hidden)copy.fog=s.fog
            commands++
            if(n%4===0)yield
          }
          if(!usable)continue
          samples++
          const score=evaluate(copy,hidden)+prior.values[mode]*110
          if(score>best){best=score;index=mode}
          yield
        }
      }
    }
    return {index,plan:{name:M.v7Names[index]},commands,samples,
      next:search?drive(live,index):M.v7Commands(live,index)}
  }
  async function cooperative(iter,running){
    let start=performance.now()
    while(running()){
      const step=iter.next()
      if(step.done)return step.value
      if(performance.now()-start>=22){
        await new Promise(resolve=>setTimeout(resolve,0))
        start=performance.now()
      }
    }
    return null
  }
  M.v7Turn=function(s,model=M.v7Model,search=true,running){
    if(!model||!M.v7Supported(s))return null
    const iter=choice(s,model,search)
    if(running)return cooperative(iter,running)
    let step
    do{step=iter.next()}while(!step.done)
    return step.value
  }
})()
