// Campaign options share the engine's task, path, town and supply rules.
// The learned policy can alter combat and formation choices, never M.act.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d}=M
  const names=Object.freeze(['patrol','breakthrough','bastion','relay','volley','escort'])
  const styles=['balanced','raider','warden','explore','raider','balanced']
  const known=(s,p)=>!s.fog||M.explored(s,p)
  const pos=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const peak=r=>Math.max(...r.attacks.map(a=>a.strikes*a.damage))
  function visible(state){
    // The engine uses seed to select a discretionary city path. Fix that
    // choice independently of both the combat and resource streams.
    const s=M.strategyView(state)
    s.seed=0
    return s
  }
  function replaceRecruit(s,cmd,mode,foes){
    const rank=type=>stats(M.twilightUnit(s,{type,side:0}))
    // Standard AI has already budgeted for the contract and engineering.
    const ceiling=rank(cmd.type).cost
    const options=M.recruitTypes(s).map(type=>({type,r:rank(type)}))
    const own=s.units.filter(u=>!u.side)
    const candidates=options.filter(v=>v.r.cost<=ceiling)
    const score=({r,type})=>{
      const mobile=r.mp+3*Number(!!r.mobility.fly)+Number(r.mobility.water==='aquatic')
      const duel=foes.reduce((a,u)=>a+Math.max(...r.attacks.map(w=>M.matchup(w,u))),0)/Math.max(1,foes.length)
      const missingHeal=r.heal&&!own.some(u=>stats(u).heal)
      const repeat=own.filter(u=>u.type===type).length
      return (peak(r)+r.hp*(mode===2?.58:.19)+duel*.6+
        (r.reach-1)*(mode===4?19:mode===3?2:6)+mobile*(mode===3?6:1.6)+
        (missingHeal&&mode===5?20:0)-repeat*(mode===4?1:3))/r.cost**.6
    }
    candidates.sort((a,b)=>score(b)-score(a))
    return candidates.length?{...cmd,type:candidates[0].type}:cmd
  }

  // Let a mobile volunteer collect a visible upgrade on the way to a
  // task. Do not divert the assigned courier, encounter a guardian or walk
  // through an unexplored cell to take it.
  function detour(s,base,foes){
    const u=s.units.find(v=>v.id===base.id)
    if(!u||u.type==='leader'||u.mp!==stats(u).mp||M.operationReserved(s,u))return
    const items=M.mapOf(s).loot?.filter((p,i)=>!s.taken.includes(i)&&known(s,p)&&
      ['boots','cloak','prism','bell','medal','elixir','potion','phoenix'].includes(p.item)&&
      !M.wildAt?.(s,p)&&d(u,p)<u.mp&&d(p,base)<d(u,base)&&!foes.some(v=>M.inReach(s,v,p)))
    if(!items?.length)return
    const p=M.moves(s,u.id,true).find(q=>items.some(t=>!d(t,q))&&q.path.every(t=>known(s,t))&&
      q.cost+(d(q,base)||0)<=u.mp)
    if(p)return pos(u,p)
  }
  function field(s,mode,own,foes){
    const map=M.mapOf(s),lord=own.find(u=>u.type==='leader')
    const defend=map.defendKeep||map.mission==='hold'
    const rush=mode===1,safe=mode===2||mode===5,relay=mode===3
    const ranks=new Map(s.units.map(u=>[u,stats(u)]))
    const protect=own.find(u=>u!==lord&&M.operationReserved(s,u))??lord
    const critical=map.mission==='commander'
    const danger=foes.some(v=>lord&&d(v,lord)<=ranks.get(v).reach+1)
    const advanceLord=!defend&&(rush||relay)&&!s.quest&&!s.tide&&!s.dispatch&&
      !map.recruits?.length&&lord&&lord.hp>.66*ranks.get(lord).hp
    function exposure(u,p,exclude,kill=0){
      let total=0
      for(const v of foes){
        const r=ranks.get(v),gap=d(p,v)-r.reach
        if(gap>r.mp||v.guard&&gap>0)continue
        const chance=gap<=0?.68:gap<=2?.47:.21
        total+=chance*peak(r)*(v===exclude?1-kill:1)
      }
      return total
    }
    function position(u,p,gain,cover){
      const risk=exposure(u,p)
      const group=own.some(v=>v!==u&&d(p,v)<=1)
      const flank=mode===5&&protect&&u!==protect?Math.max(0,5-d(protect,p))*1.8:0
      const vulnerable=risk>u.hp*.8
      const shield=cover*.09+(group?2:0)+flank
      return Math.min(8,gain)*(relay?2:rush?1:0)+shield-
        risk*(u===lord?1:safe?.46:rush?.09:.22)-(vulnerable&&safe?8:0)
    }
    function exchange(u,a,v,w,cover){
      const duel=M.forecast(s,a,v,w),r=M.exchangeOdds(a,v,duel)
      const boss=v.type==='leader',finish=boss&&critical
      const threat=lord&&d(lord,v)<=ranks.get(v).reach+1
      const reach=d(a,v),free=!duel.defender
      const risk=exposure(u,a,v,r.kill)*(1-.006*Math.min(75,cover))
      const dangerCost=finish&&r.kill>.88?0:(u===lord?1.4:safe?.63:rush?.16:.36)*
        (Math.min(u.hp,risk)+Math.min(25,Math.max(0,risk+r.taken-u.hp+3)))
      const formation=mode===5&&protect?Math.max(0,4-d(protect,a))*2:0
      const focus=own.some(b=>b!==u&&!b.acted&&M.inReach(s,b,v))
      return r.dealt+(finish?99:mode===4?46:31)*r.kill+8*r.enemyRevive+
        (boss?(finish?35:rush?27:9):0)+(threat&&danger?18:0)+formation+
        (focus?5*(1-r.kill):0)+(free?mode===4?11:4:0)+cover*.11+Math.min(reach,4)-
        (u===lord?1.25:safe?1:.72)*r.taken-(u===lord?92:safe?48:24)*r.loss-dangerCost
    }
    return {position,exchange,advanceLord}
  }
  function order(s,mode){
    const prefs={style:styles[mode],heroMode:'assist',focus:0}
    if(!mode)return M.standardAI(s,prefs)
    const own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side)
    const intent=field(s,mode,own,foes)
    const base=M.standardAI(s,prefs,intent)
    if(!base)return null
    if(intent.source){
      if(mode===5&&base.kind==='move'&&intent.source==='mission')return detour(s,base,foes)??base
      return base
    }
    if(base.kind==='recruit')return replaceRecruit(s,base,mode,foes)
    if(mode!==3){
      const use=M.superItems(s,{...prefs,super:true},base,{})
      if(use)return use
    }
    return base
  }
  function v4Command(state,mode){
    if(state.side||state.phase!=='playing')return null
    if(!Number.isInteger(mode)||!names[mode])throw Error('Invalid formation')
    const s=visible(state)
    const cmd=order(s,mode)
    // A scout cannot walk through an unseen occupant. For such orders the
    // normal movement API remains the authority on accessible cells.
    if(state.fog&&s.units.length!==state.units.length&&cmd){
      if(cmd.kind==='move'&&!M.moves(state,cmd.id).some(p=>!d(cmd,p))||
         cmd.kind==='travel'&&!M.portalAt(state,state.units.find(u=>u.id===cmd.id))?.can||
         cmd.kind==='recruit'&&!M.recruitCells(state).some(p=>!d(cmd,p))){
        s.units=state.units
        return M.standardAI(s,{style:'balanced',heroMode:'assist',focus:0})
      }
    }
    return cmd
  }
  Object.assign(M,{v4Names:names,v4Command,v4Visible:visible})
})()
