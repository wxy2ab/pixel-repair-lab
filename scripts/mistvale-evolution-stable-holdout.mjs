// Compare the starting and final policies on four more combat streams per
// board. Keep these outcomes out of every generation of the rescue search.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir} from './mistvale-evolution-rank-games.mjs'
import {run,play} from './mistvale-evolution-stable-search.mjs'

const streams=[61,62,63,64]
export async function evaluate({threads=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=8)
  const until=4,folder=join(dir,'stable','holdout-'+until)
  const release=verify?()=>{}:lock(folder)
  try{
    const {parent,boards}=await run({until,threads,verify:true})
    const jobs=[],schedule=[]
    for(const {id,proof,job,initial,program,paths} of boards)for(const stream of streams){
      const add=p=>jobs.push({proof,job:job(p,stream),cost:paths[0].actions})-1
      const first=add(initial),last=digest(program)===digest(initial)?first:add(program)
      schedule.push({id,stream,first,last})
    }
    const plan={until,parent,streams,schedule,jobs:jobs.map(t=>t.job)}
    const locked=verify||existsSync(join(folder,'summary.json'))
    write(folder,'plan',plan,locked)
    const rows=await play(jobs,'holdout',{threads,verify:locked})
    const pairs=schedule.map(t=>{
      const a=rows[t.first],b=rows[t.last]
      assert.equal(a.combat,b.combat)
      for(const g of [a,b]){
        assert.equal(g.stream,t.stream)
        assert.equal(g.stage+'-'+g.i,t.id)
        assert.equal(g.seat,a.seat)
      }
      return {...t,before:a.win,after:b.win}
    })
    const count=(p,test)=>p.filter(test).length
    const score=p=>({games:p.length,before:count(p,t=>t.before),after:count(p,t=>t.after),
      gained:count(p,t=>!t.before&&t.after),lost:count(p,t=>t.before&&!t.after)})
    const summary={key:digest(plan),unique:rows.length,...score(pairs),
      byMap:Object.fromEntries([...Map.groupBy(pairs,t=>t.id)].map(([id,p])=>[id,score(p)]))}
    write(folder,'summary',{...summary,pairs,rows:rows.map(({events,...g})=>g)},verify)
    console.log(JSON.stringify(summary))
    return summary
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await evaluate(v)
}
