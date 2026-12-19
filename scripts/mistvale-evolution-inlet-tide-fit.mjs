import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {data,root as ahead} from './mistvale-evolution-inlet-tide-ahead.mjs'
import {policyFeatures} from './mistvale-evolution-inlet-tide-sense.mjs'
import {loadModel} from './mistvale-evolution-inlet-tide-weights.mjs'
import {loadPage,order,root as choice} from './mistvale-evolution-inlet-hex-choice.mjs'
import {play} from './mistvale-evolution-inlet-hex-net.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {train,select,score,evaluate} from './mistvale-evolution-inlet-tide-learn.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-fit.mjs')])
export const root=join(home,'tide-fit',revision)
// Causal inputs for the two player decisions. Full reference history
// is explicitly discarded from both and retained for offline search.
export function encode(t,model,observations,base={}){
  const signals=observations.map(r=>({r:r.r,v:policyFeatures(model,r.target)}))
  const input=(k,r)=>{
    if(!t[k])return null
    const u=observations.find(z=>z.r===r)
    eq([u.i,u.seat,u.offset,u.terrain],[t.i,t.seat,t[k].offset,t.terrain])
    return {x:t[k].x,signals:signals.find(q=>q.r===r).v}
  }
  const peaks=signals[0].v.map((_,j)=>Math.max(...signals.map(t=>t.v[j])))
  const avg=signals[0].v.map((_,j)=>signals.reduce((s,t)=>s+t.v[j],0)/signals.length)
  const early=k=>signals.find(q=>q.v[k]>=.5)?.r??19
  const {i,seat,terrain,results,purse}=t
  return {i,seat,terrain,results,n:t.players,purse,...base,start:input('start',1),draft:input('draft',5),
    past:[...peaks,...avg,early(0)/18,early(1)/18,early(2)/18,early(4)/18]}
}
export function source(from,to,part){
  const selected=get(choice,'ticket').selected
  const prior=part==='train'?null:get(choice,part)
  const rows=[]
  for(let j=from;j<=to;j++){
    const model=loadModel(part==='train'?'fold-'+j%4:'teams')
    const lookup=Map.groupBy(data(j),r=>r.i+'/'+r.seat)
    for(const t of loadPage(j)){
      const extra={}
      if(prior){
        const p=prior[rows.length]
        eq([t.i,t.seat,t.results,t.purse],[p.i,p.seat,p.results,p.purse])
        extra.schedules={}
        for(const k of ['table','hex']){
          const {live,offline}=selected[k],v=p.predictions[live.name]
          extra[k]=play(live,v.start,()=>v.draft,p.purse)
          extra.schedules[k]=order(offline,p.predictions[offline.name])
        }
      }
      rows.push(encode(t,model,lookup.get(t.i+'/'+t.seat),extra))
    }
  }
  return rows
}
export function study(rows){
  const out={all:evaluate(rows),players:[2,3,4].map(n=>evaluate(rows.filter(t=>t.n===n))),
    vsBase:compare(rows,'intent','base'),vsPlain:compare(rows,'intent','plain')}
  return out
}
export function run(verify=false){
  const plan={revision,split:'search',intent:digest(loadModel()),choice:digest(get(choice,'summary')),
    source:digest(get(ahead,'summary')),usage:'retrospective',player:'intent vs plain and base',search:'adaptive 2 vs planned 2 and frozen table'}
  console.log(root)
  save(root,'plan',plan,verify)
  const a=source(184,200,'train'),cal=source(201,204,'cal')
  eq([a.length,cal.length],[1224,288])
  save(root,'train',a,verify)
  save(root,'cal',cal,verify)
  const m=train(a)
  m.choice=select(m,cal)
  save(root,'model',m,verify)
  const ticket={plan:digest(plan),model:digest(m),train:digest(a),cal:digest(cal),
    scores:evaluate(cal.map(t=>score(m,t)))}
  save(root,'ticket',ticket,verify)
  const test=source(205,210,'test'),seen=new Set([...a,...cal].map(t=>t.terrain))
  eq([test.length,test.some(t=>seen.has(t.terrain))],[432,false])
  const rows=test.map(t=>score(m,t)),stats=study(rows),old=get(choice,'summary').stats
  for(const k of ['hex','table'])eq([stats.all.live[k].wins,stats.all.search[k].hit],[old.live[k].wins,old.offline[k].capped])
  eq(stats.all.search.fixed.hit,old.offline.fixed.capped)
  save(root,'test',rows,verify)
  save(root,'summary',{ticket:digest(ticket),rows:digest(rows),stats},verify)
  console.log(JSON.stringify({q:[m.choice.plain.margin,m.choice.intent.margin],live:stats.all.live,search:stats.all.search,base:stats.vsBase.all}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
