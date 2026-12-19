// Create one selector per player and game. A null decision delegates to
// the other selectors. Choosing the natural axis explicitly stays home.
export const styles=['spearhead','bastion','flank','attrition','pursuit']

export function tactics(style){
  const spear=style==='spearhead',guard=style==='bastion',flank=style==='flank'
  const mass=style==='attrition',chase=style==='pursuit'
  if(!spear&&!guard&&!flank&&!mass&&!chase)throw Error('Unknown tactical style')
  const act=p=>p?.plan?.actions?.[0]
  let turn,troops,regroup=-Infinity,contact=-Infinity,lane,salvo

  function observe(x){
    if(x.turn!==turn){
      // Ignore unobserved turns. The menu counts are turn-opening snapshots,
      // so this detects a net contraction, never an inferred casualty list.
      if(x.turn===turn+1&&troops-x.troops>=Math.max(2,troops*.2))
        regroup=x.turn+1
      turn=x.turn
      troops=x.troops
      salvo=undefined
    }
    if(lane&&turn>lane.until)lane=undefined
  }

  function axis(plans,natural,pressed){
    // Fresh axis offers already exclude an immediate home-front threat.
    // A one-turn response preserves the chance to reconsider next turn.
    let best=-Infinity,pick=null,hold=false
    for(const [i,p] of plans.entries()){
      if(i===natural||!['redirect','concentrate'].includes(p.name))continue
      const {visible,ready,guarded,region,near,span,focus,troops}=p.x
      if(![1,3].includes(span)||!ready)continue
      hold=true
      const seen=!!visible,close=seen&&near<=5,weak=seen&&guarded<=2
      const edge=region-guarded
      const same=lane&&lane.focus===focus
      const closing=same&&near<lane.near
      const stalled=same&&!closing&&turn>=lane.since+2
      const crowded=pressed||turn<=regroup
      const emergency=close&&near<=3&&(weak||edge>=0)
      if(!emergency){
        if(ready<2||crowded&&(!seen||near>8))continue
        if(guard&&(!seen||near>8||ready<3||region<2||crowded))continue
        if(mass&&(ready<4||ready*2<troops-1||seen&&edge<0))continue
        if(chase&&!seen&&turn-contact<=2)continue
        if(flank&&!seen&&turn-contact<=1)continue
      }

      // Unseen spawn points have zero *known* defenders. Give no exposed
      // target bonus for that absence of information.
      const defense=seen?guarded:4
      const support=Math.min(6,region)
      let value
      if(spear)value=12*visible-2*near+support-defense
      if(guard)value=3*support-2*defense-near
      if(flank)value=9*visible-4*defense-.55*near+support+5*(p.name==='redirect')
      if(mass)value=8*visible+4*support-2*defense-near
      if(chase)value=22*visible+8*weak+support-1.25*near-defense
      if(emergency)value+=32
      if(same)value+=stalled?-16:closing?(chase?18:8):3
      const commit=!crowded&&!close&&!guard&&!stalled&&near>8&&
        (spear||flank||chase&&seen||mass&&ready>=6&&edge>=2)
      if(span!==(commit?3:1))value-=6
      if(value>best){best=value;pick=i}
    }
    if(pick===null){
      if(hold)lane=undefined
      return hold?natural:null
    }
    const {focus,near,span}=plans[pick].x
    const since=lane&&lane.focus===focus&&near>=lane.near?lane.since:turn
    lane={focus,near,since,until:turn+span}
    return pick
  }

  function strike(plans,natural,pressed){
    const base=act(plans[natural])
    if(!base)return null
    contact=turn
    const protect=plans.some(p=>p.x?.ownLeader)
    if(protect)regroup=turn+1
    // The menu gives relative exchange score. Keep the incumbent as the
    // zero point. Riskier styles spend some of that score to end a fight.
    const limit=protect?.005:guard?.06:mass?.12:flank?.18:spear?.32:.4
    let best=0,pick=null
    for(const [i,p] of plans.entries()){
      if(i===natural)continue
      const a=act(p),x=p.x
      if(a?.target==null||a.id!==base.id||!['attack','skill'].includes(a.kind))continue
      const {gain,loss,kill,lord,taken,dealt,pressure,hero}=x
      if(![gain,loss,kill,taken,dealt,pressure].every(Number.isFinite))continue
      if(loss>limit||dealt<=0||protect&&(taken>0||gain<0))continue
      const same=a.target===base.target
      const follow=a.target===salvo&&salvo!==base.target
      // Never trade away a superior attack on the same victim simply to
      // pick a different technique. Re-evaluate each target from this menu.
      if(same&&gain<=0)continue
      const finish=kill>=.55,royal=!!lord
      const focus=follow?Math.min(1,pressure)*16:0
      let bonus=focus
      if(guard)bonus+=finish?8*kill:0
      if(mass)bonus+=(finish?15*kill:0)+4*Number(!!hero)*kill
      if(flank)bonus+=Number(!!hero)*(7*kill+5*Math.min(1,pressure))
      if(spear)bonus+=royal?8+22*Math.min(1,pressure):4*kill
      if(chase)bonus+=royal?12+16*kill+15*Math.min(1,pressure):6*kill
      if(royal&&kill>=.8)bonus+=12
      if(gain<=0&&!follow&&!finish&&!(royal&&(spear||chase)&&pressure>=.15))continue
      if(gain<-(royal&&!guard?24:guard?4:10))continue
      const caution=protect?2:guard?1.2:mass||pressed?.8:.4
      const value=gain+bonus-caution*(.35*taken+25*loss)
      if(value>best){best=value;pick=i}
    }
    // Keep only equality with a public target just selected this turn.
    // Never assume a hit, kill, or which action a delegated menu resolved to.
    salvo=pick===null?undefined:act(plans[pick]).target
    return pick
  }

  return (kind,plans,natural=0)=>{
    const x=plans?.[natural]?.x
    if(!x||!Number.isFinite(x.turn)||!Number.isFinite(x.troops))return null
    observe(x)
    // Visible opponents are pooled across seats. A normal four-player
    // opening should not be mistaken for three armies at our gate.
    const pressed=x.foes>1.35*x.troops*Math.max(1,x.sides-1)
    if(kind==='edit-axis')return axis(plans,natural,pressed)
    if(kind==='edit-strike')return strike(plans,natural,pressed)
    return null
  }
}
