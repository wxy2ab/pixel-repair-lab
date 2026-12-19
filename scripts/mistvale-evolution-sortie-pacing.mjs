// The searcher can inspect the completed baseline. A live rule cannot.
// Forecast replay effort from its suffix before asking for a continuation.
// Fit on disjoint maps and reveal the chosen outcome only after paying.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {triggers} from './mistvale-evolution-sortie-rules.mjs'
import {costCurve} from './mistvale-evolution-sortie-order.mjs'
import {fairGrid,fairDir,fairEntry} from './mistvale-evolution-sortie-fair.mjs'

export function menu(t){
  const seen=new Set(),options=[]
  for(const name of triggers){
    const i=t.indices[name]
    if(!(i>=0)||seen.has(i))continue
    seen.add(i)
    const {offset,round,mode}=t.attempts[i]
    const left=t.actions-offset
    assert.ok(left>0&&left<=t.actions)
    options.push({i,name,mode,round,left,early:round<=t.baseline.turns*.45,limited:t.flags.limited})
  }
  return options
}
const group=q=>q.name+'/'+(+q.early)+'/'+(+q.limited)
export function history(tables){
  const samples=[]
  for(const t of tables)for(const q of menu(t)){
    const a=t.attempts[q.i]
    samples.push({name:q.name,key:group(q),win:a.outcome.win,scale:a.cost.actions/q.left})
  }
  return samples
}
function rate(q,samples,allowance){
  // Borrow strength between related positions. Count only wins expected to
  // fit in the remaining allowance. A branch with no evidence can still run.
  const ratio=allowance/q.left
  let samplesSeen=8,chances=1*Math.min(1,ratio),expense=8
  const key=group(q)
  for(const s of samples){
    const w=s.key===key?1:s.name===q.name ? .35 : .025
    samplesSeen+=w
    if(s.win&&s.scale<=ratio)chances+=w
    expense+=w*Math.min(3,s.scale)
  }
  const estimate=q.left*expense/samplesSeen
  const over=Math.min(1,allowance/estimate)
  return {estimate,merit:chances/samplesSeen*Math.pow(over,2)/Math.pow(estimate,.4)}
}
export function paced(t,samples,budget){
  const cap=Math.ceil(t.actions*.75*budget),open=menu(t),choices=[]
  let spent=0,win=false
  while(spent<cap&&!win&&open.length&&choices.length<budget){
    const remaining=cap-spent
    const queue=open.map(q=>({q,...rate(q,samples,remaining)}))
    const {q,estimate}=queue.sort((a,b)=>b.merit-a.merit)[0]
    if(remaining<estimate*.5)break
    open.splice(open.indexOf(q),1)
    const a=t.attempts[q.i]
    spent+=a.cost.actions
    choices.push(q.i)
    win=spent<=cap&&a.outcome.win
  }
  return {i:t.i,choices,spent,win,over:spent>cap}
}

export function measure(tables){
  const cases=tables.filter(t=>!t.baseline.win)
  const curves=costCurve(cases,triggers).map(base=>({base,wins:0,spent:0,over:0,calls:0}))
  const predictions=[]
  for(let k=0;k<5;k++){
    const train=cases.filter(t=>t.i%5!==k),test=cases.filter(t=>t.i%5===k)
    const samples=history(train)
    for(const t of test){
      const attempts=[]
      for(const c of curves){
        const item=paced(t,samples,c.base.trials)
        c.wins+=+item.win
        c.spent+=item.spent
        c.over+=+item.over
        c.calls+=item.choices.length
        attempts.push(item)
      }
      predictions.push(attempts)
    }
  }
  return {maps:cases.length,curves,predictions,samples:history(cases)}
}
export async function study(verify=false){
  const {book,tables}=await fairGrid({verify:true})
  const report={source:version([import.meta.url,'mistvale-evolution-sortie-order.mjs']),
    panel:digest(book),...measure(tables.map(t=>({...t,actions:fairEntry(1,t.i).row.trace.length})))}
  const file=join(fairDir(1),'pacing.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(report))
  else save(file,report)
  return report.curves
}
if(import.meta.main)console.log(JSON.stringify(await study(process.argv.includes('--verify'))))
