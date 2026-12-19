import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as reference} from './mistvale-evolution-inlet-lance-delay-study.mjs'
import {paired} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {read as load,root as shadow,ready,name} from './mistvale-evolution-inlet-lance-harbor-shadow.mjs'
import {menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {entries} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {init,exportPlayer,predict,teach} from './mistvale-evolution-inlet-lance-harbor-fit.mjs'
import {decide} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-harbor-eval.mjs')].sort())
export const root=join(home,'lance-harbor-eval',revision)
export const plan={revision,split:'search',train:[184,200],cal:[201,204],retrospective:[[205,210],[1,9]],later:[10,30],
  protocol:'Identical early routing, compare conditional alternative actions on the common R5 prefix. Commit all seats before reading labels.'}
export function rowsOf(p,k){
  const {rows,stamp}=load(k)
  eq(name(k),p.tag)
  eq(rows.map(t=>[t.i,t.seat]),p.views.map(t=>[t.i,t.seat]))
  return {stamp,rows:p.views.map((v,j)=>({...v,x:rows[j].x}))}
}
export function report(rows){
  if(!rows.length)return null
  const live={},trials={}
  for(const {routes,outcomes,choices} of rows){
    const b=outcomes[routes.keep]
    for(const [k,a] of Object.entries(routes)){
      const y=outcomes[a],t=live[k]??={wins:0,flips:0,lost:0,changed:0,timeouts:0,extraLoss:0}
      t.wins+=+y.win;t.flips+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win)
      t.timeouts+=+y.timeout;t.changed+=+(routes.keep!==a);t.extraLoss+=+(!b.win&&!y.win&&y.losses>b.losses)
    }
    for(const [k,arm] of Object.entries(choices)){
      const t=trials[k]??={n:0,rescue:0,polish:0,actions:0}
      const y=outcomes[arm]
      t.n++;t.rescue+=+(!b.win&&y.win);t.actions+=y.actions
      t.polish+=+(b.win&&y.win&&y.losses<=b.losses&&y.rounds<=b.rounds&&(y.losses<b.losses||y.rounds<b.rounds))
    }
  }
  const cmp={}
  for(const k of Object.keys(live))if(k!=='board')cmp[k]=paired(rows,k,'board')
  return {seats:rows.length,live,trials,cmp}
}
export function fidelity(n){
  const out=entries(menu,()=>({n:0,first:0,whole:0,applied:0,exactApplied:0,orders:0,matched:0}))
  for(let k=0;k<n;k++){
    const tag=name(k),data=get(shadow,'fidelity-'+tag)
    eq(digest(data),get(shadow,tag).fidelity)
    for(const {arms} of data)for(const [a,t] of Object.entries(arms)){
      const c=out[a];c.n++;c.first+=+t.first;c.whole+=+(t.matched===t.count)
      c.applied+=t.applied;c.exactApplied+=Math.min(t.matched,t.applied)
      c.orders+=t.count;c.matched+=t.matched
    }
  }
  return out
}
function schedule(scores,b){
  if(!scores)return {}
  return entries(Object.keys(scores),k=>menu.filter(a=>a!==b).sort((a,c)=>scores[k][c]-scores[k][a])[0])
}
export function run(n,verify){
  const write=(k,t)=>save(root,k,t,verify)
  write('plan',plan)
  const batches=read(n).map((p,k)=>({...p,...rowsOf(p,k)}))
  const vs=batches.filter(t=>t.group==='train').flatMap(t=>t.rows)
  eq(vs.length,1224)
  const state=init(vs),old=[],later=[]
  let chain=digest(plan),frozen
  for(const {tag,seal,stamp,rows,group,labels} of batches){
    const player=exportPlayer(state)
    const plans=rows.map(t=>{
      const {routes,scores}=predict(player,t)
      eq(routes.auto,decide(player,t.view,t.x))
      if(frozen)routes.frozen=decide(frozen,t.view,t.x)
      return {routes,choices:schedule(scores,t.view.incumbent)}
    })
    const commit={chain,tag,seal,stamp,policy:digest(player),leader:player.pick,plans}
    write('commit-'+tag,commit)
    const ys=labels()
    if(group!=='train'){
      const control=get(reference,'rows-'+tag)
      eq(digest(control),get(reference,tag).results)
      eq(plans.map(t=>t.routes.board),control.map(t=>t.routes.joint))
    }
    const scored=rows.map(({i,seat,terrain,view},j)=>({i,seat,terrain,n:view.c.n,...plans[j],outcomes:ys[j]}))
    if(group==='grid'||group==='series')old.push(...scored)
    if(group==='later')later.push(...scored)
    for(const [j,t] of rows.entries())teach(state,t,ys[j],group==='train'?null:plans[j].routes)
    const page={tag,chain,commit:digest(commit),rows:digest(scored),next:digest(exportPlayer(state))}
    write('rows-'+tag,scored);write(tag,page)
    chain=digest(page)
    if(tag!=='series-9'&&group!=='later')continue
    const b=+tag.slice(7),policy=exportPlayer(state)
    frozen??=policy
    eq([old.length,later.length],[1080,72*(b-9)])
    const t={plan:digest(plan),b,chain,policy:digest(policy),leader:policy.pick,credit:state.credit,
      stats:report(old),later:report(later),byPlayers:[2,3,4].map(n=>report(old.filter(t=>t.n===n))),
      audit:fidelity(27+b)}
    write('policy-'+b,policy);write('through-'+b,t)
    console.log(b,t.leader,JSON.stringify((t.later??t.stats).live))
  }
}
export function frozenPolicy(n=9){
  const t=get(root,'through-'+n),policy=get(root,'policy-'+n)
  eq([t.plan,t.b,t.chain,t.policy,t.leader],[digest(plan),n,digest(get(root,'series-'+n)),digest(policy),policy.pick])
  return policy
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2],n=+(process.argv[3]??9)
  assert.ok(['--follow','--run','--verify'].includes(mode)&&Number.isInteger(n)&&n>=9&&n<=30)
  const verify=mode==='--verify',unlock=verify?()=>{}:lock(root)
  const stopped=()=>!verify&&existsSync(join(root,'STOP'))
  try{
    console.log(root)
    let last=8
    while(last<n&&!stopped()){
      let next=0
      while(next<27+n&&ready(next))next++
      if(next>=36&&next-27>last){last=next-27;run(last,verify)}
      if(mode!=='--follow'){eq(last,n);break}
      if(last<n)await wait(20000)
    }
  }finally{unlock()}
}
