// Two separate objectives share the same public features. Sufficient
// statistics are small and can be exported without any board identities.
const clamp=x=>Math.max(-1,Math.min(1,x))
export const playerArms=['stay','reinforce','drive']
export const routes=[...playerArms,'pressure','flank']
export function vector(t){
  const x=[1,t.players-3.5,+t.fog,+t.limited,+t.change.byUs,+t.seen,
    (t.left-15)/18,(t.left-t.eta*2-4)/12,(t.eta-3)/4,(t.press-.4)*2,
    (t.healthy-12)/10,(t.home-4)/5,(t.ranged-7)/6,(t.allies-t.healthy)/4,
    (t.income-20)/15,(t.gold-30)/35,Math.log(t.balance),t.threat/3,(t.near-2)/5,
    (t.home-t.near)/5,t.hp-1,t.wind/2].map(clamp)
  if(!x.every(Number.isFinite))throw Error('Invalid public position')
  return x
}
const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0)
function predict(head,x){
  return head?dot(head.w,x):0
}
// Recursive least squares. Intercept shrinks toward the current default.
// No other head, prior action or map of the same batch enters a prediction.
export function observe(net,k,x,y){
  if(!Number.isFinite(y))throw Error('Invalid training target')
  const h=net[k]??={n:0,w:x.map(()=>0),P:x.map((_,i)=>x.map((_,j)=>i===j?(i?1/30:1/6):0))}
  const z=h.P.map(p=>dot(p,x)),d=1+dot(z,x),error=y-dot(h.w,x)
  if(!(d>0)||!Number.isFinite(error))throw Error('Invalid regression update')
  h.n++
  for(let j=0;j<x.length;j++){
    h.w[j]+=error*z[j]/d
    for(let i=0;i<x.length;i++)h.P[j][i]-=z[j]*z[i]/d
  }
}
export function fit(net,state,scores){
  if(!state)return
  const x=vector(state)
  for(const k of routes){
    const q=scores[k]
    if(typeof q?.win!=='boolean'||!Number.isSafeInteger(q.actions)||q.actions<1)
      throw Error('Need all counterfactual outcomes')
  }
  for(const k of playerArms){
    if(k!=='stay')observe(net,'play/'+k,x,Number(scores[k].win)-Number(scores.stay.win))
    if(scores[k].win)continue
    for(const r of routes)if(r!==k){
      const key=k+'/'+r
      observe(net,'win/'+key,x,Number(scores[r].win)-.2)
      observe(net,'cost/'+key,x,Math.log(scores[r].actions/1500))
    }
  }
}
export function player(net){
  return Object.fromEntries(Object.entries(net).filter(([k])=>k.startsWith('play/')).map(([k,h])=>[k,{w:[...h.w]}]))
}
export function pick(net,state){
  if(!state)return {primary:'stay',retry:'pressure',afterStay:'pressure'}
  const x=vector(state),gain={stay:0}
  let primary='stay'
  for(const k of playerArms.slice(1)){
    gain[k]=predict(net['play/'+k],x)
    if(gain[k]>Math.max(.04,gain[primary]))primary=k
  }
  function retry(first){
    let next='pressure',best=-Infinity
    for(const k of ['pressure','flank',...playerArms]){
      if(k===first)continue
      const key=first+'/'+k
      const prob=Math.max(.01,Math.min(.99,.2+predict(net['win/'+key],x)))
      const cost=Math.exp(clamp(predict(net['cost/'+key],x)))
      const value=prob/Math.sqrt(cost)
      if(value>best){best=value;next=k}
    }
    return next
  }
  return {primary,gain,retry:retry(primary),afterStay:retry('stay')}
}
export function attempts(scores,first,second){
  if(first===second||!scores[first]||!scores[second])throw Error('Invalid search plan')
  const use=scores[first].win?[first]:[first,second]
  const end=scores[use.at(-1)]
  return {win:end.win,timeout:end.timeout,hash:use.map(k=>scores[k].hash).join('/'),
    actions:use.reduce((s,k)=>s+scores[k].actions,0),used:use}
}
