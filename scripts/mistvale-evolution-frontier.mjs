// Training only. The prefix is an opaque identity, never a source of
// entropy. Do not inspect snapshots, action logs or the final enemy roster.
const clamp=x=>Math.max(0,Math.min(1,x))
const signed=x=>Math.max(-1,Math.min(1,x))

// River training stages 1-4, non-winning natural continuations. These
// counts measure whether a strategic edit changed any actual commands.
// Shrink small samples towards 80% so rare pairs can still be explored.
const changed={
  'battery/guard':[27,31],'battery/levy':[78,79],'battery/reserve':[15,29],
  'finish/levy':[19,19],'finish/reserve':[6,26],'guard/levy':[45,80],
  'guard/march':[20,20],'guard/reserve':[47,52],'levy/reserve':[45,46]
}
function strategy(a,b,left){
  const x=a.x??{},pair=[a.name,b.name].sort().join('/')
  const [hits,total]=changed[pair]??[0,0]
  let value=.8*((hits+16)/(total+20)-.8)
  const danger=clamp(Math.max(x.risk??0,(x.threats??0)/2))
  if(a.name==='intercept')value+=.48*danger+(x.contact ? .08 : -.18)
  if(a.name==='guard')value+=.16*danger+.1*clamp((x.missing??0)/15)
  if(a.name==='finish'){
    if(x.targets&&(x.shots||x.approach))value+=.39
    else if(!x.foes&&!x.fog)value-=.23
  }
  if(a.name==='march')value+=x.troops>=3&&!x.shots&&!danger ? .18 : -.08
  if(['levy','battery','guard'].includes(a.name)){
    // v138Actions.muster cannot recruit in the last two rounds, or when
    // the army is full. Guard can still address an immediate threat.
    if(x.left<2||x.troops>=29||x.slot===0&&x.hall)value-=a.name==='guard' ? .08 : .26
    if(left<=2&&a.name!=='guard')value-=.18
  }
  return value
}

function tactical(kind,a,b){
  // "direct" has no forecast fields. Removing an expensive or risky plan
  // is a plausible intervention, even though its replacement has no stats.
  const direct=a.name==='direct',x=(direct?b.x:a.x)??{}
  const loss=clamp(x.loss??0)
  if(kind==='assist'){
    const net=signed((x.netAfterMove??x.surplus??x.net??0)/12)
    if(direct)return .08-.22*net
    const finish=clamp(x.finish??0),save=clamp(x.prevent??0)
    return .16*net+.21*(finish+save)+.88*((x.lord?finish:0)+(x.chief?save:0))
  }
  if(direct)return .06+.25*loss-.09*(x.reliable??0)
  const kill=clamp(x.kill??0)
  const force=clamp((x.damage??0)/Math.max(1,x.enemyHP??50))
  return .12*signed((x.gain??0)/12)+.14*kill-.25*loss+
    (x.lord ? .88*Math.max(kill,force) : 0)+(x.protect ? .12*force : 0)
}

// Encoded actions use flat command objects, or ordered arrays of them.
// Ignore differences in feature vectors and object property insertion order.
function identity(kind,option){
  if(kind==='strategy'||!option.action)return option.name
  const actions=Array.isArray(option.action)?option.action:[option.action]
  return JSON.stringify(actions.map(a=>Object.keys(a).sort().map(k=>[k,a[k]])))
}

export function rankFrontier(path,tried=new Set(),remaining=Infinity){
  const {nodes,trace,outcome}=path
  if(!nodes.length||remaining<=0)return []
  // The owner can be eliminated before the game ends, or leave remnants
  // that no longer run this controller. A strategic review is normally
  // due within five turns of the last decision. Cap the estimated horizon
  // instead of treating a long remnant suffix as time to change strategy.
  const last=nodes.at(-1).round
  const end=Math.max(last,Math.min(outcome.turns??Infinity,outcome.rounds??Infinity,last+4))
  const frontier=[],emitted=new Set()
  for(const [at,n] of nodes.entries()){
    const {round,kind,options,selected}=n,key=n.prefix+'/'+kind
    // The checkpoint is the start of the turn, not the individual order.
    const cost=trace.length-n.origin.offset
    if(cost>remaining)continue
    const b=options[selected],seen=new Set([identity(kind,b)])
    let visits=0
    for(const [i,a] of options.entries())if(i!==selected&&tried.has(key+'/'+i)){
      seen.add(identity(kind,a))
      visits++
    }
    const left=end-round,macro=kind==='strategy'
    // Tactical edits in the last few turns rarely convert a loss. An
    // immediate kill or rescue can still outweigh this timing preference.
    const runway=clamp((left-3)/9)
    const timing=macro ? .69+.43*runway : .36+.72*runway
    const effort=cost/Math.max(1,trace.length)
    const scoreBase=timing-.18*effort-.22*Math.log2(1+visits)
    const group=[]
    for(const [choice,a] of options.entries()){
      const id=key+'/'+choice
      if(choice===selected||tried.has(id)||emitted.has(id))continue
      const command=identity(kind,a)
      if(seen.has(command))continue
      seen.add(command)
      emitted.add(id)
      const value=macro?strategy(a,b,left):tactical(kind,a,b)
      // Within a family, prefer near-ties to alternatives the serving
      // policy judged much worse. Keep the penalty bounded for discoveries.
      const gap=Math.max(0,(b.x?.parentValue??0)-(a.x?.parentValue??0))
      const score=scoreBase+value-.1*clamp(gap/(macro ? .1 : 8))
      group.push({at,choice,kind,round,key,score,cost})
    }
    group.sort((a,b)=>b.score-a.score||a.choice-b.choice)
    // Do not let a large menu fill an entire batch of proposals.
    for(const [i,q] of group.entries())frontier.push({...q,score:q.score-.13*Math.log2(1+i)})
  }
  return frontier.sort((a,b)=>b.score-a.score||a.cost-b.cost||a.at-b.at||a.choice-b.choice)
}
