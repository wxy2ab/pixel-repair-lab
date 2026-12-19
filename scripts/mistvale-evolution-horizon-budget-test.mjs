// Out-of-time benchmark. Absorb each block only after all nine seats
// have been evaluated. Never open a development or release-test game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {block,setup} from './mistvale-evolution-horizon-games.mjs'
import {oldTrials} from './mistvale-evolution-horizon-compare.mjs'
import {loadFrozen,dir as fit,evaluateSeat} from './mistvale-evolution-horizon-fit.mjs'
import {observation,sample,allocate} from './mistvale-evolution-horizon-budget.mjs'

export const start=12
const caps=[1,2,4],primary=2
const revision=version([import.meta.url,'mistvale-evolution-horizon-budget.mjs'])
export const dir=join(fit,'replan',revision)

export function totals(rows){
  const stats={}
  for(const k of caps){
    const a=rows.map(t=>t.budgets[k])
    const sum=f=>a.reduce((s,r)=>s+Number(f(r)),0)
    stats[k]={limits:sum(t=>t.limit),random:sum(t=>t.random),
      ...Object.fromEntries(['old','active','replan'].map(key=>[key,{
        wins:sum(t=>t[key].won),commands:sum(t=>t[key].spent),cut:sum(t=>t[key].cut)}])),
      gained:sum(t=>t.replan.won&&!t.active.won),lost:sum(t=>!t.replan.won&&t.active.won)}
  }
  return {seats:rows.length,primary,stats}
}
export async function run({count=24,verify=false,follow=false}={}){
  assert.ok(Number.isInteger(count)&&count>=1&&count<=24)
  const env=setup(true),history=[],tested=[],maps=new Set()
  const plan={revision,start,caps,primary,source:env.key}
  write(dir,'plan',plan,verify)
  let prev=digest(plan)
  for(let j=0;j<count;j++){
    const file=join(fit,'through-'+j+'.json')
    while(follow&&!verify&&!existsSync(file))await delay(10000)
    const sealed=read(file),{summary,search}=loadFrozen(j),book=block(j,env)
    assert.equal(digest(summary),sealed.frozen)
    assert.equal(book.hash,sealed.batch)
    assert.deepEqual([...maps],summary.terrains)
    const batch=new Set(book.rows.map(t=>t.terrain))
    assert.equal(batch.size,3)
    for(const t of batch){assert.ok(!maps.has(t));maps.add(t)}
    const next=[],trials=[]
    for(const [i,row] of book.rows.entries()){
      const prior=oldTrials(row,j),{trial,options}=evaluateSeat(search,row,prior)
      assert.deepEqual(trial,sealed.trials[i])
      if(row.original.win)continue
      const q=observation(row,prior)
      const budgets={}
      for(const k of caps){
        const {limit,uniform:random,old,active}=trial.search.cost[k]
        const replan=allocate(history,q,limit,(arm,left)=>{
          const result=options[arm]
          if(result.actions<=left)return {actions:result.actions,win:result.win}
        })
        budgets[k]={limit,random,old,active,replan}
      }
      trials.push({id:row.id,seat:row.seat,budgets})
      next.push(sample(q,options))
    }
    if(j>=start)tested.push(...trials)
    const result={prev,j,source:digest(sealed),history:digest(history),
      phase:j<start?'warmup':'test',trials,test:totals(tested)}
    write(dir,'through-'+j,result,verify)
    history.push(...next)
    prev=digest(result)
    console.log(JSON.stringify({j,count:tested.length,...result.test.stats[primary]}))
  }
}
if(import.meta.main){
  const {values}=parseArgs({options:{count:{type:'string'},follow:{type:'boolean'},verify:{type:'boolean'}}})
  if(values.count)values.count=Number(values.count)
  await run(values)
}
