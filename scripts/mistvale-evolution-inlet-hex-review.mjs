// Paired resampling over independent maps, stratified by player count.
// All seats, ineffective interventions and timeouts remain in the denominator.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as choices} from './mistvale-evolution-inlet-hex-choice.mjs'
import {play} from './mistvale-evolution-inlet-hex-net.mjs'
import {root as stream} from './mistvale-evolution-inlet-hex-forward.mjs'
import {report} from './mistvale-evolution-inlet-hex-band.mjs'
const eq=assert.deepEqual
export function compare(rows,a,b){
  const games=Map.groupBy(rows,t=>t.i),groups=[[],[],[]]
  const pair=()=>({n:0,maps:0,a:0,b:0,gain:0,loss:0,aTimeout:0,bTimeout:0})
  const all=pair(),players=groups.map(pair)
  for(const seats of games.values()){
    const n=seats.length
    eq(seats.map(t=>t.seat).sort(),Array.from({length:n},(_,k)=>k))
    let net=0
    for(const u of [all,players[n-2]])u.maps++
    for(const t of seats){
      const x=t.results[t.routes[a]],y=t.results[t.routes[b]]
      net+=(+x.win)-(+y.win)
      for(const u of [all,players[n-2]]){
        u.n++;u.a+=+x.win;u.b+=+y.win;u.gain+=+(x.win&&!y.win);u.loss+=+(!x.win&&y.win)
        u.aTimeout+=+x.timeout;u.bTimeout+=+y.timeout
      }
    }
    groups[n-2].push(net)
  }
  let state=92451
  const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const series=Array.from({length:4},()=>[])
  for(let j=0;j<10000;j++){
    let total=0
    for(const [i,g] of groups.entries()){
      let delta=0
      for(let k=0;k<g.length;k++)delta+=g[Math.floor(next()*g.length)]
      series[i].push(delta);total+=delta
    }
    series[3].push(total)
  }
  for(const [i,t] of [...players,all].entries()){
    if(!t.n)continue
    const v=series[i].sort((a,b)=>a-b),pp=x=>+(x*100/t.n).toFixed(3)
    t.delta=pp(t.gain-t.loss);t.interval=[pp(v[249]),pp(v[9749])]
  }
  return {all,players}
}
function score(rows){
  return {vsBase:compare(rows,'hex','base'),vsTable:compare(rows,'hex','table'),table:compare(rows,'table','base')}
}
export function run(verify=false){
  const s=get(choices,'summary'),test=get(choices,'test'),ticket=get(choices,'ticket')
  eq([digest(test),digest(ticket)],[s.test,s.ticket])
  const route=(t,q)=>{
    const v=t.predictions[q.name]
    return play(q,v.start,()=>v.draft,t.purse)
  }
  const reassign=options=>test.map(t=>({...t,routes:{base:'base',table:route(t,options.table),hex:route(t,options.hex)}}))
  const frozen=score(reassign({table:ticket.selected.table.live,hex:ticket.selected.hex.live}))
  eq([frozen.vsBase.all.a,frozen.vsTable.all.b],[s.stats.live.hex.wins,s.stats.live.table.wins])
  const equal=[]
  for(const e of [3,6,12])for(const margin of [.02,.08]){
    const q=k=>({name:k+e,margin,mode:'commit'})
    equal.push({e,margin,stats:score(reassign({table:q('table'),hex:q('hex')}))})
  }
  const fresh=[],ids=new Set(test.map(t=>t.i))
  let chain=digest(get(stream,'plan'))
  for(let b=1;b<=7;b++){
    const d=join(stream,'block-'+b),t=get(d,'plan'),page=get(stream,'closed-'+b),rows=get(d,'rows')
    eq([t.b,t.chain,t.parameters,t.tag,page.key,page.rows,page.summary],
      [b,chain,digest(get(d,'weights')),'retrospective',digest(t),digest(rows),report(rows)])
    for(const i of new Set(rows.map(t=>t.i))){assert.ok(!ids.has(i));ids.add(i)}
    chain=digest(page);fresh.push(...rows)
  }
  const earlier=score(fresh)
  eq([earlier.vsBase.all.maps,earlier.vsBase.all.n],[84,252])
  const plan={split:'search',usage:'retrospective',source:digest(s),stream:chain,draws:10000,seed:92451}
  const out={plan,frozen,equal,earlier,totals:report(fresh)}
  const d=join(home,'hex-review',digest(out))
  save(d,'summary',out,verify)
  console.log(d,JSON.stringify({first:frozen.vsBase.all,delta:frozen.vsTable.all,
    later:earlier.vsBase.all,other:earlier.vsTable.all,
    matched:equal.map(t=>[t.e,t.margin,t.stats.vsTable.all.a,t.stats.vsTable.all.b,t.stats.vsTable.all.interval])}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
