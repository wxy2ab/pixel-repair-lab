// All losses can nominate new clocks. Features concern the failed game
// and search choices only. No previous game's calendar goes to live play.
export function menu(frames,players){
  const end=frames.at(-1).p.round,open=!frames[0].p.town
  const front=frames.find(f=>f.p.firing||f.p.offensive||f.p.urgent)?.p.round??end
  const cut=open?end:Math.min(end-1,Math.max(3,front-1))
  const choices=[]
  const add=(kind,start,axis=0,span=1)=>{
    if(start<1||start>end)return
    const name=[kind,start,axis,span].join('_')
    if(!choices.some(t=>t.name===name))choices.push({name,kind,start,span,axis})
  }
  if(open){
    add('route',end,1,3)
    add('route',end,-1,3)
    add('focus',Math.min(end,5))
    if(players>2)add('split',Math.min(end,5))
  }
  for(const a of [1,-1]){
    add('route',cut-1,a,4)
    add('route',end-3,a,5)
  }
  if(!open)for(const a of [1,-1]){
    add('route',end-1,a,3)
    add('route',Math.max(2,front-4),a,3)
  }
  if(open){
    add('focus',4)
    if(players>2)add('split',4)
  }
  return choices
}

// Shrink toward a global success and cost prior when the current
// neighbourhood is sparse. The action and turn window are both arms.
export function pick(list,frames,players,history,attempts){
  const first=frames[0].p,last=frames.at(-1).p
  const open=!first.town,fog=first.fog
  const options=[]
  for(const q of list){
    if(attempts.some(a=>a.q.name===q.name))continue
    const lead=last.round-q.start
    let weight=0,wins=0,actions=0
    for(const a of history){
      if(a.open!==open||a.q.kind!==q.kind)continue
      const w=(a.players===players?1:.44)*(a.fog===fog?1:.6)*(a.q.axis===q.axis?1:.45)/
        (1+Math.abs(a.lead-lead))
      weight+=w
      wins+=w*a.win
      actions+=w*a.actions
    }
    const similar=attempts.filter(a=>a.q.kind===q.kind&&a.q.start===q.start)
    const inert=similar.some(a=>!a.edits)
    const probability=(1+wins)/(7+weight)
    const cost=(3*(open?475:1400)+actions)/(3+weight)
    const score=(probability+.08/Math.sqrt(1+weight))*(inert?.12:similar.length?.70:1)/Math.sqrt(100+cost)
    options.push({q,players,lead,fog,open,weight,probability,cost,score})
  }
  return options.sort((a,b)=>b.score-a.score)[0]
}
