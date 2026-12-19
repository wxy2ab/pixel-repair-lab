// Re-evaluate a losing position under a fixed command budget. The queue
// can suspend a trial at the next allied turn and resume it later. The
// only information entering the queue is the original completed loss
// plus snapshots already paid for by that specific trial.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-circuit-data.mjs'
import {readPeriod,delta,horizons,describe} from './mistvale-evolution-circuit-period.mjs'
import {treeRule} from './mistvale-evolution-council-fit.mjs'
import {estimate} from './mistvale-evolution-council-schedule.mjs'
import {summarize,readGames} from './mistvale-evolution-circuit-games.mjs'
import {selected,frozen} from './mistvale-evolution-circuit-select.mjs'

const revision=version([import.meta.url,...['circuit-period','circuit-games','circuit-select',
  'council-schedule','council-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'ranking',revision)
export const stages=[0,...horizons]
export function start(row){
  if(row.oldWin)return null
  return {id:row.i+'-'+row.seat,paid:0,h:0,x:{...row.x,parent:row.parentCost}}
}
export function checkpoint(row,h){
  assert.ok(horizons.includes(h))
  const base=start(row),at=row.phases[1][h]
  assert.ok(base&&!at.finished)
  const {diff,right}=delta(row,h)
  // All of the original losing line is already known.
  const x={...base.x,paid:at.offset,hp:at.hp,lord:at.lord,alive:at.alive,
    losses:right.casualties,kills:right.hits,net:right.net,diffNet:diff.net,
    diffHp:diff.hp,diffChief:diff.lord,diffArmy:diff.army}
  return {id:base.id,h,paid:at.offset,x}
}
export function train(rows){
  const models={}
  for(const h of stages){
    const data=[]
    for(const row of rows){
      if(row.oldWin||h&&row.phases[1][h].finished)continue
      const state=h?checkpoint(row,h):start(row)
      const left=row.cost-state.paid
      assert.ok(left>0)
      data.push({key:row.terrain,x:state.x,win:+row.newWin,cost:left/(left+1000)})
    }
    const learn=(k,seed)=>treeRule(data.map(t=>({...t,y:t[k]})),{min:5,seed:seed+h})
    models[h]={chance:learn('win',4131),time:learn('cost',5355),count:data.length}
  }
  return models
}
export function rate(model,t,mode){
  if(mode==='queue')return 0
  if(mode==='short')return 1/t.x.parent
  const layer=model[t.h]
  const chance=estimate(layer.chance,t.x),duration=estimate(layer.time,t.x)
  const left=1000*duration/Math.max(.001,1-duration)
  // Keep every unfinished route eligible, including those losing units.
  return (.05+chance)/Math.max(50,left)
}
export function simulate(rows){
  const bank=new Map(rows.map(t=>[t.i+'-'+t.seat,t]))
  return (q,h,limit)=>{
    const row=bank.get(q.id)
    const through=h===null?row.cost:row.phases[1][h].offset
    const actions=through-q.paid
    assert.ok(actions>0)
    if(actions>limit)return {actions:limit,cut:true}
    if(through===row.cost)return {actions,finished:true,win:row.newWin}
    return {actions,next:checkpoint(row,h)}
  }
}
export async function order(models,initial,mode,budget,advance){
  assert.ok(Number.isSafeInteger(budget)&&budget>=0)
  assert.ok(['queue','short','commit','cycle'].includes(mode))
  const todo=[],log=[],ids=new Set()
  const add=t=>todo.push({t,value:rate(models,t,mode)})
  for(const t of initial){
    assert.ok(!ids.has(t.id)&&t.h===0&&t.paid===0)
    ids.add(t.id)
    add(t)
  }
  let used=0,wins=0,complete=0,resumed=0,previous
  while(used<budget&&todo.length){
    todo.sort((a,b)=>b.value-a.value)
    const {t,value}=todo.shift()
    const h=mode==='cycle'?stages[stages.indexOf(t.h)+1]??null:null
    const reply=await advance(t,h,budget-used)
    const {actions,finished=false,win=false,cut=false,next}=reply
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&actions+used<=budget)
    assert.equal(Number(finished)+Number(cut)+Number(!!next),1)
    assert.ok(!win||finished)
    used+=actions
    if(cut)assert.equal(used,budget)
    if(finished){complete++;wins+=+win}
    if(t.h&&previous!==t.id)resumed++
    previous=t.id
    log.push({id:t.id,from:t.h,h,value,actions,used,finished,win})
    if(next){
      assert.ok(h&&next.id===t.id&&next.h===h&&next.paid===t.paid+actions)
      add(next)
    }
  }
  return {mode,budget,used,complete,wins,resumed,log}
}
export async function benchmarks(models,rows){
  const tasks=rows.map(start).filter(Boolean)
  const total=tasks.reduce((sum,t)=>sum+t.x.parent,0)
  const records=[]
  for(const fraction of [.25,.5,1]){
    const limit=Math.floor(fraction*total)
    for(const mode of ['queue','short','commit','cycle']){
      const r=await order(models,tasks,mode,limit,simulate(rows))
      records.push({fraction,...r})
    }
  }
  return records
}
export async function run({verify=false,through=10}={}){
  assert.ok(Number.isInteger(through)&&through>=9)
  const groups=[readPeriod(8),readPeriod(9)]
  const rows=groups.flatMap(t=>t.rows),orig=train(rows),prior=frozen()
  const history=groups.map(t=>digest(t.summary))
  const evaluated=[]
  for(let index=10;index<=through;index++){
    const folder=join(dir,String(index)),model=train(rows)
    const plan={index,revision,source:prior.key,model:digest(model),history:history.slice(),initial:digest(orig)}
    const sealed=verify||existsSync(join(folder,'summary.json'))
    write(folder,'plan',plan,sealed)
    write(folder,'model',model,sealed)
    const test=readPeriod(index)
    const seen=new Set(rows.map(t=>t.terrain))
    assert.ok(test.rows.every(t=>!seen.has(t.terrain)))
    const records=await benchmarks(model,test.rows)
    const baseline=await benchmarks(orig,test.rows)
    const table=rs=>rs.map(({log,...stats})=>stats)
    const complete=readGames(index)
    const gate=summarize(selected(complete.rows,prior.model.accept))
    const summary={plan:digest(plan),source:digest(test.summary),gate,statistics:horizons.map(h=>describe(test.rows,h)),
      runs:table(records),hash:digest(records),fixed:table(baseline),comparison:digest(baseline)}
    write(folder,'runs',records,sealed)
    write(folder,'fixed',baseline,sealed)
    write(folder,'summary',summary,sealed)
    rows.push(...test.rows)
    history.push(digest(test.summary))
    evaluated.push({index,gate:[gate.changed,gate.gains,gate.losses],wins:records.map(r=>r.wins),initial:baseline.map(r=>r.wins)})
  }
  const next=train(rows)
  const plan={revision,history,index:through+1,model:digest(next)}
  const target=join(dir,'next-'+(through+1))
  write(target,'plan',plan,verify)
  write(target,'model',next,verify)
  assert.equal(digest(read(join(target,'model.json'))),plan.model)
  console.log(JSON.stringify({dir,evaluated,count:next[0].count}))
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  await run({...v,through:Number(v.through??10)})
}
