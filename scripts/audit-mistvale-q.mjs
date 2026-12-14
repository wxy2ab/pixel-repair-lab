// Recount the held-out games without rolling another die or fitting a model.
// One observation for each confidence interval is one paired map.
import {readFileSync} from 'node:fs'
import {M,dir,read,round,save,splits,gamma,full} from './mistvale-q-runtime.mjs'
const json=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)))
const {select,test,winner}=json('benchmark')
const used=new Set()
for(const {jobs} of [json('initial'),json('refine'),select,test]){
  for(const {part,base,count} of jobs){
    const [start,n]=splits[part]
    if(base<start||base+count>start+n)throw Error('Out of bounds '+part)
    for(let i=base;i<base+count;i++){
      if(used.has(i))throw Error('Overlapping splits')
      used.add(i)
    }
  }
}
if(used.size!==Object.values(splits).reduce((n,r)=>n+r[1],0))throw Error('Incomplete coverage')
const rows=test.jobs.flatMap(j=>read(j.file))
const n=rows.length
const choices=()=>Object.fromEntries(M.qPlanNames.map(k=>[k,0]))
const opening=choices(),all=choices()
let switched=0,outOfBounds=0,turns=0
for(const {model:g} of rows){
  if(g.trace.length!==g.turns)throw Error('Trace length')
  if(g.trace.some(t=>t.a!==g.trace[0].a))switched++
  opening[M.qPlanNames[g.trace[0].a]]++
  for(const t of g.trace){
    if(t.values.length!==M.qPlanNames.length||t.values.some((v,i)=>Number.isFinite(v)!==!!(t.mask&(1<<i)))||
      t.values[t.a]!==t.q||Math.max(...t.values.filter(Number.isFinite))!==t.q)throw Error('Invalid trace')
    all[M.qPlanNames[t.a]]++
    outOfBounds+=Number(Math.abs(t.q)>1)
    turns++
  }
}
const groups={overall:rows,war:rows.filter(r=>r.mode==='war'),city:rows.filter(r=>r.mode==='city'),
  project:rows.filter(r=>r.project!=='off'),threeSide:rows.filter(r=>r.sides===3)}
const results={}
for(const [key,maps] of Object.entries(groups)){
  const size=maps.length,totals={}
  for(const policy of Object.keys(test.scores)){
    let wins=0,timeouts=0,sum=0,sq=0
    for(const row of maps){
      const g=row[policy],d=Number(row.model.won)-Number(g.won)
      if(g.discounted!==(g.won?1:-1)*gamma**(g.turns-1))throw Error('Bad discounted return')
      wins+=Number(g.won)
      timeouts+=Number(g.reason==='timeout')
      sum+=d
      sq+=d*d
    }
    const delta=sum/size,se=Math.sqrt(Math.max(0,sq-sum*delta)/(size*(size-1)))
    totals[policy]={wins,timeouts,pct:round(100*wins/size)}
    if(policy!=='model')totals[policy].modelMinusPolicyPct={
      mean:round(delta*100),low:round(100*(delta-1.96*se)),high:round(100*(delta+1.96*se))}
    if(key==='overall'&&wins!==test.scores[policy].wins)throw Error('Win count')
  }
  results[key]={n:size,totals}
}
// Quartiles of the original network estimates. These are signed discounted
// returns, not win probabilities. Include extrapolation outside [-1,1].
const sorted=rows.map(r=>r.model).sort((a,b)=>a.trace[0].q-b.trace[0].q)
const openingQ=Array.from({length:4},(_,i)=>{
  const games=sorted.slice(i*n/4,(i+1)*n/4)
  const avg=fn=>round(games.reduce((sum,g)=>sum+fn(g),0)/games.length)
  return {n:games.length,q:avg(g=>g.trace[0].q),realized:avg(g=>g.discounted),winPct:avg(g=>g.won?100:0)}
})
save('audit.json',{full,winner,turns,opening,all,switched,outOfBounds,openingQ,results})
console.log(winner,{turns,opening,all,switched,outOfBounds,openingQ},results.overall,results.project)
