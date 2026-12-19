// Sequential SEARCH-only policy learning, with R1 versus R5 controls.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read as grid} from './mistvale-evolution-inlet-shoal-window.mjs'
import {read as series,root as stream} from './mistvale-evolution-inlet-lance-round5.mjs'
import {history} from './mistvale-evolution-inlet-lance-pair-data.mjs'
import {paired} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {eligible,menu} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {init,predict,train,exportPolicy,select,variants} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-delay-study.mjs')].sort())
export const root=join(home,'lance-delay-study',revision)
export const plan={revision,split:'search',train:[184,200],cal:[201,204],retrospective:[[205,210],[1,9]],
  later:[10,30],protocol:'Shoal R1. Limited towns only. Decide on common R5 prefix. Commit a page, score, then learn.',
  export:'Choose by cumulative prior utility over calibration and retrospective pages. Keep Shoal if nonpositive.'}
const keys=['keep',...variants,'auto']
export function merge(pairs,windows){
  eq(windows.map(t=>[t.i,t.seat]),pairs.map(t=>[t.i,t.seat]))
  return pairs.map(({i,seat,terrain,view},j)=>({i,seat,terrain,view:{...view,now:windows[j].x}}))
}
export function *panels(n){
  for(const {tag,pairs,group,seal} of history(n)){
    const [type,b]=tag.split('-'),p=Number(b)
    const windows=type==='grid'?grid(p).filter(t=>t.group.includes('/limited/')):series(p)
    yield {tag,group,seal,windows:digest(windows),views:merge(pairs,windows),labels:()=>pairs.map(t=>t.results)}
  }
}
function commit(data,state){
  const leader=select(state.credit)
  const rows=data.views.map(({i,seat,terrain,view})=>({i,seat,terrain,n:view.c.n,
    eligible:eligible(view),routes:predict(state,view,leader)}))
  return {leader,rows}
}
function reveal(rows,labels){
  return rows.map((t,j)=>{
    const b=labels[j][t.routes.keep]
    const best=t.eligible&&menu.some(a=>labels[j][a].win)
    const outcomes=Object.fromEntries(Object.entries(labels[j]).map(([k,y])=>[k,{win:y.win,timeout:y.timeout}]))
    return {...t,best:!b.win&&best,outcomes}
  })
}
export function summary(rows,interval=false){
  const live={}
  let exposed=0,potential=0
  for(const {eligible,best,routes,outcomes} of rows){
    exposed+=+eligible;potential+=+best
    const b=outcomes[routes.keep]
    for(const [k,a] of Object.entries(routes)){
      const o=outcomes[a],c=live[k]??={wins:0,changed:0,flips:0,lost:0,timeouts:0}
      c.wins+=+o.win;c.changed+=+(a!==routes.keep);c.flips+=+(!b.win&&o.win)
      c.lost+=+(b.win&&!o.win);c.timeouts+=+o.timeout
    }
  }
  const cmp=interval&&rows.length?Object.fromEntries(keys.slice(1).map(k=>[k,paired(rows,k,'keep')])):null
  return {n:rows.length,exposed,potential,live,cmp}
}
export function study(n,verify){
  const write=(k,t)=>save(root,k,t,verify)
  write('plan',plan)
  const batches=Array.from(panels(n))
  const inSample=batches.filter(t=>t.group==='train').flatMap(t=>t.views.map(v=>v.view))
  eq(inSample.length,1224)
  const state=init(inSample)
  const old=[],later=[],seen=new Set()
  let chain=digest(plan),last=0
  for(const data of batches){
    const {tag,group,seal,windows,views}=data,before=digest(state),test=group!=='train'
    const decision=test?commit(data,state):null
    if(test)write('commit-'+tag,{tag,chain,before,decision})
    const labels=data.labels(),rows=test?reveal(decision.rows,labels):[]
    if(group==='later')later.push(...rows)
    if(group==='grid'||group==='series')old.push(...rows)
    for(const [j,t] of views.entries()){
      seen.add(t.terrain)
      train(state,t.view,labels[j],rows[j]?.routes)
    }
    state.pages++
    const page={tag,group,seal,windows,chain,before,after:digest(state),results:digest(rows),stats:summary(rows)}
    if(test)write('rows-'+tag,rows)
    write(tag,page);chain=digest(page)
    if(!tag.startsWith('series-'))continue
    last=+tag.slice(7)
    if(last<9)continue
    eq([old.length,seen.size],[1080,24*state.pages])
    const leader=select(state.credit)
    const policy=leader==='keep'?{keys:[],mean:[],scale:[],margin:0,w:{base:[0],line:[0],guild:[0]}}:
      exportPolicy(state.heads[leader])
    write('state-'+last,state);write('policy-'+last,policy)
    const report={plan:digest(plan),last,chain,leader,policy:digest(policy),state:digest(state),
      retro:summary(old,true),forward:summary(later,true),players:[2,3,4].map(n=>summary(old.filter(t=>t.n===n)))}
    write('through-'+last,report)
    console.log('through',last,leader,report.policy,JSON.stringify(last===9?report.retro.live:report.forward.live))
  }
  assert.ok(last>=9)
  return last
}
export function readFrozen(last=9){
  assert.ok(Number.isInteger(last)&&last>=9&&last<=30)
  eq(get(root,'plan'),plan)
  const report=get(root,'through-'+last),policy=get(root,'policy-'+last),page=get(root,'series-'+last)
  eq([report.plan,report.last,report.chain,report.policy,report.state],[digest(plan),last,digest(page),digest(policy),page.after])
  return {policy,report,stamp:digest(report)}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2],n=+(process.argv[3]??9)
  assert.ok(['--follow','--run','--verify'].includes(mode)&&Number.isInteger(n)&&n>=9&&n<=30)
  const verify=mode==='--verify',unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    while(!stop()){
      let ready=0
      while(ready<n&&existsSync(join(stream,'page-'+(ready+1)+'.json')))ready++
      assert.ok(ready>=9)
      const last=study(ready,verify)
      if(mode!=='--follow'){eq(last,n);break}
      if(last===n)break
      while(!stop()&&!existsSync(join(stream,'page-'+(last+1)+'.json')))await wait(45000)
      if(!stop())await wait(15000)
    }
  }finally{unlock()}
}
