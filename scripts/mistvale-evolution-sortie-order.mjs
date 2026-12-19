// Optimize a training searcher's order of operations separately from the
// live policy. An ordering may use the completed natural path, not results
// from proposals it hasn't tried. Never spend twice for an identical fork.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {triggers} from './mistvale-evolution-sortie-rules.mjs'
import {fairEntry,fairDir,fairGrid} from './mistvale-evolution-sortie-fair.mjs'

function* permutations(names){
  if(!names.length){yield [];return}
  for(const name of names){
    for(const tail of permutations(names.filter(t=>t!==name)))yield [name,...tail]
  }
}
export function nextFork(indices,order,visited){
  for(const key of order){
    const i=indices[key]
    if(i>=0&&!visited.has(i))return i
  }
  return -1
}
export function costCurve(samples,order){
  const curve=[1,2,3,4].map(trials=>({trials,wins:0,actions:0,spent:0,over:0,calls:0}))
  for(const {indices,attempts,actions} of samples){
    const queue=[],visited=new Set()
    // This sequence depends only on the natural trajectory.
    while(queue.length<curve.length){
      const i=nextFork(indices,order,visited)
      if(i<0)break
      visited.add(i)
      queue.push(i)
    }
    for(const item of curve){
      const cap=Math.ceil(actions*item.trials*.75)
      let spent=0
      for(let k=0;k<queue.length&&k<item.trials&&spent<cap;k++){
        const a=attempts[queue[k]]
        spent+=a.cost.actions
        item.calls++
        if(spent>cap){item.over++;break}
        item.actions+=a.cost.actions
        if(a.outcome.win){item.wins++;break}
      }
      item.spent+=spent
    }
  }
  return curve
}
// Prefer orders that find wins with a small allowance. Larger allowances
// must also retain wins. Penalize work even if a trial crosses its limit.
export function fitOrder(samples){
  let best
  const actions=samples.reduce((n,t)=>n+t.actions,0)
  assert.ok(actions>0)
  let count=0
  for(const order of permutations(triggers)){
    const curve=costCurve(samples,order)
    const score=curve.reduce((s,t)=>s+t.wins-.1*t.spent/actions,0)
    if(!best||score>best.score)best={order,curve,score}
    count++
  }
  return {...best,count}
}
export function evaluateOrder(samples){
  const folds=[]
  const total=[]
  for(let k=0;k<5;k++){
    const train=samples.filter(t=>t.i%5!==k),test=samples.filter(t=>t.i%5===k)
    const {order}=fitOrder(train)
    const curve=costCurve(test,order)
    folds.push({order,maps:test.length,curve})
    for(const [i,item] of curve.entries()){
      if(!total[i])total[i]={...item}
      else for(const key of ['wins','actions','spent','calls','over'])total[i][key]+=item[key]
    }
  }
  return {maps:samples.length,default:costCurve(samples,triggers),outOfFold:total,folds,
    fitted:fitOrder(samples)}
}
export async function orderStudy(verify=false){
  const {book,tables}=await fairGrid({verify:true})
  const samples=tables.filter(t=>!t.baseline.win).map(({i,indices,attempts})=>
    ({i,indices,attempts,actions:fairEntry(1,i).row.trace.length}))
  const report={source:version([import.meta.url]),panel:digest(book),...evaluateOrder(samples)}
  const file=join(fairDir(1),'order.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(report))
  else save(file,report)
  return report
}
if(import.meta.main){
  const {folds,...summary}=await orderStudy(process.argv.includes('--verify'))
  console.log(summary)
}
