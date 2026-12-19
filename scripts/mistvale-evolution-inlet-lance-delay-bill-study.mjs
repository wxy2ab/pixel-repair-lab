// Test whether a same-turn resource budget improves actual decisions.
// Outcome labels come exclusively from completed SEARCH trajectories.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,get,digest,save,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {pages} from './mistvale-evolution-inlet-lance-delay-observation.mjs'
import {panels,summary,root as prior} from './mistvale-evolution-inlet-lance-delay-study.mjs'
import {observe,score,choose,menu,eligible} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {init,advance,exportPolicy} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {paired} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {costs,project} from './mistvale-evolution-inlet-lance-delay-bill.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-lance-delay-bill-study.mjs')].sort())
export const root=join(home,'lance-delay-bill-study',revision)
function menuCosts(){
  const rt=runtime(),p=get(join(grid,'184',get(grid,'batch-184').grid),'plan')
  const g=open(p.maps[0].config)
  try{
    const v=g.view()
    v.config.seed=0
    const book=rt.mask.wrap(w=>({next:()=>costs(rt.M,w)}))(v).next(v)
    eq(book.prices.length,50)
    return book
  }finally{g.dispose();rt.close()}
}
const gain=(a,b)=>+a.win- +b.win-.18*(+a.timeout- +b.timeout)+
  .025*(a.win&&b.win?+better(b,a)- +better(a,b):0)
export function extra(view,book){
  const x=observe(view)
  for(const [k,v] of Object.entries(project(view.now,book)))x['role/bill/'+k]=v
  return x
}
function quality(book){
  const out={}
  for(const {views,trace,group} of pages()){
    const g=out[group]??={}
    for(const {seat,x} of views){
      const did=trace.some(([s,r,a])=>s===seat&&r===5&&a.kind==='hireHero')
      const q=project(x,book)
      for(const [k,t] of Object.entries({open:x.shop_heroOpen,ready:q.ready,
        funds:q.direct+q.upgradeOnly,reserve:q.withReserve,canBoth:q.afterLine})){
        const cell=g[k]??={n:0,hired:0,predicted:0,matched:0}
        cell.n++;cell.hired+=+did;cell.predicted+=+!!t;cell.matched+=+(did&&!!t)
      }
    }
  }
  return out
}
function run(verify){
  const write=(k,t)=>save(root,k,t,verify)
  const book=menuCosts()
  write('plan',{revision,split:'search',book,source:digest(get(prior,'through-9')),
    protocol:'Add only same-turn material budgets. No later action or hire label is an input. Price list from training grid 184.'})
  const data=Array.from(panels(9)),views=data.filter(p=>p.group==='train').flatMap(p=>p.views.map(t=>t.view))
  const base=init(views).heads.joint
  const rows=views.map(v=>extra(v,book)),stats=structuredClone(base.stats)
  for(const k of Object.keys(rows[0]).filter(k=>k.startsWith('role/bill/'))){
    const m=rows.reduce((s,x)=>s+x[k],0)/rows.length
    const std=Math.sqrt(rows.reduce((s,x)=>s+(x[k]-m)**2,0)/rows.length)
    if(std<1e-7)continue
    stats.keys.push(k);stats.mean.push(m);stats.scale.push(1/std)
  }
  const zero=()=>Array(stats.keys.length+1).fill(0),head={stats,w:Object.fromEntries(menu.map(a=>[a,zero()])),
    C:zero().map((_,i)=>zero().map((_,j)=>i===j?1/(i?12*base.C.length:100):0)),count:0}
  const results=[]
  for(const {tag,group,views,labels,seal,windows} of data){
    const t=get(prior,tag)
    eq([seal,windows],[t.seal,t.windows])
    const test=group==='grid'||group==='series',policy=exportPolicy(head)
    const choices=views.map(({view:v})=>eligible(v)?choose(score(policy,extra(v,book)),v.incumbent,policy.margin):v.incumbent)
    if(test)write('commit-'+tag,{tag,choices,policy:digest(policy)})
    const ys=labels()
    if(test){
      const items=get(prior,'rows-'+tag)
      eq(digest(items),t.results)
      for(const [j,row] of items.entries()){
        eq([row.i,row.seat],[views[j].i,views[j].seat])
        results.push({...row,routes:{keep:row.routes.keep,joint:row.routes.joint,bill:choices[j]}})
      }
    }
    for(const [j,{view}] of views.entries()){
      const labels=Object.fromEntries(menu.map(a=>[a,menu.reduce((s,b)=>s+gain(ys[j][a],ys[j][b]),0)/menu.length]))
      advance(head,extra(view,book),labels,3/view.c.n)
    }
  }
  eq(results.length,1080)
  const policy=exportPolicy(head)
  const result={policy:digest(policy),fields:stats.keys.length,quality:quality(book),live:summary(results).live,
    compared:paired(results,'bill','joint')}
  write('policy',policy);write('summary',result)
  console.log(root,JSON.stringify(result))
}
if(import.meta.main){
  const verify=process.argv[2]==='--verify'
  assert.ok(verify||process.argv[2]==='--run')
  const unlock=verify?()=>{}:lock(root)
  try{run(verify)}finally{unlock()}
}
