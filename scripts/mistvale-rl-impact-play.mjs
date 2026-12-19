// Portable scoring on the first public Watchtower opportunity. Alternatives
// with the same target and weapon share a single candidate and tie order.
import {estimate} from './mistvale-rl-impact-value.mjs'

export function play(net,event,players){
  const {options,picks,index,round}=event
  if(![2,3,4].includes(players)||!Number.isInteger(index)||!options[index]||
    !Number.isInteger(round)||round<1)throw Error('Invalid public strike')
  const score=(w,t)=>estimate(w,t,round,players,!!t.commander)
  const base=options[index],terminal=score(net.terminal,base),exchange=score(net.exchange,base)
  const deltas=[],seen=new Set([index])
  for(const k of ['trade','protect']){
    const id=picks[k]
    if(id===-1)continue
    if(!Number.isInteger(id)||!options[id]||id===index)throw Error('Invalid style pick')
    if(seen.has(id))continue
    seen.add(id)
    const t=options[id]
    deltas.push({k,terminal:score(net.terminal,t)-terminal,exchange:score(net.exchange,t)-exchange})
  }
  function best(head,min,both=false){
    let choice='shoal'
    for(const t of deltas){
      if(both&&t.exchange<=.15)continue
      if(t[head]>min){choice=t.k;min=t[head]}
    }
    return choice
  }
  const routes={terminal:best('terminal',0),margin:best('terminal',.01),
    exchange:best('exchange',.15),joint:best('terminal',0,true)}
  return {routes,deltas}
}

async function main(){
  let text=''
  process.stdin.setEncoding('utf8')
  for await(const chunk of process.stdin)text+=chunk
  const {models,views}=JSON.parse(text)
  const scores=views.map(({event,n})=>Object.fromEntries(
    Object.entries(models).map(([name,net])=>[name,play(net,event,n)])))
  process.stdout.write(JSON.stringify(scores))
}
if(import.meta.main&&typeof process!=='undefined')main()
