// Training and inference use a coarse public match configuration. Do not
// expose seed, map ID, initial terrain profiles, hidden sides or end states.
export function context(c){
  return [c.mode,c.size,c.fog,c.richness,c.townLimits?.actions??0]
}
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const value=y=>+y.win-.12*Number(y.timeout)
const round=v=>Math.round(v*1e6)/1e6
export function learn(past,x,arms){
  if(arms[0]!=='base'||new Set(arms).size!==arms.length||arms.length<3)throw Error('Invalid menu')
  const ids=new Set()
  const history=past.map(t=>{
    if(ids.has(t.i)||!t.results.length||!t.results.every(r=>arms.every(a=>r[a])))throw Error('Incomplete map')
    ids.add(t.i)
    const match=sum(x.map((v,j)=>v===t.x[j]),Number)
    return {...t,w:(1+match*match)/26}
  })
  const score={}
  for(const arm of arms){
    const deltas=history.map(t=>t.w*sum(t.results,r=>value(r[arm])-value(r.base))/t.results.length)
    const gains=sum(deltas,n=>n),noise=Math.sqrt(sum(deltas,n=>n*n))
    const maps=deltas.filter(d=>d>0).length
    const wins=sum(history,t=>sum(t.results,r=>Number(r[arm].win)-Number(r.base.win)))
    score[arm]={maps,wins,gains:round(gains),noise:round(noise),
      edge:maps>=2&&wins>0?round(gains-noise):0}
  }
  const player=arms.slice().sort((a,b)=>score[b].edge-score[a].edge)[0]
  const order=[player],ranking=[]
  const stalled=history.length>=3&&history.slice(-3).every(t=>
    !t.results.some(r=>arms.some(a=>r[a].win&&!r[player].win)))
  while(order.length<arms.length){
    const choices=[]
    for(const a of arms)if(!order.includes(a)){
      let mass=0,gain=0,repeated=0
      for(const {results,w} of history)for(const r of results){
        const old=order.map(k=>r[k]),win=old.some(y=>y.win),y=r[a]
        const duplicate=old.some(x=>x.hash===y.hash)
        const improvement=y.win&&old.filter(x=>x.win).every(x=>y.rounds<=x.rounds&&y.losses<=x.losses&&
          (y.rounds<x.rounds||y.losses<x.losses))
        const weight=w*(win?.24:1)
        gain+=weight*((improvement?1:0)-(duplicate?(stalled?.45:.18):0))
        mass+=weight
        if(duplicate)repeated++
      }
      choices.push({a,repeated,priority:round((gain+1)/(mass+4))})
    }
    choices.sort((a,b)=>b.priority-a.priority)
    ranking.push(choices)
    order.push(choices[0].a)
  }
  return {x,history:history.length,player,score,order,stalled,ranking}
}
export function compare(model,rows){
  const {player,order}=model
  const n=f=>rows.filter(f).length
  const won=(r,k)=>order.slice(0,k).some(a=>r[a].win)
  return {seats:rows.length,base:n(r=>r.base.win),player:n(r=>r[player].win),
    gained:n(r=>r[player].win&&!r.base.win),lost:n(r=>!r[player].win&&r.base.win),
    afterOne:n(r=>won(r,2)),afterTwo:n(r=>won(r,3)),any:n(r=>won(r,order.length)),
    variants:sum(rows,r=>new Set(order.map(a=>r[a].hash)).size),
    wins:sum(rows,r=>new Set(order.filter(a=>r[a].win).map(a=>r[a].hash)).size)}
}
