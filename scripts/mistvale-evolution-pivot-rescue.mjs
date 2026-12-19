// A completed failure is legitimate input for an offline retry only.
// Never supply these features or this optimizer to the single-game player.
const names=['pressure','flank','reinforce','drive']
export function menu(row){
  if(row.players===2)return ['pressure']
  return row.state?names.slice():names.slice(0,2)
}
export function bands(row){
  const {state:s,source:f,players}=row
  if(f.win)throw Error('Expected a completed loss')
  if(!s)return ['no-contact','no-contact/'+players]
  const kind=f.timeout?'limit':f.rounds-s.round<6?'collapse':'late'
  return ['contact',kind,kind+'/'+Number(s.change.byUs)]
}
function subsetKey(attempted){
  return names.filter(k=>attempted.includes(k)).join(',')
}
function eachSubset(list,visit,prior=[]){
  if(!list.length)return visit(prior)
  eachSubset(list.slice(1),visit,prior)
  eachSubset(list.slice(1),visit,[...prior,list[0]])
}
// Count a rescue after A and B only when both actually failed. Training
// never imputes missing branches or counts a duplicate dual-player route.
export function learn(model,rows){
  const net=structuredClone(model)
  for(const t of rows){
    if(t.outcomes.stay.win)continue
    const row={state:t.state,source:t.outcomes.stay,players:t.players}
    const choices=menu(row),levels=bands(row)
    const failed=choices.filter(k=>!t.outcomes[k].win)
    eachSubset(failed,tried=>{
      for(const arm of choices){
        if(tried.includes(arm))continue
        const o=t.outcomes[arm]
        if(typeof o.win!=='boolean'||!Number.isInteger(o.actions)||o.actions<=0)throw Error('Invalid outcome')
        for(const level of levels){
          const key=[level,subsetKey(tried),arm].join('|')
          const z=net[key]??={n:0,wins:0,actions:0}
          z.n++
          z.wins+=Number(o.win)
          z.actions+=o.actions
        }
      }
    })
  }
  return net
}
// Shrink sparse strata toward their disjoint siblings. An observation
// used at a finer level must never count again in a coarser one.
export function estimate(net,row,tried,arm){
  const levels=bands(row)
  const base=arm==='pressure'?1.2:1
  let n=5,w=base,cost=7500,child={n:0,wins:0,actions:0}
  for(const [j,level] of levels.reverse().entries()){
    const z=net[[level,subsetKey(tried),arm].join('|')]??{n:0,wins:0,actions:0}
    if(z.n<child.n||z.wins<child.wins||z.actions<child.actions)throw Error('Invalid hierarchy')
    const diff=z.n-child.n,f=j===0?1:Math.min(1,(j===1?8:4)/Math.max(1,diff))
    n+=diff*f
    w+=(z.wins-child.wins)*f
    cost+=(z.actions-child.actions)*f
    child=z
  }
  return {p:w/n,cost:cost/n,n:n-5}
}
// Enumerate at most 4! distinct plans. Future observations are only the
// failure bits along that branch. Optimize success, then expected work.
export function search(net,row,limit){
  if(!Number.isInteger(limit)||limit<1||limit>4)throw Error('Invalid budget')
  const options=menu(row)
  function solve(tried){
    let best
    for(const k of options){
      if(tried.includes(k))continue
      const q=estimate(net,row,tried,k)
      const deeper=tried.length+1<limit?solve([...tried,k]):undefined
      const p=q.p+(1-q.p)*(deeper?.p??0)
      const cost=q.cost+(1-q.p)*(deeper?.cost??0)
      const score=p-.01*cost/1500
      if(!best||score>best.score)best={order:[k,...(deeper?.order??[])],score,p,cost}
    }
    return best
  }
  return solve([])
}
export function forecast(net,row){
  if(row.source.win)return null
  const choices=menu(row)
  return [1,2,3,4].slice(0,choices.length).map(n=>search(net,row,n))
}
export function runOrder(results,order){
  if(order.includes('stay')||new Set(order).size!==order.length)throw Error('Duplicate route')
  let actions=0
  const used=[]
  for(const k of ['stay',...order]){
    const score=results[k]
    if(!score)throw Error('Missing trial')
    actions+=score.actions
    used.push(k)
    if(score.win)break
  }
  const last=results[used.at(-1)]
  return {used,actions,win:last.win,timeout:last.timeout,hash:used.map(k=>results[k].hash).join('/')}
}
export function compare(t,plans,n){
  const fixed=menu(t),count=Math.min(n,fixed.length)
  const learned=plans?.[count-1]?.order??[]
  if(!t.outcomes.stay.win&&(learned.length!==count||learned.some(k=>!fixed.includes(k))))throw Error('Invalid forecast')
  const nearby=['reinforce','pressure','drive','flank'].filter(k=>fixed.includes(k))
  const result=order=>runOrder(t.outcomes,order.slice(0,count))
  return {i:t.i,players:t.players,seat:t.seat,results:{
    pressure:result(fixed),local:result(nearby),adaptive:result(learned)}}
}
