// Post-hoc SEARCH analysis. This never updates the pre-registered model or
// consumes a pending page. The fallback experiment is retrospective only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root} from './mistvale-evolution-inlet-quota-study.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-quota-review.mjs')].sort())
const group=(c,b)=>[Math.min(c.slots,2),+b.win].join('/')
const metric=()=>({hits:0,paid:0,rescue:0,polish:0})
function profile(){
  return {n:0,attainable:0,over:0,none:0,multiple:0,fixed:metric(),guided:metric(),adaptive:metric()}
}
function add(s,b,valid,within,choices){
  s.n++
  if(within.length){
    s.attainable++
    if(within.length>1)s.multiple++
  }else s[valid.length?'over':'none']++
  for(const [k,value] of Object.entries(choices)){
    assert.ok(value.paid<=2*b.actions)
    s[k].paid+=value.paid
    if(!value.hit)continue
    assert.ok(within.includes(value.hit))
    s[k].hits++
    s[k][b.win?'polish':'rescue']++
  }
}
// Separate the search for a first win from improving a win. If previously
// completed pages do not show a net benefit, keep the simple order.
export function gate(history,c,b){
  const old=history[group(c,b)]
  if(!old)return 'fixed'
  const delta=old.guided.hits-old.fixed.hits
  return delta>0||(!delta&&old.guided.paid<old.fixed.paid)?'guided':'fixed'
}
export function analyze(pages){
  const history={},decisions=[]
  const measurements={}
  for(const [j,{rows,tag}] of pages.entries()){
    const prior=pages[j-2]?.rows??[]
    for(const t of prior){
      if(!t.c.slots)continue
      const b=t.results[t.routes.prior],k=group(t.c,b)
      const h=history[k]??={fixed:metric(),guided:metric()}
      for(const name of ['fixed','guided']){
        h[name].hits+=+!!t.search[name].hit
        h[name].paid+=t.search[name].paid
      }
    }
    const g=measurements[tag]??={all:profile(),byTask:{}}
    for(const {c,results,routes,search,i,seat} of rows){
      if(!c.slots)continue
      const b=results[routes.prior],k=group(c,b),choice=gate(history,c,b)
      decisions.push({page:j+1,i,seat,choice})
      const valid=Object.keys(results).filter(a=>improves(b,results[a]))
      const within=valid.filter(a=>results[a].actions<=2*b.actions)
      const choices={fixed:search.fixed,guided:search.guided,adaptive:search[choice]}
      add(g.all,b,valid,within,choices)
      add(g.byTask[k]??=profile(),b,valid,within,choices)
    }
  }
  return {measurements,decisions}
}
function interval(rows,k){
  const differences=[]
  for(const maps of Map.groupBy(rows,t=>t.c.n).values()){
    const values=Array.from(Map.groupBy(maps,t=>t.i).values(),rs=>
      rs.reduce((n,t)=>n+(+t.results[t.routes[k]].win)-(+t.results[t.routes.prior].win),0))
    differences.push(values)
  }
  let state=2525475
  const sample=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const rates=Array.from({length:10000},()=>{
    let wins=0
    for(const values of differences)for(let j=0;j<values.length;j++)wins+=values[Math.floor(sample()*values.length)]
    return wins*100/rows.length
  }).sort((x,y)=>x-y)
  return [rates[249],rates[9749]]
}
export function run(n,verify){
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=30)
  const plan=get(root,'plan'),pages=[],seals=[]
  assert.equal(plan.split,'search')
  let parent=digest(plan)
  for(let j=1;j<=n;j++){
    const r=get(root,'closed-'+j),rows=get(root,'rows-'+j)
    assert.deepEqual([r.b,r.parent,r.rows,r.ticket],[j,parent,digest(rows),digest(get(root,'ticket-'+j))])
    pages.push({rows,tag:r.tag});parent=digest(r);seals.push(parent)
  }
  const {decisions,measurements}=analyze(pages)
  for(const [tag,batch] of Map.groupBy(pages,t=>t.tag)){
    const rows=batch.flatMap(t=>t.rows)
    measurements[tag].paired95={live:interval(rows,'live'),fixed:interval(rows,'fixed')}
  }
  const report={n,revision,source:digest(plan),seals,measurements,decisions:digest(decisions)}
  const dir=join(home,'quota-review',digest(report))
  save(dir,'decisions',decisions,verify);save(dir,'report',report,verify)
  console.log(JSON.stringify({dir,measured:Object.values(measurements).map(t=>[t.all,t.paired95])}))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(+process.argv[3],process.argv[2]==='--verify')
}
