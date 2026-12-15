// A four-head, regularized estimator of full-game returns. Each row is a
// complete set of matched alternatives, never an ID or opponent observation.
;(()=>{
  'use strict'
  const M=globalThis.MV
  // Second training pass. Compare a short setup on the edge of the
  // opponent's reach with a protected buildup. Both use the Tidekin
  // archer's low price and may cross water instead of following roads.
  const tides=Object.freeze(['crossing','reserve','column'])
  M.v12cPlans=Object.freeze({...M.v12Plans,tide:Object.freeze([...M.v12Plans.tide,...tides])})
  const {distance:d,economy:E}=M
  const {act,move,near}=M.v11Orders
  function crossing(s,k){
    // Keep the column's construction prerequisites and reverse-distance
    // routing. Use surplus cash to get a firing line ready before departure.
    const round=s.round,base=M.v12BudgetOption(s,k+1),moved=new Set()
    let extra=10
    function next(live=s){
      if(live.side||live.round!==round||live.phase!=='playing')return null
      if(extra<=0)return base.next(live)
      const v=M.v4Visible(live),c=M.v7Context(v)
      const {chief,foes,range,line,ranked,map}=c,goal=ranked[0].goal
      if(!goal)return base.next(live)
      if(!chief.acted&&chief.hero?.bondRound!==round&&range.get(chief).reach<3){
        const bond=M.heroBonds(v,chief).find(b=>!b.reason&&!b.active&&b.type==='reefbow')
        if(bond){
          --extra
          return {kind:'bond',id:chief.id,type:bond.type,branch:bond.branch}
        }
      }
      const winds=v.bag.tailwind||0
      const danger=near(chief,foes)<9
      if(!danger&&winds>=2&&winds<6&&M.ecoStock(v).gem<2&&M.townLimits(v).actions===1){
        const buy=act('buy','gem',{amount:5})
        if(E.quote(v,buy)){--extra;return buy}
      }
      const a=base.next(live)
      if(a?.kind!=='end'||round>12)return a
      const bows=line.filter(u=>u.type==='reefbow')
      const price=M.stats({type:'reefbow',side:0}).cost
      const reserve=M.capitalLevel(v)<2?3:winds<4?8:0
      if(bows.length<6&&v.gold[0]>=price+reserve){
        const cells=M.recruitCells(live)
        if(cells.length){
          cells.sort((a,b)=>d(a,goal)-d(b,goal))
          --extra
          return {kind:'recruit',type:'reefbow',...cells[0]}
        }
      }
      if(danger||winds<2||k)return a
      // A covered position within a single move of the keep is still
      // close enough to intercept. Do not detach archers to reach water.
      for(const u of bows){
        if(u.acted||u.guard||!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        let best=d(u,goal),pick
        for(const p of M.moves(live,u.id,true)){
          if(d(chief,p)>range.get(u).mp||v.fog&&!M.explored(v,p))continue
          if(foes.some(f=>d(p,f)<=range.get(f).reach+range.get(f).mp))continue
          const cover=M.terrainInfo(v,p.x,p.y,u,0,range.get(u)).defense
          const cost=d(p,goal)-.016*cover-(map.tiles[p.y][p.x]==='w'?.5:0)
          if(cost<best){best=cost;pick=p}
        }
        if(pick){--extra;return move(u,pick)}
      }
      return a
    }
    return {next,samples:0,commands:0}
  }
  M.v12cOption=(s,plan,search=true,running)=>{
    const k=tides.indexOf(plan)
    if(k<0)return M.v12MarshalOption(s,plan,search,running)
    if(running&&!running())return Promise.resolve(null)
    if(M.v12MarshalGroup(s)!=='tide')throw Error('Tidekin duel required')
    const driver=k===2?M.v12BudgetOption(s,1):crossing(s,k)
    const t={...driver,plan:{name:plan}}
    return running?Promise.resolve(t):t
  }
  const names=[...new Set(Object.values(M.v12cPlans).flat())]
  M.v12cNames=Object.freeze([...M.v12bNames,...names])
  M.v12cModel=Object.freeze({version:'12.3',heads:M.v12MarshalModel,previous:M.v12bModel})
  M.v12MarshalValues=(x,model)=>{
    const {prior,strength,axes,points}=model
    const values=prior.map(v=>v*strength)
    let total=strength
    for(const [state,rewards] of points){
      let delta=0
      for(const [axis,scale] of axes){
        const d=axis===20?Number(x[axis]!==state[axis]):x[axis]-state[axis]
        delta+=scale*d*d
      }
      const weight=Math.exp(-delta)
      total+=weight
      for(let j=0;j<values.length;j++)values[j]+=weight*rewards[j]
    }
    return values.map(v=>v/total)
  }
  M.v12MarshalPick=(x,head,model)=>{
    if(model.keepIncumbent)return 'standard'
    const values=M.v12MarshalValues(x,model)
    return (model.arms??M.v12cPlans[head])[values.indexOf(Math.max(...values))]
  }
  M.v12cTurn=function(s,model=M.v12cModel,search=true,running){
    if(!model||!M.v7Supported(s))return null
    if(running&&!running())return Promise.resolve(null)
    const head=M.v12MarshalGroup(s)
    if(!head)return M.v12bTurn(s,model.previous,search,running)
    const plan=M.v12MarshalPick(M.v12MarshalInputs(s),head,model.heads[head])
    const turn=M.v12cOption(s,plan,search,running)
    const wrap=t=>t&&(!running||running())?{...t,index:M.v12bNames.length+names.indexOf(plan)}:null
    return running?Promise.resolve(turn).then(wrap):wrap(turn)
  }
})()
