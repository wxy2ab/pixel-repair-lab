import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as opening,read as first} from './mistvale-evolution-inlet-harbor-field.mjs'
import {root as contact,read} from './mistvale-evolution-inlet-harbor-pair-contact.mjs'
import {read as feed} from './mistvale-evolution-inlet-ford-feed.mjs'
import {root as budget} from './mistvale-evolution-inlet-ford-budget.mjs'
import {split,validate} from './mistvale-evolution-inlet-ford-validation.mjs'
import {candidates} from './mistvale-evolution-inlet-ford-policy.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {attempt,tape} from './mistvale-evolution-inlet-ford-cost.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {boost} from './mistvale-evolution-inlet-harbor-pair-forest.mjs'
import {vector,forecast,choose,order} from './mistvale-evolution-inlet-harbor-pair-encounter-value.mjs'
const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-encounter.mjs')])
export const root=join(home,'harbor-pair-encounter',revision)
const fields=['core','opening','contact']
const id=t=>t.i+'/'+t.seat
const eq=assert.deepEqual
const sum=(rows,f)=>rows.reduce((n,t)=>n+f(t),0)
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function dataset(){
  const data=new Map(read().map(t=>[id(t),t])),start=new Map()
  for(let j=184;j<=210;j++)for(const t of first(j))start.set(id(t),t.x)
  const old=get(budget,'rows')
  eq(digest(old),get(budget,'summary').rows)
  const refs=new Map(old.map(t=>[id(t),t]))
  const pages=Array.from({length:33},(_,j)=>feed(j+1).map(t=>{
    const u=data.get(id(t)),r=refs.get(id(t))
    eq([u.offset,!!u.x,r.b,r.terrain,r.base],[t.offset,!!t.x,t.results.base,t.terrain,t.links.base])
    assert.ok(start.get(id(t)))
    return {i:t.i,seat:t.seat,terrain:t.terrain,players:t.players,x:t.x,opening:start.get(id(t)),contact:u.x,
      offset:t.offset,results:t.results,reference:r.runs.tableAgain}
  }))
  validate(pages)
  return pages
}
export function fit(rows,kind,keys){
  const data=rows.filter(t=>t.x).map(t=>({t,w:3/t.players,x:vector(t.x,t[kind],keys)}))
  const base=boost(data.map(({t,w,x})=>({x,w,y:[+t.results.base.win,+t.results.base.timeout]})),{seed:191,rounds:60})
  const arms={}
  for(const k of ['focus','paired','early']){
    arms[k]=[false,true].map(won=>{
      const rs=data.filter(({t})=>t.results.base.win===won&&candidates(t.x).includes(k))
      return boost(rs.map(({t,x,w})=>{
        const b=t.results.base,y=t.results[k],cost=(y.actions-t.offset)/b.actions
        assert.ok(cost>0)
        return {x,w,y:[+(y.win!==won),+y.timeout,+(strict(b,y)&&y.actions<=2*b.actions),Math.min(1,cost/2)]}
      }),{prior:6,seed:307+Number(won),depth:2,rounds:38})
    })
  }
  return {keys,base,arms}
}
export function calibrate(data,model,kind){
  const pred=data.map(t=>forecast(model,t.x,t[kind]))
  return [1,.10,.06,.035,.01,0].map(limit=>{
    let saved=0,lost=0,late=0
    for(const [j,t] of data.entries()){
      const y=t.results[choose(pred[j],limit)],b=t.results.base
      saved+=+(!b.win&&y.win);lost+=+(b.win&&!y.win);late+=+y.timeout-Number(b.timeout)
    }
    return {limit,saved,lost,late,score:saved-lost-.3*late-.08*lost}
  }).sort((a,b)=>b.score-a.score)
}
export function evaluate(t,models){
  const {i,seat,terrain,players,results,x,offset}=t,b=results.base
  const routes={base:'base'},calls={prior:t.reference},pred={}
  for(const k of fields){
    const {model,ratings}=models[k],p=pred[k]=forecast(model,x,t[k])
    routes[k]=choose(p)
    routes[k+'Tuned']=choose(p,ratings[0].limit)
    calls[k]=attempt(b,offset,order(p,b.win),tape(t),{refine:true})
  }
  return {i,seat,terrain,players,results,routes,calls,pred}
}
export function report(rows){
  const active=rows.filter(t=>t.pred.core.length),means={}
  for(const k of fields){
    let n=0,base=0,err=0,delta=0
    for(const t of active){
      const b=t.results.base,p=t.pred[k]
      base+=(p[0].win-Number(b.win))**2
      for(const q of p.slice(1)){
        const win=+t.results[q.arm].win
        err+=(q.win-win)**2
        delta+=(q.win-p[0].win-win+Number(b.win))**2
        n++
      }
    }
    means[k]={baseBrier:base/active.length,armBrier:err/n,effectMSE:delta/n,n}
  }
  const live={},search={}
  for(const k of Object.keys(rows[0].routes)){
    const y=t=>t.results[t.routes[k]]
    live[k]={wins:sum(rows,t=>+y(t).win),saved:sum(rows,t=>+(!t.results.base.win&&y(t).win)),
      lost:sum(rows,t=>+(t.results.base.win&&!y(t).win)),timeout:sum(rows,t=>+y(t).timeout)}
  }
  for(const k of Object.keys(rows[0].calls)){
    const call=t=>t.calls[k]
    search[k]={improved:sum(rows,t=>+!!call(t).hit),rescued:sum(rows,t=>+(!t.results.base.win&&!!call(t).hit)),
      again:sum(rows,t=>Math.max(0,call(t).best.length-1)),paid:sum(rows,t=>call(t).spent)}
  }
  const fake=rows.map(t=>{
    const results={},routes={}
    for(const [k,v] of Object.entries(t.calls)){results[k]={win:!!v.hit,timeout:false};routes[k]=k}
    return {i:t.i,seat:t.seat,results,routes}
  })
  return {n:rows.length,active:active.length,means,live,search,cap:2*sum(rows,t=>t.results.base.actions),
    sameSize:compare(rows,'contact','opening').all,vsCore:compare(rows,'contact','core').all,
    searchTime:compare(fake,'contact','opening').all}
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(['run','follow','verify'].includes(mode))
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    while(!has(contact,'summary')){
      if(existsSync(join(root,'STOP')))return
      assert.ok(mode==='follow'&&alive(contact),'Resume harbor-pair-contact')
      await sleep(10000)
    }
    const pages=dataset(),keys=get(opening,'features')
    eq(keys,get(contact,'features'))
    const plan={revision,split:'search',source:digest(pages),schema:digest(keys),
      protocol:'11 whole-terrain folds, 24 training pages, 6 calibration, 3 test. Contact vs same matrix on R1 at common .035 threshold. All seats, including no intervention.'}
    save(root,'plan',plan,verify)
    const rows=[],stamps=[]
    for(let j=0;j<11;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const spec=split(j),subset=ids=>ids.flatMap(q=>pages[q-1]),d=join(root,'fold-'+j)
      const a=subset(spec.train),b=subset(spec.cal),c=subset(spec.test)
      const closed=has(d,'seal'),models={}
      if(!closed||verify){
        for(const k of fields){
          const model=fit(a,k,k==='core'?[]:keys)
          models[k]={model,ratings:calibrate(b,model,k)}
        }
        save(d,'models',models,verify||closed)
      }else Object.assign(models,get(d,'models'))
      const test=c.map(t=>evaluate(t,models))
      const seal={spec,plan:digest(plan),models:digest(models),rows:digest(test)}
      save(d,'rows',test,verify||closed)
      save(d,'seal',seal,verify||closed)
      stamps.push(digest(seal));rows.push(...test)
      console.log('fold',j,rows.length)
    }
    eq([rows.length,new Set(rows.map(id)).size],[891,891])
    const results={stamps,rows:digest(rows),all:report(rows),byPlayers:[2,3,4].map(n=>report(rows.filter(t=>t.players===n)))}
    save(root,'rows',rows,verify)
    save(root,'summary',results,verify)
    console.log('complete')
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
