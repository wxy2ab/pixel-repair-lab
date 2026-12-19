// Generate the same end-of-range reports as a bounded run, without
// restarting the writer or looking at a partially played board.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series,inspect} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as forecast} from './mistvale-evolution-inlet-shoal-forecast.mjs'
import {report} from './mistvale-evolution-inlet-shoal-study.mjs'
import {totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
const eq=assert.deepEqual
export function review(last,verify){
  assert.ok(Number.isSafeInteger(last)&&last>=1&&last<=30)
  const a={retrospective:[],forward:[]},b={retrospective:[],forward:[]}
  let chain=digest(get(series,'plan')),learning=chain,trail=digest(get(forecast,'stamp'))
  for(let i=1;i<=last;i++){
    const d=join(series,'block-'+i),t=get(series,'ticket-'+i),s=get(series,'closed-'+i)
    const u=get(forecast,'closed-'+i),x=get(d,'rows'),y=get(forecast,'rows-'+i)
    eq([t.b,t.chain,s.prior,s.ticket,s.tag,s.rows,u.source,u.chain,u.rows],
      [i,chain,learning,digest(t),t.tag,digest(x),digest(s),trail,digest(y)])
    eq(x.map(t=>[t.i,t.seat,t.terrain,t.results]),y.map(t=>[t.i,t.seat,t.terrain,t.results]))
    a[t.tag].push(...x);b[u.tag].push(...y)
    eq([totals(a[t.tag]),totals(b[u.tag])],[s.totals,u.all])
    learning=digest(s);chain=digest(t);trail=digest(u)
  }
  const policy={chain,learning},neural={chain:trail}
  for(const k of Object.keys(a)){
    if(a[k].length)policy[k]=inspect(a[k])
    if(b[k].length)neural[k]=report(b[k])
  }
  save(series,'report-'+last,policy,verify)
  save(forecast,'report-'+last,neural,verify)
  return {policy,neural}
}
if(import.meta.main){
  const {policy,neural}=review(Number(process.argv[2]),process.argv.includes('--verify'))
  for(const k of ['retrospective','forward']){
    const p=policy[k],n=neural[k]
    if(p)console.log(JSON.stringify({k,n:p.score.n,vsBase:p.vsBase.all,full:p.vsFull.all,ceiling:p.ceiling}))
    if(n)console.log(JSON.stringify({k,n:n.all.n,paired:n.paired}))
  }
}
