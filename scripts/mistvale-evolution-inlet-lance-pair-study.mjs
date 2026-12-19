import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {history} from './mistvale-evolution-inlet-lance-pair-data.mjs'
import {base,ready,predictPage,update,count} from './mistvale-evolution-inlet-lance-pair-replay.mjs'
import {create,trainRetry} from './mistvale-evolution-inlet-lance-retry.mjs'
import {schedule,cautious} from './mistvale-evolution-inlet-lance-pair-budget.mjs'
import {better} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {freeze,plan as evidence} from './mistvale-evolution-inlet-lance-routing-study.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-pair-study.mjs')].sort())
export const root=join(home,'lance-pair-study',revision)
export const plan={revision,split:'search',evidence:digest(evidence),train:[184,200],cal:[201,204],
  retrospective:[[205,210],[1,9]],later:[10,30],cost:'2x parent commands, truncation earns nothing',
  protocol:'Commit before each full page. Only then score and train. Opponents V13.12. Search and live separated.'}
function samplePage(state,network,pairs){
  const live=predictPage(state,network,pairs)
  return pairs.map(({i,seat,terrain,view,results},j)=>{
    const {o,routes,leader}=live[j],{c,incumbent}=view
    routes.safe=cautious(view,o,routes)
    const b=results[incumbent]
    const search=schedule(state,view,o,results)
    const ceiling=Object.values(results).some(y=>better(b,y))
    const budget=Object.values(results).some(y=>better(b,y)&&y.actions<=2*b.actions)
    const outcomes=Object.fromEntries(Object.entries(results).map(([a,t])=>[a,{win:t.win,timeout:t.timeout,hash:t.hash}]))
    return {i,seat,terrain,n:c.n,slots:c.slots,goal:c.goal,routes,leader,search,ceiling,budget,outcomes}
  })
}
export function summary(rows){
  const live={},search={}
  let ceiling=0,budget=0
  for(const r of rows){
    const {routes,outcomes}=r,b=outcomes[routes.shoal]
    count(live,routes,outcomes,b)
    ceiling+=+r.ceiling;budget+=+r.budget
    for(const [k,q] of Object.entries(r.search)){
      const x=search[k]??={n:0,hit:0,rescue:0,polish:0,second:0,first:0,complete:0,spent:0,cap:0,win:0}
      x.n++;x.win+=+q.win;x.hit+=+!!q.hit;x.rescue+=+(!b.win&&q.win)
      x.polish+=+(b.win&&!!q.hit);x.second+=+q.second;x.first+=+(q.hit===1)
      x.complete+=q.route.filter(t=>t.complete).length;x.spent+=q.spent;x.cap+=q.cap
      assert.ok(q.spent<=q.cap)
    }
  }
  return {n:rows.length,ceiling,budget,live,search}
}
export function paired(rows,a,b,search=false){
  const groups=Map.groupBy(rows,t=>t.terrain)
  let gain=0,loss=0
  const scores=[]
  const hit=(t,k)=>search?!!t.search[k].hit:t.outcomes[t.routes[k]].win
  for(const rs of groups.values()){
    let delta=0
    for(const t of rs){
      const d=+hit(t,a)- +hit(t,b)
      gain+=+(d===1);loss+=+(d===-1);delta+=d
    }
    scores.push({n:rs.length,delta})
  }
  if(!scores.length)return null
  // Resample whole maps within each player-count stratum.
  const strata=Array.from(Map.groupBy(scores,t=>t.n).values())
  const ds=[]
  let seed=341048
  for(let j=0;j<4000;j++){
    let d=0
    for(const ts of strata)for(let i=0;i<ts.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      d+=ts[Math.floor(seed/4294967296*ts.length)].delta
    }
    ds.push(d)
  }
  ds.sort((x,y)=>x-y)
  return {maps:scores.length,seats:rows.length,gain,loss,net:gain-loss,intervalSeats:[ds[100],ds[3899]]}
}
export function results(rows){
  if(!rows.length)return null
  return {...summary(rows),comparisons:{
    auto:paired(rows,'auto','shoal'),safe:paired(rows,'safe','shoal'),upgrade:paired(rows,'safe','old'),
    dynamic:paired(rows,'dynamic','old',true),reorder:paired(rows,'dynamic','fixed',true),
    hybrid:paired(rows,'hybrid','old',true)},
    players:[2,3,4].map(n=>summary(rows.filter(t=>t.n===n)))}
}
export function study(limit=9,mode='read'){
  assert.ok(['read','run','verify'].includes(mode)&&Number.isInteger(limit)&&limit>=9&&limit<=30)
  const verify=mode==='verify',record=(file,obj,closed=false)=>{
    if(mode!=='read')save(root,file,obj,closed||verify)
  }
  record('plan',plan)
  const {model}=freeze(),seen=new Set(),old=[],later=[]
  let state,chain=digest(plan),last=0
  for(const {tag,group,pairs,seal} of history(limit)){
    state??={...ready(model,pairs[0].view),retry:create()}
    const closed=existsSync(join(root,tag+'.json'))
    const test=group!=='train'&&group!=='cal'
    const before=digest(state)
    const rows=test?samplePage(state,model,pairs):[]
    if(test){
      const list=group==='later'?later:old
      list.push(...rows)
      record('rows-'+tag,rows,closed)
    }
    const prep=test?rows:group==='cal'?predictPage(state,model,pairs):null
    for(const [j,{view,terrain,results}] of pairs.entries()){
      const o=prep?.[j]?.o??base(model,view)
      seen.add(terrain)
      update(state,view,o,results,prep?.[j].routes)
      trainRetry(state.retry,view,results,.12)
    }
    state.cal.batches++
    const z={tag,group,seal,chain,before,after:digest(state),rows:digest(rows),stats:summary(rows)}
    record(tag,z,closed)
    chain=digest(z)
    if(tag.startsWith('series-')){
      last=Number(tag.slice(7))
      if(last>=9)record('model-'+last,state,closed)
    }
  }
  eq(old.length,1080)
  const report={plan:digest(plan),last,chain,model:digest(state),old:results(old),later:results(later)}
  record('through-'+last,report)
  return {state,report,seen}
}
export function readWarm(){
  eq(get(root,'plan'),plan)
  const s=get(root,'through-9'),state=get(root,'model-9')
  eq([s.plan,s.model,s.chain],[digest(plan),digest(state),digest(get(root,'series-9'))])
  const seen=new Set()
  for(const {pairs,seal,tag} of history(9)){
    eq(get(root,tag).seal,seal)
    for(const t of pairs)seen.add(t.terrain)
  }
  eq(seen.size,864)
  return {state,stamp:digest(s),seen}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]?.slice(2),n=Number(process.argv[3]??9)
  const unlock=mode==='run'||mode==='follow'?lock(root):()=>{}
  try{
    console.log(root)
    for(;;){
      const {report:{last,old,later}}=study(n,mode==='follow'?'run':mode)
      console.log(last,JSON.stringify({live:old.live.safe,search:old.search,cmp:old.comparisons,later:later?.comparisons}))
      if(mode!=='follow'||last>=n||existsSync(join(root,'STOP')))break
      const forecast=join(home,'shoal-forecast','603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d')
      while(!existsSync(join(forecast,'closed-'+(last+1)+'.json'))&&!existsSync(join(root,'STOP')))await wait(60000)
      if(existsSync(join(root,'STOP')))break
    }
  }finally{unlock()}
}
