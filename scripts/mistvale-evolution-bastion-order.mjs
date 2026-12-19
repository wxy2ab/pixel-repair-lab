// Reconstruct the decisions of an earlier-batch learner on archived games.
// A complete batch of predictions must be on disk before revealing ANY
// alternative trace for that batch. This script never calls a game driver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {schedule,home,observe,observations,reveal} from './mistvale-evolution-bastion-order-input.mjs'
import {arms,rank,fixed,priorBest,update,available} from './mistvale-evolution-bastion-order-policy.mjs'

const source=version([import.meta.url,'mistvale-evolution-bastion-order-input.mjs',
  'mistvale-evolution-bastion-order-policy.mjs','mistvale-evolution-campaign-stats.mjs'])
const methods=[...arms,'prior','learned']
const sum=(a,f)=>a.reduce((n,t)=>n+Number(f(t)),0)

export function independent(earlier,current){
  const prior=new Set(earlier.map(t=>t.terrain)),ids=new Set(earlier.map(t=>t.i)),seen=new Map()
  for(const {terrain,i,seat} of current){
    assert.ok(!prior.has(terrain)&&!ids.has(i),'Repeated board across batches')
    const group=seen.get(terrain)??{i,seats:new Set()}
    assert.ok(group.i===i&&!group.seats.has(seat),'Map or physical seat duplicated')
    group.seats.add(seat)
    seen.set(terrain,group)
  }
  assert.equal(new Set(current.map(t=>t.i)).size,seen.size)
}
export function predict(model,priors,first){
  if(!first.scene)return {order:[],details:[],fixed:{}}
  const {scene}=first
  const plans={}
  for(const arm of arms)plans[arm]=fixed(scene,[arm,...arms.filter(k=>k!==arm)])
  for(const b of [1,2])plans['prior'+b]=fixed(scene,priors[b].order)
  return {...rank(model,scene),fixed:plans}
}
function freeze(env,history,model,chain,input,verify){
  independent(history,input.rows)
  const priors={1:priorBest(history,1),2:priorBest(history,2)}
  const plan={source,index:env.index,first:input.receipt,parent:chain,model:digest(model),priors,
    budget:'One staged game. Only on failure, up to 1 or 2 distinct eligible policies. Stop at first win.',
    method:'Current first attempt only. Earlier complete failure batches. Equal total weight per failed map.'}
  const key=digest(plan),dir=join(home,'batches',key)
  write(dir,'plan',plan,verify)
  write(dir,'model',model,verify)
  const predictions=input.rows.map(t=>({i:t.i,seat:t.seat,link:t.link,...predict(model,priors,t)}))
  write(dir,'predictions',predictions,verify)
  write(dir,'commit',{plan:key,predictions:digest(predictions)},verify)
  return {dir,key,predictions,plan}
}
export function attempts(t,order,budget){
  const used=['staged'],hashes=[t.score.hash],retries=new Set()
  let end=t.score,cost=t.score.actions
  for(const k of order.slice(0,budget)){
    if(end.win)break
    assert.ok(!retries.has(k)&&available(t.scene).includes(k))
    retries.add(k)
    end=t.results[k].score
    used.push(k)
    hashes.push(end.hash)
    cost+=end.actions
  }
  return {win:end.win,timeout:end.timeout,hash:hashes.join('/'),actions:cost,
    repeated:hashes.length-new Set(hashes).size,used}
}
export function score(t,prediction){
  const b={}
  for(const budget of [1,2]){
    const results={}
    for(const k of methods){
      const order=k==='learned'||!t.scene?prediction.order:prediction.fixed[k==='prior'?'prior'+budget:k]
      results[k]=attempts(t,order,budget)
    }
    b[budget]=results
  }
  const {index,i,seat,players,terrain,scene,score:original}=t
  const rescuedBy=scene?available(scene).filter(k=>t.results[k].score.win):[]
  return {index,i,seat,players,terrain,original,scene,rescuedBy,b}
}
export function summarize(rows){
  const failed=rows.filter(t=>t.scene),total=sum(rows,t=>t.original.win)
  const budgets={}
  for(const b of [1,2]){
    const results=rows.map(t=>({...t,results:t.b[b]}))
    const stats=report(results,methods)
    const counts=Object.fromEntries(methods.map(k=>{
      const r=results.map(t=>t.results[k])
      return [k,{wins:sum(r,t=>t.win),rescues:sum(r,t=>t.win)-total,attempts:sum(r,t=>t.used.length),
        commands:sum(r,t=>t.actions),repeated:sum(r,t=>t.repeated),timeouts:sum(r,t=>t.timeout),
        distinctMaps:new Set(results.filter(v=>v.results[k].win).map(v=>v.terrain)).size}]
    }))
    budgets[b]={counts,stats}
  }
  const cases={all:()=>true,duel:t=>t.players===2,trio:t=>t.players===3,quartet:t=>t.players===4,
    trigger:t=>t.scene.cut!==null,noTrigger:t=>t.scene.cut===null,contactFirst:t=>t.scene.contact!==null,
    fog:t=>t.scene.fog,clear:t=>!t.scene.fog,limited:t=>t.scene.limited,unlimited:t=>!t.scene.limited,
    timeout:t=>t.scene.timeout,defeated:t=>!t.scene.timeout,early:t=>t.scene.rounds<=16,
    later:t=>t.scene.rounds>16,salvo:t=>t.scene.salvo,noSalvo:t=>!t.scene.salvo}
  const scenarios=Object.fromEntries(Object.entries(cases).map(([name,fn])=>{
    const group=failed.filter(fn)
    return [name,{failed:group.length,maps:new Set(group.map(t=>t.terrain)).size,
      byArm:Object.fromEntries(arms.map(k=>[k,{eligible:sum(group,t=>available(t.scene).includes(k)),
        rescued:sum(group,t=>t.rescuedBy.includes(k)),exclusive:sum(group,t=>t.rescuedBy.length===1&&t.rescuedBy[0]===k)}])),
      any:sum(group,t=>t.rescuedBy.length>0),learned:sum(group,t=>t.b[1].learned.win),
      pressure:sum(group,t=>t.b[1].pressure.win),prior:sum(group,t=>t.b[1].prior.win)}]
  }))
  return {seats:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,wins:total,failures:failed.length,
    allRoutesCeiling:total+scenarios.all.any,budgets,scenarios}
}
export function run({through=40,verify=false,cached=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=39&&through<1000)
  assert.ok(!(cached&&verify))
  const M=runtime(),undo=installKnownForts(M)
  const rows=[],batches=[],history=[]
  let model=[],chain=digest({source,cold:true})
  try{
    for(let i=39;i<=through;i++){
      const env=schedule(i)
      assert.ok(env,'Waiting for sealed direction batch '+i)
      const input=cached?observations(env):observe(M,env,verify)
      const pin=freeze(env,history,model,chain,input,verify)
      console.log(JSON.stringify({index:i,frozen:pin.key,earlierFailures:model.length}))
      const {labels,source:receipt}=reveal(env,input.rows,pin)
      const batch=input.rows.map((t,j)=>{
        const pair=labels[j]
        assert.deepEqual([t.i,t.seat],[pair.i,pair.seat])
        return {...t,results:pair.results}
      })
      const scored=batch.map((t,j)=>score(t,pin.predictions[j]))
      write(pin.dir,'labels',labels,verify)
      write(pin.dir,'rows',scored,verify)
      write(pin.dir,'summary',summarize(scored),verify)
      model=update(model,batch)
      history.push(...batch)
      const seal={key:pin.key,source:receipt,predictions:digest(pin.predictions),labels:digest(labels),rows:digest(scored),next:digest(model)}
      write(pin.dir,'next',model,verify)
      write(pin.dir,'seal',seal,verify)
      chain=digest(seal)
      rows.push(...scored)
      batches.push({index:i,seal})
    }
    const dir=join(home,'reports',chain)
    const future=rows.filter(t=>t.index>39)
    const summary={source,batches,rows:digest(rows),all:summarize(rows),forward:future.length?summarize(future):null,
      fixedAll:Object.fromEntries([1,2].map(b=>[b,priorBest(history,b)])),
      fixedForward:future.length?Object.fromEntries([1,2].map(b=>[b,priorBest(history.filter(t=>t.index>39),b)])):null}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({dir,wins:summary.all.wins,first:summary.forward?.budgets[1].counts}))
    return {dir,summary,rows}
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'},cached:{type:'boolean'}}})
  run({...v,through:Number(v.through??40)})
}
