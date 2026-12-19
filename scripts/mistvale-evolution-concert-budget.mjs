import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {routes,update} from './mistvale-evolution-adapt-memory.mjs'
import {order,economy} from './mistvale-evolution-adapt-budget.mjs'
import {load} from './mistvale-evolution-adapt-economy.mjs'
import {home,book} from './mistvale-evolution-concert-games.mjs'
import {choose,context,sample,options,search} from './mistvale-evolution-concert-rank.mjs'

const revision=version([import.meta.url,...['concert-games','concert-rank','adapt-memory','adapt-budget',
  'adapt-economy','sequence-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
export function attach(t,eco,game){
  const scene={...t.scene,...economy(eco)}
  assert.deepEqual([eco.terrain,eco.hash],[t.terrain,t.results.base.hash])
  if(!game)return {...t,scene}
  assert.deepEqual([game.terrain,game.results.base],[t.terrain,t.results.base])
  const p=game.point?.proposal.best
  const available={...t.available,form:!!p,regroup:!!p}
  const results={...t.results,form:game.results.form,regroup:game.results.pass}
  if(p){
    scene.rally=p.move?'move':'stationary'
    scene.shooters=p.picks.length>=3?'many':'pair'
    scene.surge=p.value>=6?'high':'low'
  }
  return {...t,scene,available,results}
}
function count(out,key,t,attempt){
  const x=out[key]??={rescued:0,polished:0,attempts:0,spent:0,partial:0,duplicates:0}
  const {best,spent,partial,used}=attempt
  if(best!=='base')x[t.results.base.win?'polished':'rescued']++
  x.attempts+=used.length
  x.partial+=+!!partial
  x.spent+=spent
  x.duplicates+=used.length+1-new Set(['base',...used].map(k=>t.results[k].hash)).size
}
export function trial(t,names,memory,old,history,limit,ablation){
  const x=context(t)
  // An unfinished branch returns no score or length to either selector.
  const run=(a,remaining)=>t.results[a].actions<=remaining?t.results[a]:null
  const result={}
  for(const a of names)for(const b of names){
    if(a===b)continue
    const order=[...new Set([a,b,...names])].filter(k=>x.available[k])
    result[a+'-'+b]=search(x,(_,previous)=>({first:order[+!!previous]}),run,limit)
  }
  const partial={...x,results:{base:x.base}}
  result.old=search(x,(budget,p)=>({first:order(old,history,partial,budget,p,false)[0]?.name}),run,limit)
  const select=(budget,p)=>choose(memory,x,names,budget,p)
  result.paired=search(x,select,run,limit)
  if(ablation)result.originalPool=search(x,(b,p)=>choose(memory,x,routes,b,p),run,limit)
  return result
}
export function run(source,end,extended=false,verify=false){
  assert.match(source,/^[0-9a-f]{64}$/)
  assert.ok(Number.isInteger(end)&&end>=34&&end<=42)
  const src=join(home,'../adapt/evidence',source)
  const records=get(src,'rows'),eco=load(),bySeat=new Map(eco.rows.map(t=>[id(t),t]))
  assert.equal(digest(get(src,'plan')),source)
  assert.equal(digest(records),get(src,'summary').hash)
  const batches=Array.from({length:end-32},(_,i)=>33+i)
  const games=extended?batches.map(n=>book(n)):[]
  const branches=new Map(games.flatMap(g=>g.rows.map(t=>[id(t),t])))
  const names=extended?options:routes
  const plan={revision,source,end,corpus:eco.key,cap:1000,names,
    games:games.map(g=>[g.key,g.summary.hash]),stop:'first Pareto improvement'}
  const key=digest(plan),dir=join(home,'retry',key)
  write(dir,'plan',plan,verify)
  const memory=[],old={},history=[],rows=[],groups=[],seen=new Set()
  const totals={full:{},limited:{}}
  for(const n of batches){
    const tasks=records.filter(t=>t.index===n).map(t=>{
      if(extended)assert.ok(branches.has(id(t)))
      return attach(t,bySeat.get(id(t)),branches.get(id(t)))
    })
    assert.equal(tasks.length,54)
    for(const m of new Set(tasks.map(t=>t.terrain))){assert.ok(!seen.has(m));seen.add(m)}
    const before=digest(memory),stats={full:{},limited:{}}
    if(n>33)for(const t of tasks){
      const choices={}
      for(const [mode,cap] of [['limited',plan.cap*t.players],['full',Infinity]]){
        const records=trial(t,names,memory,old,history,cap,extended)
        for(const [k,result] of Object.entries(records)){
          count(totals[mode],k,t,result)
          count(stats[mode],k,t,result)
        }
        choices[mode]=records
      }
      rows.push({n,i:t.i,seat:t.seat,base:t.results.base.win,choices})
    }
    assert.equal(digest(memory),before)
    memory.push(...tasks.map(t=>sample(t,names)))
    update(old,tasks)
    history.push(...tasks)
    groups.push({n,before,after:digest(memory),stats})
  }
  const best={}
  const max=(a,b)=>b[1].rescued-a[1].rescued||b[1].polished-a[1].polished||a[1].spent-b[1].spent
  for(const [mode,a] of Object.entries(totals)){
    const fixed=Object.entries(a).filter(([k])=>k.includes('-')).sort(max)
    best[mode]={fixed:fixed[0],paired:a.paired,old:a.old,...(extended?{originalPool:a.originalPool}:{})}
  }
  const summary={key,hash:digest(rows),model:digest(memory),groups,totals,best,seats:rows.length,defeats:rows.filter(t=>!t.base).length}
  for(const [name,value] of Object.entries({model:memory,rows,summary}))write(dir,name,value,verify)
  console.log(JSON.stringify({key,best}))
  return summary
}
if(import.meta.main)run(process.argv[2],Number(process.argv[3]),process.argv.includes('--extend'),process.argv.includes('--verify'))
