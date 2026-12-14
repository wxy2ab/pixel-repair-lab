// Recount the complete retries and paired first attempts without re-running AI.
import {readFileSync} from 'node:fs'
import {dir,read,round,save,M,companyJobs} from './mistvale-company-runtime.mjs'
import {prepare,diagnostics} from './mistvale-company-fit.mjs'
const report=f=>JSON.parse(readFileSync(new URL(f+'.json',dir)))
const training=new Set(),held=new Set()
const check=index=>{
  if(held.has(index)||training.has(index))throw Error('Overlapping splits '+index)
  held.add(index)
}
const sets={}
for(const stage of ['initial','refine']){
  const rows=[]
  const jobs=companyJobs(stage)
  for(const job of jobs){
    const r=read(job.file)
    if(r.index!==job.index)throw Error('Invalid map')
    if(job.part==='dev'||job.part==='check')check(r.index)
    else{
      if(held.has(r.index))throw Error('Already in development split')
      training.add(r.index)
      rows.push(r)
    }
  }
  const data=prepare(rows)
  const summary=diagnostics(rows)
  if(JSON.stringify(summary)!==JSON.stringify(report(stage==='refine'?'refined-fit':'initial-fit').train))throw Error('Different training data')
  if(stage==='refine'){
    for(const row of rows){
      let best=0
      for(const [i,t] of row.trials.entries()){
        if(t.score>row.trials[best].score)best=i
        if(t.best!==best)throw Error('Incumbent mismatch')
        if(t.decisive&&(!t.won||t.casualties>1||t.lordHP<.75))throw Error('Decisive result')
      }
      if(best!==row.best)throw Error('Wrong best score')
    }
    const count=f=>rows.filter(r=>f(r.trials[0],r.trials[r.best],r)).length
    Object.assign(summary,{
      minAttempts:Math.min(...rows.map(r=>r.trials.length)),maxAttempts:Math.max(...rows.map(r=>r.trials.length)),
      firstDecisive:count(t=>t.decisive),bestDecisive:count((a,b)=>b.decisive),
      wonThenDecisive:count((a,b)=>a.won&&!a.decisive&&b.decisive),
      wonThenBetter:count((a,b)=>a.won&&b.score>a.score),
      localGain:count((a,b,r)=>r.trials.length>3&&r.best===r.trials.length-1&&
        r.trials[r.trials.at(-2).best].moves[0]===b.moves[0]),
      comparisons:data.groups.reduce((n,g)=>n+g.preferences.length,0),
    })
  }
  sets[stage]=summary
}
const {test,select,winner,fixed}=report('benchmark')
for(const part of [select,test]){
  for(const j of part.jobs)for(let i=0;i<j.count;i++)check(j.base+i)
}
const rows=test.jobs.flatMap(j=>read(j.file))
const openings=M.companyNames.map(()=>0),actions=openings.slice()
for(const [i,row] of rows.entries()){
  if(row.index!==77000+i)throw Error('Wrong test index')
  const {moves,trace}=row.model
  if(moves.length!==trace.length||row.ordinary.moves.some(k=>k!==0)||
    row.fixed.moves.some(k=>M.companyNames[k]!==fixed))throw Error('Wrong baseline')
  openings[moves[0]]++
  for(const [j,t] of trace.entries()){
    if(t.a!==moves[j]||t.values.length!==actions.length||t.q!==t.values[t.a]||
      Math.max(...t.values)!==t.q||t.values.some(v=>!Number.isFinite(v)||Math.abs(v)>1))throw Error('Bad prediction')
    actions[t.a]++
  }
}
const comparisons={}
for(const name of ['ordinary','fixed']){
  const differences=rows.map(r=>Number(r.model.won)-Number(r[name].won))
  const gains=differences.filter(d=>d===1).length,losses=differences.filter(d=>d===-1).length
  const n=rows.length,mean=(gains-losses)/n
  const error=1.96*Math.sqrt((gains+losses-n*mean*mean)/(n*(n-1)))
  comparisons[name]={gains,losses,delta:round(mean*100),approx95:[round((mean-error)*100),round((mean+error)*100)],
    extraDecisive:rows.reduce((n,r)=>n+Number(r.model.decisive)-Number(r[name].decisive),0)}
}
const result={...sets,uniqueTrainingMaps:training.size,winner,fixed,openings,actions,comparisons,scores:test.scores}
save('audit.json',result)
console.log(JSON.stringify(result,null,2))
