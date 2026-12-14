// A move in this tree is an entire side turn, never a single unit order.
// Policies see ordinary game states. Search entropy comes only from public
// terrain and initial deployment, independent of the real combat stream.
const round=n=>Math.round(n*10000)/10000
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const unique=items=>[...new Set(items)]
function randomStreams(s,map){
  let code=2166136261
  const key=map.tiles.join('|')+s.units.map(u=>[u.type,u.x,u.y,u.hp].join(',')).join('|')
  for(let i=0;i<key.length;i++)code=Math.imul(code^key.charCodeAt(i),16777619)
  return Array.from({length:8},(_,i)=>{
    let z=code+Math.imul(i+1,0x9e3779b9)
    z=Math.imul(z^z>>>16,0x7feb352d)
    z=Math.imul(z^z>>>15,0x846ca68b)
    return (z^z>>>16)>>>0
  })
}
function snapshot(s){
  // Preserve opaque registry references for the engine, without sampling
  // the saved seed or RNG. Clone every mutable field in the lesson state.
  const descriptors=Object.getOwnPropertyDescriptors(s)
  delete descriptors.seed
  delete descriptors.rng
  const slot=descriptors.chapter
  delete descriptors.chapter
  const copy=structuredClone(Object.defineProperties({},descriptors))
  if(slot)Object.defineProperty(copy,'chapter',slot)
  return copy
}
function outcome(M,s){
  const bodies=[0,0],hp=[0,0],villages=[0,0]
  for(const u of s.units){bodies[u.side]++;hp[u.side]+=u.hp}
  for(const owner of Object.values(s.villages))if(owner===0||owner===1)villages[owner]++
  return {phase:s.phase,reason:s.reason,bodies,hp,villages,progress:M.progress(s)}
}

function evaluate(M,s,map,sites){
  if(s.phase!=='playing')return s.phase==='won'?100:-100
  const own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side)
  const lord=own.find(u=>u.type==='leader'),rival=foes.find(u=>u.type==='leader')
  const left=Math.max(1,map.limit-s.round+1),urgent=1/left
  const stats=M.stats
  const pressure=(army,p)=>army.reduce((n,u)=>{
    const d=M.distance(u,p)-stats(u).reach
    return n+(d<=0?1:d<=stats(u).mp?.35:0)
  },0)
  const power=army=>army.reduce((n,u)=>{
    const r=stats(u),weapon=Math.max(...r.attacks.map(a=>a.damage*a.strikes))
    const cover=M.groundEvasion(map.tiles[u.y][u.x])
    return n+8+u.hp*.36+weapon*.25+cover*.1+r.heal*.6
  },0)
  const controls=side=>Object.values(s.villages).filter(k=>k===side).length
  let score=(power(own)-power(foes))*.51+(controls(0)-controls(1))*3
  const danger=pressure(foes,lord)
  score-=danger*7+13*(1-lord.hp/stats(lord).hp)
  if(map.mission==='commander'){
    score+=pressure(own,rival)*7+22*(1-rival.hp/stats(rival).hp)
    score-=urgent*14*Math.max(0,2-pressure(own,rival))
  }else if(map.mission==='hold'){
    const home=map.spawns.find(u=>!u.side&&u.type==='leader')
    const close=foes.filter(u=>M.distance(u,home)<=2).length
    const covered=own.some(u=>!M.distance(u,home))
    const incoming=(map.waves??[]).filter(w=>w.round>s.round&&w.round<=s.round+1)
      .reduce((n,w)=>n+w.spawns.length,0)
    score+=42*(s.round-1)/map.limit-6*close-(covered?0:15)-incoming*2
  }else{
    const progress=M.progress(s)
    const need=progress.required-progress.current
    const distances=sites.filter(p=>s.villages[M.villageKey(p)]!==0).map(p=>
      Math.min(...own.map(u=>M.distance(u,p)/stats(u).mp))).sort((a,b)=>a-b)
    score+=(progress.current/progress.required-.5)*(58+30*urgent)-
      distances.slice(0,Math.max(0,need)).reduce((n,d)=>n+Math.min(d,3),0)*(5+10*urgent)
  }
  return 90*Math.tanh(score/75)
}

export function searchFront(M,s){
  if(s.side||s.phase!=='playing')throw Error('Expected a live first side')
  const map=M.mapOf(s),streams=randomStreams(s,map)
  const sites=M.frontSites(map).goals
  const goal=['beacons','villages'].includes(map.mission)?'wings':map.mission==='hold'?'screen':'spear'
  const enemy=goal==='wings'?'wings':goal==='screen'?'spear':'screen'
  const counters=unique([enemy,enemy==='spear'?'line':'spear'])
  const root=snapshot(s)
  let nodes=0,commands=0
  function play(board,style,stream){
    nodes++
    const next=snapshot(board),orders=[]
    next.seed=next.rng=streams[stream]
    while(next.phase==='playing'&&next.side===board.side){
      if(orders.length>=64)throw Error('Front controller stalled '+style)
      const a=M.frontAction(next,style)
      if(!M.act(next,a))throw Error('Invalid front action '+JSON.stringify(a))
      orders.push(a)
      commands++
    }
    const quiet=orders.every(a=>a.kind!=='attack'&&a.kind!=='skill')
    return {next,orders,score:evaluate(M,next,map,sites),style,quiet}
  }
  const low=(a,b)=>a.score-b.score
  const ranked=M.frontStyles.map(style=>{
    const opening=play(root,style,0),first=opening.next
    const responses=first.phase==='playing'?counters.map(t=>play(first,t,1)).sort(low):[]
    const line=[style],second=[]
    const worst=responses[0]
    let score=opening.score
    if(worst){
      line.push(worst.style)
      score=worst.score
      if(worst.next.phase==='playing'){
        const alternate=style!==goal?goal:style==='screen'?'rally':'line'
        for(const choice of [style,alternate]){
          const turn=play(worst.next,choice,2)
          const reply=turn.next.phase==='playing'?play(turn.next,worst.style,3):null
          second.push({style:choice,score:reply?.score??turn.score,response:reply?.style})
        }
        second.sort((a,b)=>b.score-a.score)
        line.push(second[0].style)
        if(second[0].response)line.push(second[0].response)
        score=second[0].score
      }
      score=.8*score+.2*mean(responses.slice(1).map(r=>r.score))
    }
    // A second independent stream probes whether the opening only
    // succeeded because of one fortunate exchange.
    const repeat=opening.quiet?opening:play(root,style,4)
    const other=repeat.next.phase!=='playing'?repeat:opening.quiet&&worst?.quiet?worst:
      play(repeat.next,worst?.style??enemy,5)
    const values=[score,other.score,...responses.map(r=>r.score),...second.slice(0,1).map(r=>r.score)]
    return {style,score:round(.72*score+.28*other.score),line,opening:opening.orders,
      min:round(Math.min(...values)),max:round(Math.max(...values)),outcome:outcome(M,first),
      replies:responses.map(r=>[r.style,round(r.score)]),continuations:second.map(r=>[r.style,round(r.score)])}
  }).sort((a,b)=>b.score-a.score)
  return {ranked,nodes,commands,method:'front-two-round'}
}
