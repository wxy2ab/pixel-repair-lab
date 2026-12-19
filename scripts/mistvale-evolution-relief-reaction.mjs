// Online calibration of the four-turn probability of sustained pressure.
// 'pressure' and 'flank' denote the higher and lower ranked opponent.
// Neither future shots nor a seat or map identifier enter the forecast.
const kinds=['pressure','flank']
function estimate(state,key,p){
  const a=state[key]??{n:0,hits:0}
  if(!Number.isFinite(p)||p<0||p>1+1e-9)throw Error('Invalid public pressure estimate')
  return (a.hits+4*p)/(a.n+4)
}
export function forecast(state,bids){
  if(!bids||bids.length<2)return null
  const table={}
  for(const m of kinds){
    let total=0
    table[m]={}
    for(const side of kinds){
      const {press}=side==='pressure'?bids[0]:bids.at(-1)
      const pooled=estimate(state,side,press)
      const conditional=estimate(state,side+'/'+(side===m),press)
      table[m][side]={raw:press,pooled,conditional}
      total+=conditional
    }
    table[m].total=total
  }
  const gap=table.pressure.total-table.flank.total
  return {table,least:Math.abs(gap)<1e-6?'budget':gap<0?'pressure':'flank'}
}
export function update(state,outcomes){
  const next=structuredClone(state)
  for(const {m,side,hit} of outcomes){
    if(!kinds.includes(m)||!kinds.includes(side)||typeof hit!=='boolean')throw Error('Invalid response')
    for(const key of [side,side+'/'+(side===m)]){
      const a=next[key]??={n:0,hits:0}
      a.n++
      a.hits+=Number(hit)
    }
  }
  return next
}
export function replay(rows){
  const score={raw:0,pooled:0,conditional:0},log=[]
  let model={},n=0,wins=0,quietToPress=0
  for(const block of Map.groupBy(rows,t=>t.terrain).values()){
    const pending=[]
    for(const t of block){
      const prediction=forecast(model,t.bids)
      const action=prediction?.least??'budget'
      wins+=Number(t[action].win)
      log.push({id:t.id,action,prediction})
      if(!prediction)continue
      quietToPress+=Number(t.observed.budget.flank==='quiet'&&t.observed.flank.flank==='press')
      for(const m of kinds)for(const side of kinds){
        const hit=t.observed[m][side]==='press'
        for(const k of Object.keys(score))score[k]+=(prediction.table[m][side][k]-Number(hit))**2
        n++
        pending.push({m,side,hit})
      }
    }
    model=update(model,pending)
  }
  if(!n)throw Error('No matched responses')
  for(const k of Object.keys(score))score[k]/=n
  return {log,model,summary:{n,score,wins,quietToPress}}
}
