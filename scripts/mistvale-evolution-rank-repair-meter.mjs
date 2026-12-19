// Keep all archived assignments fixed. Calibrate stopping costs on
// rolling prefixes of the original training periods. Record both actual
// requested work (including overshoots) and affordable terminal wins.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {cohort,home} from './mistvale-evolution-rank-repair-cohort.mjs'
import {menus,fit,simulate} from './mistvale-evolution-rank-repair-policy.mjs'
import {choices,frozen} from './mistvale-evolution-rank-repair-fit.mjs'
import {learnPrices,metered} from './mistvale-evolution-rank-repair-prices.mjs'

const key='1e4c43d2cfc79b9cbd6e0477c6f77dff24bdccac56af24d1971c9c06dc2e0431'
const revision=version([import.meta.url,'mistvale-evolution-rank-repair-prices.mjs'])
const folder=join(home,key)
const readParent=name=>read(join(folder,name+'.json'))
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const all=groups=>groups.flatMap(t=>t.rows)
const target=.95
const filters=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1,1.25,1.5,2,3,5]
function measures(rows,arm,reference='baseline'){
  const spent=sum(rows,t=>t[arm].spent),previous=sum(rows,t=>t[reference].spent)
  const gained=sum(rows,t=>t[arm].win&&!t[reference].win)
  const lost=sum(rows,t=>!t[arm].win&&t[reference].win)
  return {wins:sum(rows,t=>t[arm].win),gained,lost,net:gained-lost,spent,extra:spent-previous,
    costRatio:spent/previous,withinBudget:spent<=previous,
    stopped:sum(rows,t=>!!t[arm].stopped),avoided:sum(rows,t=>!!t[arm].restored),
    overflow:sum(rows,t=>t[arm].overflow),attempts:sum(rows,t=>t[arm].tries)}
}
// Before the first evaluation block, walk forward through training only.
// Reuse the original learned ordering. For each variant take the smallest
// multiplier that reduced aggregate requested training work by 5%.
export function calibrate(groups,penalty){
  assert.deepEqual(groups.map(t=>t.summary.stage),Array.from({length:13},(_,i)=>i+5))
  const tasks=[]
  for(let i=3;i<groups.length;i++){
    const train=all(groups.slice(0,i)),test=groups[i].rows
    const prices=learnPrices(train),model=fit(train,penalty)
    const order=choices(model,test)
    for(const [j,t] of test.entries())tasks.push({t,prices,order:order[j],baseline:simulate(t,menus[0])})
  }
  function tuning(reserve){
    const curve=filters.map(factor=>{
      const outputs=tasks.map(({t,order,prices,baseline})=>({
        baseline,trial:metered(t,order,prices,{factor,reserve})
      }))
      const {costRatio,spent}=measures(outputs,'trial')
      return {factor,costRatio,spent}
    })
    const choice=curve.find(t=>t.costRatio<=target)
    assert.ok(choice)
    return {curve,rule:{reserve,factor:choice.factor}}
  }
  return {target,keepOrder:tuning(0),keepLocal:tuning(1)}
}
function compare(groups,name,policy,forward){
  const first=groups[0].summary.stage,through=groups.at(-1).summary.stage
  const evalGroups=groups.filter(g=>g.summary.stage>=first)
  const held=name==='forward'?undefined:readParent(name+'-orders')
  const proof=name==='forward'?undefined:readParent(name+'-summary')
  if(held)assert.equal(digest(held.paid),proof.orders)
  const prices=policy.prices[name]
  const records=[]
  for(const group of evalGroups){
    const stage=group.summary.stage
    const orders=held?held.paid.find(t=>t.stage===stage).orders:choices(forward,group.rows)
    for(const [i,t]of group.rows.entries()){
      const order=orders[i],baseline=simulate(t,menus[0]),raw=simulate(t,order)
      assert.equal(baseline.win,t.paid)
      const keepOrder=metered(t,order,prices,policy.keepOrder.rule)
      const keepLocal=metered(t,order,prices,policy.keepLocal.rule)
      const bothStop=metered(t,menus[0],prices,policy.keepOrder.rule)
      assert.ok(raw.win||!keepOrder.win)
      assert.ok(keepOrder.spent<=raw.spent)
      records.push({stage,i:t.i,order,baseline,raw,keepOrder,keepLocal,bothStop})
    }
  }
  if(held){
    for(const [name,arm]of [['selected','raw'],['baseline','baseline']]){
      const actual=measures(records,arm)
      assert.equal(actual.spent,proof.stats[name].requested)
      assert.equal(actual.wins,proof.stats[name].wins)
    }
  }
  return {first,through,records}
}
export function summarize(records){
  const stats=Object.fromEntries(['baseline','raw','keepOrder','keepLocal','bothStop']
    .map(a=>[a,measures(records,a)]))
  const againstStopped=measures(records,'keepOrder','bothStop')
  return {n:records.length,...stats,againstStopped}
}
export function run({verify=false,forward=false}={}){
  const groups=cohort(forward?26:25)
  const model=frozen(key),training=groups.slice(0,13)
  const policy={revision,key,train:training.map(t=>t.summary),...calibrate(training,model.penalty),
    prices:{validation:learnPrices(all(training)),test:learnPrices(all(groups.slice(0,17))),
      forward:learnPrices(all(groups.slice(0,21)))}}
  const id=digest(policy),dir=join(home,'meter',id)
  const locked=verify||forward||existsSync(join(dir,'summary.json'))
  write(dir,'policy',policy,locked)
  const left=compare(groups.slice(13,17),'validation',policy,model)
  const right=compare(groups.slice(17,21),'test',policy,model)
  const records=left.records.concat(right.records)
  write(dir,'records',records,locked)
  const summary={id,parent:key,records:digest(records),keepOrder:policy.keepOrder.rule,
    keepLocal:policy.keepLocal.rule,all:summarize(records),
    prior:summarize(left.records),recent:summarize(right.records),
    byStage:Object.fromEntries([...Map.groupBy(records,t=>t.stage)].map(([k,a])=>[k,summarize(a)]))}
  write(dir,'summary',summary,locked)
  let next
  if(forward){
    const rows=compare(groups.slice(21),'forward',policy,model).records
    const seal=verify||existsSync(join(dir,'forward-summary.json'))
    next={stage:26,id,data:digest(rows),stats:summarize(rows)}
    write(dir,'forward',rows,seal)
    write(dir,'forward-summary',next,seal)
  }
  console.log(JSON.stringify({id,keepOrder:summary.keepOrder,keepLocal:summary.keepLocal,all:summary.all,next}))
  return summary
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},forward:{type:'boolean'}}}).values)
