// Read-only progress and model lineage. Live decisions and the offline
// best-of-search are deliberately reported in separate columns.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {root} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {status} from './mistvale-evolution-inlet-selfplay-watch.mjs'
import {diagnosis,summarize} from './mistvale-evolution-inlet-selfplay-learn.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export function review(){
  const progress=status(root),results={},recent=[],eq=assert.deepEqual
  let prior=null,latest=null,cost=0,learned=0
  for(let j=0;j<progress.closed;j++){
    const dir=join(root,'map-'+j),receipt=get(root,'closed-'+j)
    const ticket=get(dir,'ticket'),rows=get(dir,'rows'),labels=get(dir,'labels')
    const current=summarize(rows),next=diagnosis(current,prior)
    eq([receipt.current,receipt.diag],[current,next])
    eq(labels.length,current.branches)
    if(latest&&ticket.imported===latest.imported)eq(digest(ticket.model),latest.model)
    const count=ticket.m.players
    results[count]=diagnosis(current,results[count])
    cost+=receipt.baseCost+current.orders
    learned+=labels.length
    latest=receipt;prior=next
    recent.push({j,i:ticket.m.i,players:count,actions:current.branches,
      liveChange:current.gain-current.loss,recovered:current.saved,refined:current.refined,
      samples:receipt.samples,next:next.next})
    if(recent.length>6)recent.shift()
  }
  const dir=join(root,'map-'+progress.closed)
  return {...progress,scope:'SEARCH only, one-step changes against V13.12',
    incoming:existsSync(join(dir,'ticket.json'))?get(dir,'ticket').m.i:null,
    steps:learned,model:latest?.model,window:latest?.samples,orders:cost,
    byPlayers:Object.fromEntries(Object.entries(results).map(([n,q])=>[n,q.total])),
    totals:prior?.total,diagnosis:prior?.next,recent}
}
if(import.meta.main)console.log(JSON.stringify(review(),null,2))
