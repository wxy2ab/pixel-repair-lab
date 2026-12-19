import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as original,plan,paired} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {input,rank} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {group,root as poolRoot} from './mistvale-evolution-inlet-lance-pool-study.mjs'
import {freeze,pages} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {complete,pool,modes} from './mistvale-evolution-inlet-lance-pool.mjs'
import {create,pick,learn,cut} from './mistvale-evolution-inlet-lance-depth.mjs'
import {simulate} from './mistvale-evolution-inlet-lance-pair-budget.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-lance-depth-study.mjs')].sort())
export const root=join(home,'lance-depth-study',revision)
function recover(){
  const old=get(poolRoot,'plan'),end=get(poolRoot,'summary')
  eq([get(original,'plan'),old.parent],[plan,digest(get(original,'through-9'))])
  let prev=digest(old)
  const records=[]
  for(const tag of [...Array.from({length:27},(_,j)=>'grid-'+(184+j)),...Array.from({length:9},(_,j)=>'series-'+(j+1))]){
    const s=get(poolRoot,tag)
    eq([s.link,s.source],[prev,digest(get(original,tag))])
    if(!tag.startsWith('grid-')||Number(tag.slice(5))>204){
      const batch=get(poolRoot,'rows-'+tag)
      eq(digest(batch),s.rows)
      records.push(...batch)
    }
    prev=digest(s)
  }
  eq([prev,records.length],[end.link,360])
  return {records,stamp:digest(end)}
}
function append(network,{rows,views,page,seal}){
  const key='series-'+page,t=get(original,key),prior=get(original,'series-'+(page-1))
  const state=get(original,'model-'+(page-1)),archive=get(original,'rows-'+key)
  eq([t.chain,t.seal,t.before,t.rows],[digest(prior),seal,digest(state),digest(archive)])
  const records=[],limited=[]
  for(const [j,r] of rows.entries())if(r.c.slots){
    eq([r.i,r.seat],[views[j].i,views[j].seat])
    const ref=archive[limited.length]
    eq([r.i,r.seat,r.terrain],[ref.i,ref.seat,ref.terrain])
    limited.push({...r,ref,x:views[j].x})
  }
  eq(limited.length,72)
  for(const [terrain,map] of Map.groupBy(limited,t=>t.terrain)){
    const inputs=map.map(({seat,ref,c,x,results})=>{
      const incumbent=ref.routes.shoal,b=results[incumbent]
      return {seat,incumbent,b,ranking:rank(state.market,input(network,c,x,incumbent),b.win)}
    })
    const old=inputs.map(({b,incumbent,ranking},j)=>{
      const q=simulate(incumbent,b,seen=>ranking.find(t=>!seen[t.arm]).arm,a=>map[j].results[a])
      eq(q,map[j].ref.search.old)
      return q
    })
    const runs={}
    for(const k of modes)runs[k]=pool(inputs,k,(s,a,left)=>complete(map[s].results[a],left))
    records.push({terrain,inputs,old,runs,key:group(map[0].c)})
  }
  return records
}
export function score(records,state,seen){
  const totals={},seats=[],manifest=[]
  for(const {inputs,key,terrain,runs,old} of records){
    assert.ok(!seen.has(terrain));seen.add(terrain)
    const selected=pick(state,key),run=runs[selected],cap=old.reduce((s,k)=>s+k.cap,0)
    eq(cap,run.cap)
    const routes={original:{cap,paid:old.reduce((s,t)=>s+t.spent,0),count:old.map(t=>t.second?2:+!!t.hit),
      complete:old.flatMap(q=>q.route).filter(t=>t.complete).length},
      same:cut(inputs,run,cap),reduced:cut(inputs,run,Math.floor(cap*.95))}
    eq([routes.same.hit,routes.same.again],[run.hit,run.again])
    manifest.push({terrain,selected,routes})
    const rows=inputs.map(()=>({terrain,search:{}}))
    for(const [k,v] of Object.entries(routes)){
      const q=totals[k]??={cap:0,paid:0,hit:0,rescue:0,again:0,complete:0}
      q.cap+=v.cap;q.paid+=v.paid;q.complete+=v.complete
      for(const [s,n] of v.count.entries()){
        q.hit+=+(n>0)
        q.rescue+=+(n>0&&!inputs[s].b.win)
        q.again+=+(n>1)
        rows[s].search[k]={hit:n}
      }
    }
    seats.push(...rows)
    learn(state,key,runs)
  }
  return {manifest,totals,same:paired(seats,'same','original',true),reduced:paired(seats,'reduced','original',true)}
}
export async function run(mode,n=30){
  assert.ok(['follow','run','verify'].includes(mode)&&Number.isInteger(n)&&n>=9&&n<=30)
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  try{
    const {records,stamp}=recover(),state=create(),seen=new Set()
    const request={revision,stamp,split:'search',earlier:9,later:[10,30],reward:'hit + again + 0.1 * rescued',ratio:.95}
    save(root,'plan',request,verify)
    const first=score(records,state,seen)
    save(root,'through-9',{request:digest(request),state:digest(state),...first},verify)
    console.log(root,JSON.stringify({...first,manifest:undefined}))
    let chain=digest(get(root,'through-9'))
    const data=freeze()
    for(let j=10;j<=n;j++){
      while(!existsSync(join(original,'model-'+j+'.json'))){
        if(mode!=='follow')throw Error('Source pending '+j)
        if(existsSync(join(root,'STOP')))return
        await wait(45000)
      }
      if(!verify&&existsSync(join(root,'STOP')))return
      const item=[...pages(data,j)].at(-1)
      eq([item.page,item.source],[j,'series'])
      const more=append(data.model,item)
      const result=score(more,state,seen)
      const record={chain,j,source:digest(get(original,'series-'+j)),state:digest(state),...result}
      save(root,'through-'+j,record,verify)
      chain=digest(record)
      console.log(j,JSON.stringify(result.totals))
    }
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??30))
}
