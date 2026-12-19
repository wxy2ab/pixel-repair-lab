// A job is a winning *trace*, not the winner of a vote between arms.
// Round-robin across the twelve rule/player groups and across batches.
export function schedule(inputs){
  const bins=new Map(),seats=new Set()
  for(const {index,rows} of inputs){
    for(const [j,t] of rows.entries()){
      const unique=new Set()
      for(const [arm,y] of Object.entries(t.results)){
        if(!y.win||unique.has(y.hash))continue
        unique.add(y.hash)
        seats.add(t.i+'/'+t.seat)
        const job={index,j,i:t.i,seat:t.seat,group:t.group,arm,link:t.links[arm],y}
        if(!bins.has(t.group))bins.set(t.group,new Map())
        const group=bins.get(t.group)
        if(!group.has(index))group.set(index,[])
        group.get(index).push(job)
      }
    }
  }
  const queues=[]
  for(const group of bins.values()){
    const q=[]
    const lists=[...group.values()]
    for(const list of lists)list.sort((a,b)=>speed(b.y)-speed(a.y))
    for(let j=0;lists.some(a=>a[j]);j++)for(const list of lists)if(list[j])q.push(list[j])
    queues.push(q)
  }
  const jobs=[]
  for(let j=0;queues.some(a=>a[j]);j++)for(const q of queues)if(q[j])jobs.push(q[j])
  return {jobs,seats:seats.size}
}
// Prefer affordable contacts with demonstrated room to save units.
const speed=y=>Math.min(1,y.losses/8)*Math.min(1,y.rounds/10)*10000/(300+y.actions)
const bucket=(group,p,method)=>[method,group.split('/')[0],Number(!!p.x.urgent),Number(!!p.loss)].join('/')
export function update(model,group,row){
  const {point:p,method,after,before,accepted}=row
  for(const k of [method,bucket(group,p,method)]){
    const v=model[k]??={n:0,hits:0,lost:0,saved:0,faster:0}
    v.n++
    if(accepted){
      v.hits++
      v.saved+=before.losses-after.losses
      v.faster+=before.rounds-after.rounds
    }
    if(!after.win)v.lost++
  }
}
function prior(t){
  if(!t)return .2
  return (t.hits-.65*t.lost+.04*(t.saved+t.faster)+1)/(5+t.n)
}
export function suggest(model,group,best,points,attempts){
  const choices=[]
  const tried=new Set(attempts.filter(t=>t.before.hash===best.hash).map(t=>t.point.round+'/'+t.method))
  const stalled=attempts.length>=2&&attempts.slice(-2).every(t=>!t.accepted)
  for(const p of points)for(const {method,action} of p.choices){
    if(tried.has(p.round+'/'+method))continue
    const same=attempts.filter(t=>t.method===method).length
    const local=attempts.filter(t=>t.point.round===p.round).length
    const {choices:_,...point}=p
    const rate=.7*prior(model[bucket(group,p,method)])+.3*prior(model[method])
    const risk=method==='cover'&&p.loss?.16:0
    const ending=(p.x.lord&&method==='finish'?.18:0)+(p.x.pairs&&method==='rotate'?.07:0)
    const depth=best.rounds-p.round
    const score=rate+risk+ending+Math.min(4,p.loss)*.1-.14*local+
      (stalled?.53:.22)/(same+1)-(stalled?.006:.027)*depth
    choices.push({point,method,action,stalled,score:Math.round(score*1e6)/1e6})
  }
  return choices.sort((a,b)=>b.score-a.score||b.point.round-a.point.round)[0]
}
