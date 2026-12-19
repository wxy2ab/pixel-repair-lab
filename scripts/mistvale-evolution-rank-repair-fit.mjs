// Prequential selection on earlier training groups only. The held-out
// panels evaluate complete, already executed schedules, not fabricated
// branches. No arena, development split or production worker is involved.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,cohort,anchor} from './mistvale-evolution-rank-repair-cohort.mjs'
import {order,fit,menus,hyper,penalties,simulate,movable,value} from './mistvale-evolution-rank-repair-policy.mjs'

const revision=version([import.meta.url,'mistvale-evolution-rank-repair-policy.mjs','mistvale-evolution-rank-repair-cohort.mjs'])
export const split=Object.freeze({select:[8,17],validation:[18,21],test:[22,25],forward:26})
const all=a=>a.flatMap(t=>t.rows)
const sum=(a,f)=>a.reduce((v,t)=>v+Number(f(t)),0)
const counts=(rows,f)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,a])=>[k,a.length]))
function before(groups,start){
  const train=groups.filter(t=>t.summary.stage<start)
  assert.equal(train.at(-1).summary.stage,start-1)
  return all(train)
}
export function select(groups){
  const [start,end]=split.select
  assert.ok(groups.every(g=>g.summary.stage<=end))
  const scores=penalties.map(penalty=>{
    const results=[]
    for(let k=start;k<=end;k++){
      const model=fit(before(groups,k),penalty)
      const rows=groups.find(t=>t.summary.stage===k).rows
      for(const r of rows.filter(movable)){
        const base=simulate(r,menus[0]),proposed=simulate(r,order(model,r.prefix))
        results.push({gain:+proposed.win-Number(base.win),utility:value(proposed)-value(base),extra:proposed.spent-base.spent})
      }
    }
    return {penalty,n:results.length,net:sum(results,t=>t.gain),utility:sum(results,t=>t.utility),
      extraActions:sum(results,t=>t.extra)}
  })
  const best=scores.toSorted((a,b)=>b.utility-a.utility)[0]
  return {penalty:best.penalty,scores}
}
export function choices(model,rows){
  return rows.map(t=>movable(t)?order(model,t.prefix):menus[0])
}
export function assess(rows,model,orders){
  assert.equal(rows.length,orders.length)
  return rows.map((t,i)=>{
    const baseline=simulate(t,menus[0])
    assert.equal(t.paid,baseline.win)
    const selected=simulate(t,orders[i])
    const stat=simulate(t,model.reference)
    const resource=simulate(t,'LRLL')
    const ceiling=menus.some(route=>simulate(t,route).win)
    const max=3*t.base.cost
    for(const item of [selected,stat,resource,baseline]){
      assert.ok(item.tries<=4&&item.used<=max)
      assert.ok(item.spent<=max||item.overflow)
    }
    return {i:t.i,root:t.base.win,adjustable:movable(t),chosen:orders[i],
      family:t.prefix.program.wind===undefined?'economy':'supply',
      ceiling,baseline,selected,stat,resource}
  })
}
function interval(records,side){
  // A map contributes just one target seat in River. Pair the same two
  // results on each draw and preserve the number of maps in each stage.
  const blocks=[...Map.groupBy(records,t=>t.stage).values()].map(groups=>groups.map(t=>+t.selected.win-Number(t[side].win)))
  let state=322677
  const values=[]
  for(let i=0;i<4000;i++){
    let n=0
    for(const a of blocks)for(let j=0;j<a.length;j++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      n+=a[Math.floor(state*a.length/4294967296)]
    }
    values.push(n/records.length)
  }
  values.sort((a,b)=>a-b)
  return [values[99],values[3900]]
}
export function report(rows,ci=false){
  const outcome=k=>({
    wins:sum(rows,t=>t[k].win),
    wonInTwo:sum(rows,t=>!t.root&&t[k].win&&t[k].tries<=2),
    repaired:sum(rows,t=>!t.root&&t[k].win),
    attempts:sum(rows,t=>t[k].tries),
    paid:sum(rows,t=>t[k].used),
    atCap:sum(rows,t=>Math.min(t[k].spent,t[k].ceiling)),
    requested:sum(rows,t=>t[k].spent),
    overflow:sum(rows,t=>t[k].overflow),
    by:counts(rows.filter(t=>!t.root&&t[k].win),t=>t[k].by)
  })
  const paired=k=>({
    gained:sum(rows,t=>t.selected.win&&!t[k].win),lost:sum(rows,t=>!t.selected.win&&t[k].win),
    net:sum(rows,t=>+t.selected.win-Number(t[k].win)),
    ...(ci?{deltaCI:interval(rows,k)}:{})
  })
  return {maps:rows.length,rootWins:sum(rows,t=>t.root),schedulesWithAWin:sum(rows,t=>t.ceiling),
    adjustable:sum(rows,t=>t.adjustable),choices:counts(rows.filter(t=>t.adjustable),t=>t.chosen),
    baseline:outcome('baseline'),selected:outcome('selected'),trainingBest:outcome('stat'),resourceSecond:outcome('resource'),
    vsBaseline:paired('baseline'),vsTrainingBest:paired('stat'),vsResourceSecond:paired('resource')}
}
function panel(groups,name,model,dir,locked){
  const [start,end]=split[name] instanceof Array?split[name]:[split[name],split[name]]
  const testing=groups.filter(t=>t.summary.stage>=start&&t.summary.stage<=end)
  assert.equal(testing.length,end-start+1)
  const paid=testing.map(g=>({stage:g.summary.stage,orders:choices(model,g.rows)}))
  write(dir,name+'-orders',{model:digest(model),paid},locked)
  const games=testing.flatMap((g,j)=>assess(g.rows,model,paid[j].orders).map(t=>({stage:g.summary.stage,...t})))
  const by=f=>Object.fromEntries([...Map.groupBy(games,f)].map(([k,a])=>[k,report(a)]))
  const summary={name,reference:model.reference,maps:testing.map(t=>t.summary),
    model:digest(model),orders:digest(paid),games:digest(games),
    stats:report(games,true),byStage:by(t=>t.stage),byFamily:by(t=>t.family)}
  write(dir,name+'-games',games,locked)
  write(dir,name+'-summary',summary,locked)
  return {games,summary}
}
export function run({verify=false,forward=false}={}){
  const groups=cohort(forward?26:25)
  const training=groups.filter(t=>t.summary.stage<=split.select[1])
  const selection=select(training)
  const plan={revision,anchor,split,hyper,menus,selection,selectionInputs:training.map(t=>t.summary)}
  const models=Object.fromEntries(['validation','test','forward'].map(name=>{
    const k=name==='forward'?26:split[name][0]
    return [name,fit(before(groups,k),selection.penalty)]
  }))
  const key=digest([plan,models]),dir=join(home,key)
  const locked=verify||forward||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  write(dir,'models',models,locked)
  const a=panel(groups,'validation',models.validation,dir,locked)
  const b=panel(groups,'test',models.test,dir,locked)
  const summary={key,validation:digest(a.summary),test:digest(b.summary),forward:digest(models.forward),
    combined:report([...a.games,...b.games],true),deployed:false}
  write(dir,'summary',summary,locked)
  let next
  if(forward)next=panel(groups,'forward',models.forward,dir,verify||existsSync(join(dir,'forward-summary.json'))).summary
  console.log(JSON.stringify({key,selection,validation:a.summary.stats.vsBaseline,
    test:b.summary.stats.vsBaseline,combined:summary.combined,forward:next?.stats}))
  return {key,dir,summary,next}
}
export function frozen(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const load=name=>read(join(home,key,name+'.json'))
  const plan=load('plan'),models=load('models')
  assert.deepEqual([plan.revision,plan.anchor],[revision,anchor])
  assert.equal(key,digest([plan,models]))
  assert.equal(digest(models.forward),load('summary').forward)
  return models.forward
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},forward:{type:'boolean'}}}).values)
