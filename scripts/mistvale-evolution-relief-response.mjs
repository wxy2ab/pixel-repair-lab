// Frozen, exploratory candidate vs the exact same shot without a forced
// guard. Reports all trigger opportunities; never gate on actual cover.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {train,test,block,home,source,commit,get,extract} from './mistvale-evolution-relief-response-source.mjs'
import {row,metrics,group} from './mistvale-evolution-relief-response-metrics.mjs'
import {names,choose} from './mistvale-evolution-relief-response-policy.mjs'

const revision=version([import.meta.url,...['source','metrics','policy','visible'].map(k=>'mistvale-evolution-relief-response-'+k+'.mjs')])
const plan={source,revision,train,test,names,primary:'ready',baseline:'solo',secondary:'stationary',
  exposure:'fixed same-shot firepower below half its free optimum forecasts an attack forgone',
  compare:'all offered seats, report actual placement separately',
  transfer:'same archived conditions but new map block and different rival',
  selection:'exploratory training comparison of roles, threat and firepower; no selection on 14'}
const count=(xs,f)=>xs.filter(f).length
const by=(xs,f)=>group(xs,f,metrics)
function data(indices,seen=[]){
  const sets=indices.map(block),events=sets.flatMap(t=>t.samples.map(row)),maps=[]
  const controls=sets.map(({raw})=>{
    const levels=[...new Set(raw.map(t=>t.terrain))]
    assert.equal(levels.length,36)
    maps.push(...levels)
    return {index:raw[0].index,n:raw.length,base:count(raw,t=>t.base.win),
      solo:count(raw,t=>t.solo.win),joint:count(raw,t=>t.joint.win)}
  })
  assert.equal(new Set([...seen,...maps]).size,seen.length+maps.length)
  const samples=events.map(({index,i,seat,terrain,x})=>({index,i,seat,terrain,x}))
  const labels=events.map(({index,i,seat,terrain,x,...response})=>({index,i,seat,terrain,...response}))
  const votes=samples.map(({x})=>Object.fromEntries(names.map(k=>[k,choose(x,k)])))
  return {controls,maps,receipts:sets.map(t=>t.seal),events,samples,labels,votes}
}
function label(a){
  const chooseHalf=a.filter(t=>t.x&&t.x.fixed<.5*t.x.free)
  const kept=a.filter(t=>t.x&&t.x.fixed>=.5*t.x.free)
  return {n:a.length,exposed:metrics(chooseHalf),retained:metrics(kept)}
}
export function diagnostics({events,controls,votes}){
  const posted=events.filter(t=>t.posted)
  const rule=k=>{
    const pick=events.filter((_,j)=>votes[j][k]),other=events.filter((_,j)=>!votes[j][k])
    const sum=(f)=>controls.reduce((s,t)=>s+t[f],0)
    const gain=count(pick,t=>t.b.win&&!t.base),loss=count(pick,t=>!t.b.win&&t.base)
    const yes=metrics(pick)
    return {accepted:yes,rejected:metrics(other),byBatch:by(pick,t=>t.index),gate:{
      n:sum('n'),base:sum('base'),solo:sum('solo'),joint:sum('joint'),elseSolo:sum('solo')+yes.net,
      elseBase:sum('base')+gain-loss,gainVsBase:gain,lossVsBase:loss}}
  }
  const postedPanels={cost:label(posted),roles:by(posted,t=>t.role),terrain:by(posted,t=>Math.sign(t.x?.terrain??0)),
    guard:by(posted,t=>t.x?.formation),intent:by(posted,t=>t.x?.mainPrior),players:by(posted,t=>t.players),
    newPosition:by(posted,t=>t.x?.changed),batch:by(posted,t=>t.index),threat:by(posted,t=>t.x?.front>0),
    spentAttack:by(posted,t=>t.y.attack<0),redirect:by(posted,t=>t.y.redirect),
    proc:by(posted,t=>t.b.screen>0),physical:by(posted,t=>t.a.physical>0),
    actual:by(posted,t=>t.b.shot),cheaper:by(posted,t=>t.y.shooter>0)}
  return {controls,opportunities:metrics(events),posted:metrics(posted),panels:postedPanels,
    missing:count(events,t=>!t.x),rules:Object.fromEntries(names.map(k=>[k,rule(k)]))}
}
function archive(d,spec,ds,verify){
  const locked=verify||existsSync(join(d,'seal.json'))
  const {samples,votes,labels}=ds
  for(const [k,value] of Object.entries({plan:spec,features:samples,votes}))commit(d,k,value,locked)
  const results=diagnostics(ds)
  const seal={key:digest(spec),features:digest(samples),labels:digest(labels),votes:digest(votes),results:digest(results)}
  for(const [k,value] of Object.entries({labels,results,seal}))commit(d,k,value,locked)
  return {d,seal,results}
}
export function freeze(verify=false){
  const ds=data(train)
  const spec={...plan,maps:ds.maps,receipts:ds.receipts}
  const key=digest(spec)
  return archive(join(home,key),spec,ds,verify)
}
export function frozen(key){
  assert.match(key,/^[0-9a-f]{64}$/)
  const d=join(home,key),spec=get(d,'plan'),seal=get(d,'seal')
  assert.equal(key,digest(spec))
  assert.equal(seal.key,key)
  for(const [k,v] of Object.entries(plan))assert.deepEqual(spec[k],v)
  for(const f of ['features','labels','votes','results'])assert.equal(digest(get(d,f)),seal[f])
  return {d,spec}
}
export function check(key,verify=false,rerun=false){
  const prior=frozen(key)
  if(rerun)for(const k of test)extract(k,verify)
  const ds=data(test,prior.spec.maps),spec={key,revision,maps:ds.maps,receipts:ds.receipts}
  return archive(join(prior.d,'transfer',digest(spec)),spec,ds,verify)
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},transfer:{type:'string'},extract:{type:'boolean'}}})
  const {d,seal,results:r}=v.transfer?check(v.transfer,v.verify,v.extract):freeze(v.verify)
  console.log(JSON.stringify({key:seal.key,d,posted:r.posted,gate:r.rules.ready.gate,missing:r.missing,
    risk:[r.panels.cost.exposed,r.panels.cost.retained].map(t=>[t.n,t.attackLost,t.output])}))
}
