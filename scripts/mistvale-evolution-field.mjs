// This installer is shared by the local simulator and the standalone HTML.
// The controller only sees the current player's public view.
export function installField(M){
  const turn=M.v1313Turn,d=M.distance
  function command(view,action,p){
    const s=M.v4Visible(view),points=s.commands[0].points
    const roster=s.units.filter(u=>!u.side&&u.hp>0),foes=s.units.filter(u=>u.side&&u.hp>0)
    const ranks=new Map([...roster,...foes].map(u=>[u,M.stats(u)]))
    const attacking=action.kind==='attack'
    const effects=roster.map(u=>{
      const r=ranks.get(u),leader=u.type==='leader',active=attacking&&action.id===u.id
      let danger=0,offense=0
      for(const f of foes){
        const far=d(u,f),enemy=ranks.get(f)
        if(far<=enemy.reach+enemy.mp)
          danger+=far<=enemy.reach?1:.48
        if(!u.acted&&!u.guard&&far<=r.reach+u.mp){
          for(const a of r.attacks)if(far<=a.reach+u.mp){
            const close=far<=a.reach||active
            const hits=a.strikes*(close?1:.55)*(f.type==='leader'?1.55:1)
            offense=Math.max(offense,hits)
          }
        }
      }
      const priority=leader?2.4:1
      return {u,ward:Math.min(3,danger)*priority*5,
        heal:Math.min(12,Math.max(0,r.hp-u.hp))*priority*(danger?1:.45),
        charge:offense*1.5}
    })
    const kinds=points>=3?['ward','charge','heal']:['ward']
    let best
    for(const center of roster){
      // Do not divert an order from a strike already in progress.
      if(attacking&&d(center,roster.find(u=>u.id===action.id))>1)continue
      const group=effects.filter(x=>d(center,x.u)<=1)
      for(const kind of kinds){
        const value=group.reduce((sum,x)=>sum+x[kind],0)*p[kind]/100
        if(!value||kind==='heal'&&value<p.minimumHeal)continue
        const keep=action.kind==='order'&&action.id===center.id&&kind===action.order
        const score=value+(keep?p.inertia:0)
        if(!best||score>best.score)best={kind,id:center.id,score}
      }
    }
    if(!best||attacking&&best.score<p.insert)return
    if(action.kind==='order'&&action.order===best.kind&&action.id===best.id)return
    return {kind:'order',order:best.kind,id:best.id}
  }

  // Spend a training slot only for an imminent, legal attack. Leave enough
  // gold and materials to avoid displacing the next ordinary reinforcement.
  function advance(view,action,p){
    const s=M.v4Visible(view)
    if(!s.eco||s.gold[0]<p.reserve+3||M.townBlocked(s,'train'))return
    const u=s.units.find(t=>!t.side&&t.id===action.id)
    if(!u||u.hero?.level!==2||!M.economy.has(s,0,'hall'))return
    const stock=M.ecoStock(s)
    if(stock.wood<5||stock.stone<5||s.units.filter(t=>!t.side).length<5)return
    const h=M.heroUpgrade(s,u)
    if(h.methods.some(t=>t.id==='xp'&&!t.reason)||!h.methods.some(t=>t.id==='resources'&&!t.reason))return
    if(!s.units.some(f=>{
      if(!f.side)return false
      const r=M.stats(f)
      return d(f,u)<=r.mp+r.reach
    }))return
    return {kind:'levelHero',id:u.id,method:'resources'}
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const p=model?.weights?.field
    if(!p)return turn(s,model,search,running)
    if(running&&!running())return Promise.resolve(null)
    const driver=turn(s,model,search),{chapter,seat,round}=s
    let pending,learner,paid=false,extra=false
    const wrapped=driver&&{...driver,next(view=s){
      if(running&&!running()||view.phase!=='playing'||view.side||view.chapter!==chapter||
        view.seat!==seat||view.round!==round)return null
      if(learner!==undefined){
        const id=learner,u=view.units.find(t=>!t.side&&t.id===id)
        learner=undefined
        if(u&&M.heroTree(view,u).some(t=>t.id==='strength'&&!t.reason))
          return {kind:'talent',id,talent:'strength'}
      }
      const a=pending??driver.next(view)
      pending=undefined
      if(!a)return a
      if(p.school&&!paid&&a.kind==='attack'){
        const level=advance(view,a,p.school)
        if(level){paid=true;pending=a;learner=level.id;return level}
      }
      const pool=view.commands?.[0]
      if(p.command&&!extra&&pool&&!pool.used&&pool.points>=2&&(
        a.kind==='order'&&['ward','charge'].includes(a.order)||a.kind==='attack')){
        const chosen=command(view,a,p.command)
        if(chosen){
          extra=true
          if(a.kind==='attack')pending=a
          return chosen
        }
      }
      return a
    }}
    return running?Promise.resolve(running()?wrapped:null):wrapped
  }
}
