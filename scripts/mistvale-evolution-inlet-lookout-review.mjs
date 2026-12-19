// Independent, read-only inspection of a complete prefix. An unfinished
// page is never part of a report, even if its seat files already exist.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {root as stream,read} from './mistvale-evolution-inlet-lookout-branches.mjs'
import {root as parent} from './mistvale-evolution-inlet-lookout-flow.mjs'
import {root as source,stats,choose} from './mistvale-evolution-inlet-lookout-compare.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-lookout-review.mjs')])
export const root=join(home,'lookout-review',revision)
const eq=assert.deepEqual
const ready=b=>existsSync(join(source,'closed-'+b+'.json'))
function pair(rows){
  const arms=Object.keys(rows[0].calls)
  const data=rows.map(({i,seat,calls})=>({i,seat,
    results:Object.fromEntries(arms.map(k=>[k,{win:!!calls[k].best.length,timeout:false}])),
    routes:Object.fromEntries(arms.map(k=>[k,k]))}))
  return Object.fromEntries(arms.filter(k=>k!=='fixed').map(k=>[k,compare(data,k,'fixed').all]))
}
export function inspect(n){
  const plan=get(source,'plan'),flow=get(parent,'plan'),inputs=get(stream,'plan')
  eq([plan.split,plan.source,flow.source],['search',digest(flow),digest(inputs)])
  const pages=[],seen=new Set()
  let chain=digest(plan),latest
  for(let b=0;b<36&&(n===undefined?ready(b):b<n);b++){
    assert.ok(ready(b))
    const receipt=get(source,'closed-'+b),rows=get(source,'rows-'+b),ticket=get(source,'ticket-'+b)
    const raw=Array.from({length:6},(_,j)=>read(b*6+j)).flat()
    eq(ticket,{b,chain,decision:choose(pages)})
    eq([rows.length,digest(rows),chain,digest(ticket),digest(raw)],[18,receipt.rows,receipt.chain,receipt.ticket,receipt.input])
    eq(rows.map(t=>[t.i,t.seat,t.terrain]),raw.map(t=>[t.i,t.seat,t.terrain]))
    for(const [h,seats] of Map.groupBy(rows,t=>t.terrain)){
      assert.ok(!seen.has(h));seen.add(h)
      eq(seats.map(t=>t.seat),Array.from({length:seats.length},(_,j)=>j))
    }
    for(const [j,t] of rows.entries()){
      const y=raw[j].results
      eq([t.cap,t.won,t.calls.adaptive],[2*y.base.actions,y.base.win,t.calls[ticket.decision.k]])
      for(const r of Object.values(t.calls)){
        assert.ok(r.spent<=t.cap&&r.spent>=1&&r.completed>=r.best.length)
        let head=y.base,cost=0
        for(const k of r.best){
          assert.ok(improves(head,y[k]))
          head=y[k];cost+=head.actions
        }
        assert.ok(cost<=r.spent)
      }
    }
    pages.push(rows)
    eq([receipt.total,receipt.later],[stats(pages.flat()),stats(pages.slice(plan.history).flat())])
    chain=digest(receipt);latest=receipt
  }
  assert.ok(pages.length&&(n===undefined||n===pages.length))
  const all=pages.flat(),later=pages.slice(plan.history).flat()
  return {revision,split:'search',pages:pages.length,chain,total:latest.total,later:latest.later,
    change:pair(all),laterChange:later.length?pair(later):null}
}
if(import.meta.main){
  const mode=process.argv[2]??'--status',verify=mode==='--verify'
  assert.ok(['--write','--verify','--status'].includes(mode))
  const n=process.argv[3]===undefined?undefined:Number(process.argv[3])
  if(verify)assert.ok(n>0)
  const review=inspect(n)
  if(mode!=='--status')save(root,'summary-'+review.pages,review,verify)
  console.log(root,review.pages,review.total.n,JSON.stringify(review.change.reserve),JSON.stringify(review.change.round13))
}
