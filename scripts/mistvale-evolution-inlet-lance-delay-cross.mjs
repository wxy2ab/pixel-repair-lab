// Fair, same-budget ablations. A hypothetical delayed arm only ever
// sees its own R5 prefix. Search may read the paid parent outcome.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {freeze} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {predictPage,ready,update} from './mistvale-evolution-inlet-lance-pair-replay.mjs'
import {paired,root as reference} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {create,trainRetry,rankRetry} from './mistvale-evolution-inlet-lance-retry.mjs'
import {simulate,schedule} from './mistvale-evolution-inlet-lance-pair-budget.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {init as createPlayer,train,exportPolicy} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {decide,eligible,menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {init,order,teachSearch} from './mistvale-evolution-inlet-lance-delay-optimizer.mjs'
import {panels,root as study,readFrozen} from './mistvale-evolution-inlet-lance-delay-study.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-delay-cross.mjs')].sort())
export const root=join(home,'lance-delay-cross',revision)
export const plan={split:'search',revision,train:[184,200],cal:[201,204],retrospective:[[205,210],[1,9]],
  protocol:'Cross R1 and R5 without changing early production plans. Equal search cap of twice the parent commands. No unfinished outcomes.'}
export function extend(policy,v,early){
  const out={...early}
  for(const [k,incumbent] of Object.entries(early))out[k+'5']=decide(policy,{...v,incumbent})
  return out
}
const probes=['fixed','live','trained']
export function compare(state,old,v,o,routes,ys){
  const {incumbent}=v,b=ys[incumbent]
  const {hybrid}=schedule(old,v,o,ys)
  const search={hybrid},single={}
  const rank=eligible(v)?order(state,v,b):null
  if(rank)for(const k of probes)single[k]=+better(b,ys[rank[k]])
  const retry=a=>simulate(incumbent,b,seen=>Object.keys(seen).length===1?a:rankRetry(old.retry,v,seen)[0],a=>ys[a])
  const changed=routes.shoal5!==incumbent
  search.offer=changed?retry(routes.shoal5):hybrid
  search.first=rank?retry(rank.trained):hybrid
  search.gate=changed?retry(rank.trained):hybrid
  search.agree=changed&&rank.trained===routes.shoal5?search.gate:hybrid
  const best=rank&&menu.some(a=>better(b,ys[a]))
  return {search,rank,single,best:!!best}
}
export function report(rows){
  const live={},search={},single={n:0,best:0},cmp={}
  for(const {routes,outcomes,search:q,single:one,rank,best} of rows){
    const b=outcomes[routes.shoal]
    for(const [k,arm] of Object.entries(routes)){
      const y=outcomes[arm],t=live[k]??={wins:0,flips:0,lost:0,timeouts:0,newTimeout:0,extraLoss:0,changed:0}
      t.wins+=+y.win;t.flips+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.timeouts+=+y.timeout
      t.newTimeout+=+(!b.timeout&&y.timeout);t.changed+=+(b.hash!==y.hash)
      t.extraLoss+=+(!b.win&&!y.win&&y.losses>b.losses)
    }
    for(const [k,r] of Object.entries(q)){
      const t=search[k]??={hit:0,rescue:0,polish:0,repeat:0,spent:0,cap:0}
      t.hit+=+!!r.hit;t.rescue+=+(!b.win&&r.win);t.polish+=+(b.win&&!!r.hit)
      t.repeat+=+r.second;t.spent+=r.spent;t.cap+=r.cap
      assert.ok(r.spent<=r.cap&&r.cap===b.actions*2)
    }
    if(rank){
      single.n++;single.best+=+best
      for(const k of probes)single[k]=(single[k]??0)+one[k]
    }
  }
  if(rows.length){
    for(const k of ['shoal','old','auto','safe'])cmp[k]=paired(rows,k+'5',k)
    for(const k of Object.keys(search))if(k!=='hybrid')cmp[k]=paired(rows,k,'hybrid',true)
  }
  return {n:rows.length,live,search,single,cmp}
}
export function run(verify){
  const write=(k,t)=>save(root,k,t,verify)
  const {model}=freeze(),frozen=readFrozen(),data=Array.from(panels(9))
  const player=createPlayer(data.filter(p=>p.group==='train').flatMap(p=>p.views.map(t=>t.view)))
  const state=init(player.heads.joint)
  const old={...ready(model,data[0].views[0].view),retry:create()},rows=[]
  let chain=digest(plan)
  write('plan',plan)
  for(const p of data){
    const {tag,group,views}=p,policy=exportPolicy(state.player)
    eq([get(study,tag).seal,get(study,tag).windows],[p.seal,p.windows])
    const test=group==='grid'||group==='series'
    const early=predictPage(old,model,views)
    const routes=views.map(({view},j)=>{
      const {shoal,auto,old:prior}=early[j].routes
      const safe=[auto,prior].find(k=>k===shoal||early[j].o.vector[k].at(-1)<=.08)??shoal
      return extend(policy,view,{shoal,auto,old:prior,safe})
    })
    if(test)write('commit-'+tag,{tag,chain,routes,policy:digest(policy),before:digest(state)})
    const results=p.labels(),out=[]
    if(test){
      const ref=get(reference,'rows-'+tag),other=get(study,'rows-'+tag)
      eq([digest(ref),digest(other)],[get(reference,tag).rows,get(study,tag).results])
      for(const [j,{view,i,seat,terrain}] of views.entries()){
        const ys=results[j],r=routes[j],d=compare(state,old,view,early[j].o,r,ys)
        eq([i,seat,r.shoal,r.auto,r.safe,r.old,r.shoal5,d.search.hybrid],
          [ref[j].i,ref[j].seat,ref[j].routes.shoal,ref[j].routes.auto,ref[j].routes.safe,ref[j].routes.old,other[j].routes.joint,ref[j].search.hybrid])
        out.push({i,seat,terrain,routes:r,outcomes:ys,...d})
      }
      write('rows-'+tag,out)
      rows.push(...out)
    }
    for(const [j,{view}] of views.entries()){
      const ys=results[j]
      update(old,view,early[j].o,ys,group==='train'?null:early[j].routes)
      trainRetry(old.retry,view,ys,.12)
      train(player,view,ys)
      if(eligible(view))teachSearch(state,view,ys,.24/view.c.n)
    }
    old.cal.batches++
    const seal={tag,chain,source:p.seal,windows:p.windows,rows:digest(out),after:digest(state)}
    write(tag,seal);chain=digest(seal)
  }
  eq([rows.length,exportPolicy(state.player)],[1080,frozen.policy])
  const summary={plan:digest(plan),chain,...report(rows)}
  write('summary',summary)
  console.log(root,JSON.stringify(summary))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  const verify=process.argv[2]==='--verify',unlock=verify?()=>{}:lock(root)
  try{run(verify)}finally{unlock()}
}
