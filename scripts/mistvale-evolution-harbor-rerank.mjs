// Family-level evidence is kept separate from execution-level evidence.
// A loss can be followed by another implementation of the same idea.
export function improved(a,b){
  return b.win&&(!a.win||b.rounds<=a.rounds&&b.losses<=a.losses&&
    (b.rounds<a.rounds||b.losses<a.losses))
}
export function outcome(c){
  if(c.in?.killed&&(!c.out||c.in.offset<c.out.offset))return 'overrun'
  if(!c.out)return 'noShot'
  return c.out.killed?'converted':'unfinished'
}
export function observe(t,variants){
  const base=t.results.base
  const data={}
  for(const name of Object.keys(variants)){
    const a=t.results[name]
    data[name]={good:improved(base,a),win:a.win,time:a.timeout,signal:outcome(t.contact[name])}
  }
  return {index:t.index,players:t.players,fog:t.fog,won:base.win,signal:outcome(t.contact.base),data}
}

// The original profile is known for an offline search. The second
// decision sees only the first trial's diagnosis. No later labels
// may influence either decision. Weight a similar situation more, and
// smooth sparse slots with their strategy's observed performance.
export function recommend(families,history,x,first=null,limit='any'){
  if(!['any','switch','stay'].includes(limit))throw Error('Unknown constraint')
  if(history.some(y=>y.index>=x.index))throw Error('Same or future batch')
  const options=[]
  for(const [family,arms] of Object.entries(families)){
    if(first&&limit==='switch'&&family===first.family)continue
    if(first&&limit==='stay'&&family!==first.family)continue
    let combined=0,weight=0
    const scored=[]
    for(const arm of arms){
      if(arm===first?.arm)continue
      let n=0,hits=0
      for(const past of history){
        if(past.won!==x.won)continue
        if(first&&past.data[first.arm].good)continue
        let w=(past.players===x.players?1:.22)*(past.fog===x.fog?1:.75)
        if(past.signal!==x.signal)w*=.64
        if(first&&past.data[first.arm].signal!==first.signal)w*=.55
        hits+=w*past.data[arm].good
        n+=w
      }
      combined+=hits
      weight+=n
      scored.push({family,arm,n,hits})
    }
    // A map with three observed alternatives is still one example for
    // the prior. Use a mean rather than three independent counts.
    const mean=(1+combined/scored.length)/(5+weight/scored.length)
    for(const item of scored)options.push({...item,mean,value:(item.hits+3*mean)/(item.n+3)})
  }
  return options.sort((a,b)=>b.value-a.value)
}
export function replay(families,history,sample){
  const {data,...x}=sample
  const pick=recommend(families,history,x)[0]
  const result=data[pick.arm]
  const first={family:pick.family,arm:pick.arm,signal:result.signal}
  const paths={}
  for(const limit of ['any','switch','stay']){
    const path=[first.arm]
    if(!result.good){
      const alt=recommend(families,history,x,first,limit)[0]
      path.push(alt.arm)
    }
    paths[limit]={path,success:data[path.at(-1)].good}
  }
  return {first,paths}
}

// A live selector has no completed anchor. Lock one choice per family
// using earlier batches only. Never pick the best arm after the game.
export function select(families,rows,players,cut){
  if(rows.some(r=>r.index>=cut))throw Error('Unseen batch required')
  const prior=rows.filter(t=>t.players===players)
  const score=name=>prior.reduce((n,t)=>{
    const {win,timeout}=t.results[name]
    if(typeof win!=='boolean'||typeof timeout!=='boolean'||win&&timeout)throw Error('Invalid terminal label')
    return n+Number(win)-Number(timeout)
  },0)
  return Object.fromEntries(Object.entries(families).map(([family,names])=>[family,
    names.map(name=>({name,score:score(name)})).sort((a,b)=>b.score-a.score)[0].name]))
}
