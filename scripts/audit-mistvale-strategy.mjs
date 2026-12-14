// All score comparisons use previously unseen, still undecided states.
// Compare interventions only within a single map, never across seeds.
import {jobs,readJob} from './mistvale-strategy-samples.mjs'
import {dir,M} from './mistvale-strategy-runtime.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {deepStrictEqual} from 'node:assert'
const models=JSON.parse(readFileSync(new URL('calibration.json',dir))).models
const result={}
const set=jobs.filter(j=>j.split==='test').flatMap(readJob)
const round=x=>Math.round(x*10000)/10000
for(const [name,{w}] of Object.entries(models)){
  let correct=0,n=0,pairs=0,ordered=0,brier=0
  const value=t=>t.after.reduce((sum,v,j)=>sum+v*w[j]/100,0)
  for(const row of set){
    const trials=row.trials.filter(t=>Array.isArray(t.after))
    for(const a of trials){
      const z=value(a)
      n++;correct+=Number((z>=0)===!!a.won)
      brier+=(1/(1+Math.exp(-z))-a.won)**2
      if(a.won)for(const b of trials)if(!b.won){
        const margin=z-value(b)
        pairs++;ordered+=margin>0?1:margin===0?.5:0
      }
    }
  }
  result[name]={n,correct,accuracy:round(correct/n),pairs,ordered,pairAccuracy:round(ordered/pairs),brier:round(brier/n)}
}
result.coverage={positions:0,twoRounds:0,openings:0,terminals:0,commands:0,turns:0,cuts:0}
const c=result.coverage
const seen=new Set()
for(const job of jobs)for(const row of readJob(job)){
  if(seen.has(row.s.config.seed))throw Error('Repeated terrain seed')
  seen.add(row.s.config.seed)
  c.terminals+=row.trials.filter(t=>Number.isInteger(t.won)).length
  if(!row.stats)continue
  c.positions++
  c.twoRounds+=Number(row.depth===4)
  c.openings+=row.trials.length
  for(const k of ['commands','turns','cuts'])c[k]+=row.stats[k]
  // Re-enumerate the public plans without ever exposing the live streams.
  const safe=M.strategyFork(row.s,0)
  deepStrictEqual(JSON.parse(JSON.stringify(M.strategyShortlist(safe,6))),row.trials.map(t=>t.plan))
}
const file=new URL('audit.json',dir)
console.log(result)
if(process.argv.includes('--verify'))deepStrictEqual(result,JSON.parse(readFileSync(file)))
else writeFileSync(file,JSON.stringify(result,null,2)+'\n')
