// Controlled replay of the same maps. The diagnostic score uses all
// labels. A learner can only see a paid label, or an explicitly costed
// audit of an unobserved action after that map's predictions are locked.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {root as study,meter} from './mistvale-evolution-inlet-lance-starling-study.mjs'
import {empty,rank,player,learn} from './mistvale-evolution-inlet-lance-starling-learn.mjs'
import {entries,arms,routes} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {simulate} from './mistvale-evolution-inlet-lance-starling-pay.mjs'
import {contrast} from './mistvale-evolution-inlet-lance-sentry-stats.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-correct.mjs')].sort())
export const root=join(home,'lance-starling-correct',revision)
export const methods=['original','reserve','audit','complete']
export function reorder(ranking,a){
  if(!ranking.some(t=>t.arm===a))return ranking
  // A reserved trial has priority over ordinary proposals; timeouts
  // remain subject to the same map cap. Incumbent predictions cost zero.
  return ranking.map(t=>t.arm===a?{...t,value:1e9}:t).sort((l,r)=>+(r.arm===a)- +(l.arm===a))
}
export function correction(method,view,prices,decisions,read){
  const extra=[],rows=prices.map((t,k)=>{
    const results={...t.results}
    const targets=method==='audit'?new Set(Object.values(decisions[k])):method==='complete'?arms:[]
    for(const a of targets){
      if(t.incumbent===a||results[a])continue
      const y=read(k,a)
      extra.push({seat:k,arm:a,cost:y.actions})
      results[a]=y
    }
    return {...t,results}
  })
  return {rows,extra}
}
const cell=()=>({n:0,gain:0,lost:0})
const totals=()=>({maps:0,seats:0,wins:0,timeout:0,base:0,spent:0,extra:0,trials:0,rescue:0,polish:0,
  paid:cell(),missing:cell(),byArm:entries(arms,cell)})
function accumulate(r,prices,extra,decisions,ys){
  r.maps++;r.spent+=prices.spent;r.trials+=extra.length
  for(const q of extra)r.extra+=q.cost
  let delta=0
  for(const [k,t] of prices.rows.entries()){
    const {b,incumbent,results}=t,a=decisions[k].auto,y=ys[k][a]
    r.rescue+=+(!b.win&&t.hits>0);r.polish+=+(b.win&&t.hits>0)
    r.seats++;r.base+=+b.win;r.wins+=+y.win;r.timeout+=+y.timeout
    delta+=+y.win- +b.win
    if(a===incumbent)continue
    for(const g of [results[a]?r.paid:r.missing,r.byArm[a]]){
      g.n++;g.gain+=+(!b.win&&y.win);g.lost+=+(b.win&&!y.win)
    }
  }
  return delta
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    const ref=get(study,'through-10'),input=get(study,'plan')
    eq([input.split,ref.j,ref.boards],['search',10,592])
    const write=(k,v)=>save(root,k,v,verify)
    const plan={revision,split:'search',methods,ref:digest(ref),
      rule:'Current choice first vs ordinary purchase order. Extra audit and full-label ablations explicitly charged. Same estimator, map order and opportunity set.'}
    write('plan',plan)
    console.log(root)
    const state=entries(methods,empty),training=entries(methods,totals),history=entries(methods,totals)
    const later=entries(methods,totals),diff=entries(methods,()=>[])
    let chain=digest(plan),prior=digest(input)
    for(const p of read(10)){
      const ys=p.labels(),{tag,group}=p
      let n=0
      for(const [terrain,v] of Map.groupBy(p.views.map((t,k)=>({...t,k})),t=>t.terrain)){
        if(v.length===2)continue
        const key=tag+'-'+n++,original=get(study,'commit-'+key),closed=get(study,'closed-'+key)
        eq([original.chain,original.terrain,closed.chain,closed.commit,closed.seal],[prior,terrain,prior,digest(original),p.seal])
        prior=digest(closed)
        const views=v.map(t=>t.view),labels=v.map(t=>ys[t.k]),audit={}
        for(const k of methods){
          const model=player(state[k]),decisions=views.map(t=>routes(model,t))
          const parents=views.map((view,seat)=>{
            const {incumbent}=view,b=labels[seat][incumbent],r=rank(state[k],view,b,seat)
            return {seat,incumbent,b,rank:k==='reserve'?reorder(r,decisions[seat].auto):r}
          })
          const prices=simulate(parents,'price',meter(labels,parents))
          if(k==='original')eq([prices.rows,parents,decisions],[closed.paid,original.parents,original.choices])
          const {rows,extra}=correction(k,views,prices.rows,decisions,(i,a)=>labels[i][a])
          const scores=['series','grid'].includes(group)?history:group==='later'?later:training
          const delta=accumulate(scores[k],prices,extra,decisions,labels)
          if(scores===history)diff[k].push(delta)
          audit[k]={prior:digest(model),decisions,calls:prices.calls,extra,delta}
          learn(state[k],views,decisions,rows)
        }
        const page={chain,key,prior,audit}
        write('closed-'+key,page)
        chain=digest(page)
      }
      const checkpoint=get(study,tag)
      eq([n,prior,checkpoint.model],[16,checkpoint.chain,digest(player(state.original))])
      prior=digest(checkpoint)
    }
    eq(prior,ref.chain)
    const policies=entries(methods,k=>player(state[k]))
    const result={chain,models:digest(policies),training,history,later,
      vsOriginal:entries(methods,k=>contrast(diff[k].map((d,j)=>d-diff.original[j])))}
    write('players',policies);write('summary',result)
    console.log(chain,JSON.stringify(methods.map(k=>[k,history[k].wins,history[k].rescue,history[k].polish])))
  }finally{unlock()}
}
if(import.meta.main){
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
