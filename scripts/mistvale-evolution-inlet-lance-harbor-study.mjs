import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {build,ready,read,root as source} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {paired} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {root as prior} from './mistvale-evolution-inlet-lance-delay-study.mjs'
import {decide} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {init,propose,learn,exportModel,leader,options} from './mistvale-evolution-inlet-lance-harbor-learn.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-harbor-study.mjs')].sort())
export const root=join(home,'lance-harbor-study',revision)
export const plan={revision,split:'search',train:[184,200],cal:[201,204],retrospective:[[205,210],[1,9]],
  forward:[10,30],protocol:'Choose early build or wait using R1 only. Wait is credited to the preselected R5 direct arm. Entire page locked before labels.'}
export function report(rows,interval=false){
  const by={}
  for(const {routes,outcomes} of rows){
    const b=outcomes[routes.keep]
    for(const [k,a] of Object.entries(routes)){
      const r=by[k]??={win:0,flips:0,lost:0,changed:0,timeout:0,moreLoss:0}
      const y=outcomes[a]
      r.win+=+y.win;r.flips+=+(!b.win&&y.win);r.lost+=+(b.win&&!y.win)
      r.timeout+=+y.timeout;r.changed+=+(b.hash!==y.hash)
      r.moreLoss+=+(!b.win&&!y.win&&y.losses>b.losses)
    }
  }
  const cmp=interval&&rows.length?Object.fromEntries(Object.keys(by).filter(k=>k!=='delay').map(k=>[k,paired(rows,k,'delay')])):null
  return {n:rows.length,by,cmp}
}
export function evaluate(pages,write){
  const vs=pages.filter(t=>t.group==='train').flatMap(t=>t.views.map(v=>v.view))
  eq(vs.length,1224)
  const state=init(vs),old=[],future=[]
  let chain=digest(plan),locked,final
  for(const p of pages){
    const {tag,group,seal,views}=p,key=leader(state.credit),model=exportModel(state,key)
    const q=views.map(({view})=>propose(state,view,key))
    for(const [j,{view:v}] of views.entries()){
      eq(q[j].routes.auto,decide(model,v))
      if(locked)q[j].routes.frozen=decide(locked,v)
    }
    const commit={tag,chain,seal,key,policy:digest(model),q}
    write('commit-'+tag,commit)
    const ys=p.labels()
    const rows=views.map(({i,seat,terrain,view},j)=>({i,seat,terrain,n:view.c.n,routes:q[j].routes,outcomes:ys[j]}))
    if(group==='later')future.push(...rows)
    if(group==='grid'||group==='series')old.push(...rows)
    if(group!=='train'){
      const baseline=get(prior,'rows-'+tag)
      eq(get(prior,tag).results,digest(baseline))
      eq(rows.map(t=>[t.i,t.seat,t.routes.delay]),baseline.map(t=>[t.i,t.seat,t.routes.joint]))
    }
    for(const [j,{view}] of views.entries())learn(state,view,q[j],ys[j],group!=='train')
    state.pages++
    const page={tag,chain,commit:digest(commit),after:digest(state),rows:digest(rows),stats:report(rows)}
    write('rows-'+tag,rows);write(tag,page);chain=digest(page)
    if(group!=='later'&&tag!=='series-9')continue
    const n=+tag.slice(7),best=leader(state.credit),policy=exportModel(state,best)
    locked??=policy
    eq([old.length,future.length],[1080,72*(n-9)])
    write('model-'+n,state);write('policy-'+n,policy)
    final={n,plan:digest(plan),chain,best,policy:digest(policy),state:digest(state),
      ref:report(old,true),later:report(future,true),players:[2,3,4].map(m=>report(old.filter(t=>t.n===m)))}
    write('through-'+n,final)
    console.log('through',n,best,JSON.stringify(n===9?final.ref.by:final.later.by))
  }
  return final
}
export function frozen(n=9){
  const t=get(root,'through-'+n),page=get(root,'series-'+n),policy=get(root,'policy-'+n)
  eq([get(root,'plan'),t.plan,t.n,t.chain,t.state,t.policy],[plan,digest(plan),n,digest(page),page.after,digest(policy)])
  return {policy,key:t.best,stamp:digest(t)}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2],n=+(process.argv[3]??9)
  assert.ok(['--follow','--run','--verify'].includes(mode)&&Number.isInteger(n)&&n>=9&&n<=30)
  const verify=mode==='--verify',unlock=verify?()=>{}:lock(root)
  const stop=()=>!verify&&existsSync(join(root,'STOP'))
  try{
    console.log(root)
    const write=(k,t)=>save(root,k,t,verify)
    write('plan',plan)
    for(;;){
      let last=9
      while(last<n&&ready(last+1))last++
      if(!existsSync(join(source,'series-'+last+'.json'))&&!verify)build(last)
      const final=evaluate(read(last),write)
      eq(final.n,last)
      if(mode!=='--follow'){eq(last,n);break}
      if(last===n||stop())break
      while(!ready(last+1)&&!stop())await wait(30000)
      if(stop())break
    }
  }finally{unlock()}
}
