// Opening plans are shared by the browser, the training league and replays.
// Compute plans from stable public information, and re-evaluate each order
// with only the acting army's current contacts and treasury.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const {distance:d}=M
  const {move}=M.v11Orders
  const plans=Object.freeze({
    duel:Object.freeze(['standard','barrage','fork','rampart']),
    tide:Object.freeze(['standard','barrage','fork','rampart','estuary','breaker']),
    triad:Object.freeze(['standard','citadel','response','isolation','rampart']),
    wide:Object.freeze(['standard','citadel','rampart'])
  })
  const group=(pool,race)=>pool==='duel'&&race===4?'tide':pool
  M.v12MarshalOptions=(pool,race)=>plans[group(pool,race)]
  M.v12MarshalGroup=s=>{
    if(!M.v7Supported(s))return null
    const r=M.mapOf(s).rules
    if(s.gold.length===2)return M.v12Eligible(s)?group('duel',M.stageConfig(s.config,s.chapter).race):null
    return s.gold.length===3&&r.victory==='eliminate'?'triad':'wide'
  }
  M.v12MarshalInputs=s=>{
    const x=M.v12LeagueInputs(s)
    const posts=M.mapOf(s).spawns.filter(p=>p.type==='leader')
    const home=posts.find(p=>!p.side)
    const gaps=posts.filter(p=>p.side&&p.side<s.gold.length).map(p=>d(p,home))
    const race=M.stageConfig(s.config,s.chapter).race
    return x.concat(Math.max(...gaps)-Math.min(...gaps),race)
  }

  // Reposition before a ranged shot if the gain in a firing lane outweighs
  // exposure to visible enemies. Holding fire costs the entire next activation,
  // so reserve the shot and recheck it after actually moving into the lane.
  function lane(c,live,a){
    const {s,line,range,foes}=c
    const u=line.find(p=>p.id===a.id)
    if(!u||!u.mp||u.guard)return
    const w=range.get(u).attacks[a.attack]
    if(!w||w.reach<2)return
    const v=foes.find(p=>p.id===a.target)
    if(!v)return
    const merit=p=>{
      const f=M.forecast(s,p===u?u:{...u,x:p.x,y:p.y},v,w)
      const harm=M.expected(f.attacker),back=M.expected(f.defender)
      const exposure=foes.reduce((cost,t)=>{
        if(t===v&&harm>=v.hp)return cost
        const r=range.get(t),gap=d(t,p)-r.reach
        return cost+(gap<=0?1:!t.guard&&t.type!=='leader'&&gap<=r.mp ? .7 : 0)
      },0)
      const cover=M.terrainInfo(s,p.x,p.y,u,0,range.get(u)).defense
      const screen=line.some(g=>g!==u&&['line','armor'].includes(M.formation(g))&&
        d(g,p)===1&&d(v,g)===d(v,p)-1)
      const fort=p===u?0:M.defensePreview(s,u,p)?.damage??0
      return Math.min(v.hp,harm)-back*.85+cover*.11-4.5*exposure+(screen?2:0)-fort
    }
    let best=merit(u)+2.25,at
    for(const p of M.moves(live,u.id,true)){
      if(s.fog&&!M.explored(s,p)||!M.inReach(s,p,v,w.reach))continue
      const value=merit(p)
      if(value>best){best=value;at=p}
    }
    if(at)return move(u,at)
  }
  function rampart(s){
    const base=s.gold.length>2?M.v12Fronts(s,0):M.v12Fortress(s,2)
    const round=s.round,staged=new Set()
    let shot,extra=12
    return {...base,next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      if(shot){
        const order=shot
        shot=null
        if(M.preview(live,order.id,order.target,order.attack))return order
      }
      const a=base.next(live)
      if(a?.kind==='attack'&&extra>0&&!staged.has(a.id)){
        const c=M.v7Context(M.v4Visible(live))
        const step=lane(c,live,a)
        if(step){
          staged.add(a.id)
          extra--
          shot=a
          return step
        }
      }
      if(a?.kind==='end'&&extra>0&&round<M.mapOf(live).limit){
        // When the town action is spent, unsold stock cannot fund a
        // recruit. Use ready cash for a screen if a keep is threatened.
        const c=M.v7Context(M.v4Visible(live))
        const cells=M.recruitCells(live)
        if(c.threats.length&&cells.length&&c.line.length<10){
          const target=c.threats[0]
          const troops=M.recruitTypes(c.s).map(type=>({type,r:M.stats(M.twilightUnit(c.s,{type,side:0}))}))
            .filter(t=>t.r.cost<=c.s.gold[0])
          if(troops.length){
            const value=t=>(t.r.hp+8*t.r.reach+(['armor','line'].includes(t.r.role)?20:0))/t.r.cost
            troops.sort((a,b)=>value(b)-value(a))
            cells.sort((a,b)=>d(a,target)-d(b,target))
            extra--
            return {kind:'recruit',type:troops[0].type,...cells[0]}
          }
        }
      }
      return a
    }}
  }

  M.v12MarshalOption=function(s,plan,search=true,running){
    if(running&&!running())return Promise.resolve(null)
    const head=M.v12MarshalGroup(s)
    if(!plans[head]?.includes(plan))throw Error('Unavailable marshal plan '+plan)
    let turn
    switch(plan){
      case 'standard':turn=M.v12bTurn(s,M.v12bModel,search,running);break
      case 'barrage':turn=M.v12Fortress(s,1);break
      case 'fork':turn=M.v12Fortress(s,2);break
      case 'rampart':turn=rampart(s);break
      case 'estuary':case 'breaker':turn=M.v12Tide(s,+(plan==='breaker'));break
      case 'citadel':turn=M.v12Fronts(s,0,search,running);break
      case 'response':case 'isolation':turn=M.v12Triad(s,+(plan==='isolation'),search,running);break
    }
    const wrap=t=>t&&(!running||running())?{...t,plan:{name:plan}}:null
    return running?Promise.resolve(turn).then(wrap):wrap(turn)
  }
  M.v12Plans=plans
})()
