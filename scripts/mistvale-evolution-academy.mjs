// A capped town can train one unit before the ordinary market and draft
// consume its remaining slots. Only a first attack benefits from Flurry.
export function installAcademy(M){
  const turn=M.v1313Turn,E=M.economy
  function lesson(live,p){
    if(!live.eco||!M.townLimits(live).actions||M.townBlocked(live,'actions'))return
    const s=M.v4Visible(live),rank=M.stats
    if(!E.has(s,0,'market')||!E.has(s,0,'academy')||M.capitalLevel(s,0)<2)return
    const troops=s.units.filter(u=>!u.side&&u.hp>0)
    const chief=troops.find(u=>u.type==='leader')
    if(!chief||troops.length<p.force||chief.hp<rank(chief).hp*.75)return
    const foes=s.units.filter(f=>f.side&&f.hp>0&&!f.guard)
    if(foes.some(f=>M.distance(f,chief)<=rank(f).reach))return
    const ready=E.has(s,0,'academy',1,2)
    const fields=M.ecoStock(s,0)
    if(!ready){
      if(E.has(s,0,'academy',2)||fields.gem<3+p.gems||fields.metal<2+p.metal)return
      const index=E.plotIndex(s,'academy')
      const a={kind:'economy',op:'upgrade',type:'academy',index,branch:1}
      if(index>=0&&E.quote(s,a))return a
      return
    }
    if(fields.gem<2+p.gems||fields.metal<2+p.metal||M.townBlocked(s,'train'))return
    let best=0,order
    for(const u of troops){
      if(u.acted||u.guard||u.training?.skill)continue
      const r=rank(u),w=r.attacks[0]
      if(!w||w.reach<2)continue
      let opportunity=0
      for(const v of foes){
        const distance=M.distance(u,v)
        if(distance>w.reach+u.mp)continue
        const threat=v.type==='leader'?1.6:1
        const contact=distance<=w.reach&&M.inReach(s,u,v,w.reach)
        opportunity=Math.max(opportunity,threat*(contact?1:.55))
      }
      if(!opportunity)continue
      const score=opportunity*w.damage*(.6+.4*u.hp/r.hp)
      const a={kind:'economy',op:'train',type:'flurry',id:u.id}
      if(score>best&&E.quote(s,a)){best=score;order=a}
    }
    return order
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const p=model?.weights?.academy
    if(!p)return turn(s,model,search,running)
    const {round,chapter,seat}=s
    const wrap=driver=>{
      if(!driver||running&&!running())return null
      let offered=false
      return {...driver,next(live=s){
        if(running&&!running()||live.side||live.phase!=='playing'||live.round!==round||
          live.chapter!==chapter||live.seat!==seat)return null
        if(!offered){
          offered=true
          const a=lesson(live,p)
          if(a)return a
        }
        return driver.next(live)
      }}
    }
    const base=turn(s,model,search,running)
    return running?Promise.resolve(base).then(wrap):wrap(base)
  }
}
