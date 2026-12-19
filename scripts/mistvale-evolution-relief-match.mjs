// Native trajectory archive with all seats and identical initial conditions.
// Consume only the sealed training batches. Paid models may learn only from
// complete trials in their own allocation. Terminal labels are not inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sequence,folder,checkpoint} from './mistvale-evolution-sentry-cycle.mjs'
import {location as cost} from './mistvale-evolution-sentry-cost.mjs'
import {home as archive} from './mistvale-evolution-sentry-lab.mjs'
import {arms,features,possible,moment,decide,empty,update} from './mistvale-evolution-relief-selector.mjs'
export const home=join(root,'training/mistvale/evolution/relief')
const revision=version([import.meta.url,...['relief-selector','sentry-cycle','sentry-cost','sentry-policy',
  'sentry-lab'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const plan={revision,initial:sequence.slice(0,4),test:sequence.slice(4),source:checkpoint(4).key,
  live:'primary archer vs staged, secondary trained policy vs fixed joint, solo and armed',
  offline:'recover seats first, also buy paired checks of previously successful positions. No lookahead in ranking.',
  budget:{rescue:25000,check:12500},rules:['base','joint','solo','armed','archer','paid','fixed','full']}
export const dir=join(home,'selector',digest(plan))
const key=t=>t.i+'/'+t.seat
export function block(n){
  const {summary,key}=checkpoint(n),index=sequence[n-1]
  const rows=read(join(archive,'lab',summary.origin.key,'rows.json'))
  assert.equal(digest(rows),summary.origin.hash)
  assert.equal(rows.length,108)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,36)
  for(const t of rows){
    assert.equal(t.index,index)
    if(!t.decision)continue
    assert.ok(['archer','medic','striker'].includes(t.decision.pick.role))
    assert.equal(t.decision.pick.x.archer,+('archer'===t.decision.pick.role))
    if(!t.decision.pick.x.changed)assert.deepEqual(t.solo,t.base)
  }
  return {rows,key,index}
}
function add(model,t,k){
  update(model,{x:features(t.decision.pick),base:t.base.win,k,win:t[k].win})
}
function all(model,rows){
  for(const t of rows)if(t.decision)for(const k of arms)if(possible(t.decision.pick.x,k))add(model,t,k)
}
export function queue(offers,model,check){
  const options=[]
  for(const {id,x,prior} of offers){
    if(prior.win!==check)continue
    for(const k of arms)if(possible(x,k)){
      const t=moment(model,x,k)
      // Public policy net effect is only a hint for rescue. Independent
      // protection checks also sample plans that the policy would refuse.
      const exploration=.1/Math.sqrt(t.seen+1)
      const value=.12+exploration+Math.max(-.1,check?-t.gain:t.gain)
      const price=500+prior.actions
      options.push({id,k,score:value/price})
    }
  }
  return options.sort((a,b)=>b.score-a.score)
}
export function buy(offers,model,check,budget,execute){
  const pool=queue(offers,model,check),solved=new Set(),log=[]
  let spent=0
  for(const {id,k,score} of pool){
    if(spent===budget)break
    if(solved.has(id))continue
    const {actions,result}=execute(id,k,budget-spent)
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&actions+spent<=budget)
    spent+=actions
    const trial={id,k,score,spent,actions}
    if(!result){assert.equal(spent,budget);log.push(trial);break}
    assert.equal(actions,result.actions)
    assert.equal(typeof result.win,'boolean')
    log.push({...trial,win:result.win,hash:result.hash})
    if(!check&&result.win)solved.add(id)
  }
  return {check,budget,spent,recovered:solved.size,log}
}
function results(rows,models,prices){
  const votes=rows.map((t,j)=>{
    assert.equal(prices[j].hash,t.links.scan)
    const x=t.decision&&features(t.decision.pick),choices={}
    for(const k of plan.rules){
      let a=false
      if(x){
        if(k in models)a=decide(models[k],x)
        if(k==='archer'&&x.archer)a='joint'
        if(k==='armed'&&prices[j].price?.armed)a='joint'
        if(possible(x,k))a=k
      }
      choices[k]=a||'base'
    }
    return {id:key(t),choices}
  })
  const summary={}
  for(const k of plan.rules){
    const subset=n=>{
      const xs=rows.filter(t=>!n||t.players===n)
      let wins=0,gained=0,lost=0,timeouts=0,active=0,changed=0
      for(const t of xs){
        const choice=votes[t.j].choices[k],v=t[choice]
        active+=+(choice!=='base');changed+=+(v.hash!==t.base.hash)
        wins+=+v.win;gained+=+(v.win&&!t.base.win);lost+=+(!v.win&&t.base.win);timeouts+=+v.timeout
      }
      return {n:xs.length,active,changed,wins,gained,lost,timeouts}
    }
    summary[k]={...subset(),sizes:[2,3,4].map(subset)}
  }
  return {votes,summary}
}
export function initial(){
  const model=empty(),hashes=[],maps=[]
  for(let n=1;n<=4;n++){
    const b=block(n)
    hashes.push(b.key)
    all(model,b.rows)
    maps.push(...new Set(b.rows.map(t=>t.terrain)))
  }
  assert.equal(new Set(maps).size,144)
  return {hashes,maps,model}
}
export async function run({count=5,verify=false,follow=false}={}){
  assert.ok([4,5,6].includes(count)&&!(verify&&follow))
  const release=verify?()=>{}:lock(dir)
  try{
    const seed=initial(),maps=new Set(seed.maps)
    let prior=digest(seed)
    const models={fixed:seed.model,full:structuredClone(seed.model),paid:structuredClone(seed.model)}
    write(dir,'plan',plan,verify)
    write(dir,'seed',seed,verify)
    console.log(JSON.stringify({dir,prior}))
    for(let n=5;n<=count;n++){
      const index=sequence[n-1],output=join(dir,String(n)),before={n,index,prior,models:digest(models)}
      const sealed=verify||existsSync(join(output,'seal.json'))
      write(output,'plan',before,sealed)
      if(follow){
        const end=Date.now()+86400000
        while(!existsSync(join(folder,String(n),'seal.json'))||!existsSync(join(cost,String(index),'summary.json'))){
          assert.ok(Date.now()<end,'Waiting for native cost audit')
          await wait(15000)
        }
      }
      const b=block(n),prices=read(join(cost,String(index),'prices.json')),source=read(join(cost,String(index),'summary.json'))
      assert.equal(source.hash,digest(prices))
      assert.equal(source.source,digest(checkpoint(n).summary.origin))
      for(const m of new Set(b.rows.map(t=>t.terrain))){assert.ok(!maps.has(m));maps.add(m)}
      const {votes,summary:live}=results(b.rows,models,prices)
      const labels=new Map(b.rows.map(t=>[key(t),t]))
      const offers=b.rows.filter(t=>t.decision).map(t=>({id:key(t),x:features(t.decision.pick),prior:t.base}))
      const execute=(id,k,left)=>{
        const result=labels.get(id)[k]
        return result.actions>left?{actions:left,result:null}:{actions:result.actions,result}
      }
      const runs=[false,true].map(check=>buy(offers,models.paid,check,plan.budget[check?'check':'rescue'],execute))
      for(const {log} of runs)for(const a of log)if(a.hash){
        const t=labels.get(a.id)
        assert.equal(a.hash,t[a.k].hash)
        add(models.paid,t,a.k)
      }
      all(models.full,b.rows)
      const summary={before:digest(before),source:b.key,cost:digest(source),runs:digest(runs),votes:digest(votes),
        models:digest(models),live,paid:runs.map(({log,...r})=>({...r,n:log.filter(t=>t.hash).length}))}
      prior=digest(summary)
      for(const [k,v] of Object.entries({runs,votes,models,summary,seal:{key:prior}}))write(output,k,v,sealed)
      console.log(JSON.stringify({index,live:Object.fromEntries(Object.entries(live).map(([k,t])=>
        [k,[t.active,t.wins,t.gained,t.lost]])),paid:summary.paid}))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await run({...v,count:Number(v.count??5)})
}
