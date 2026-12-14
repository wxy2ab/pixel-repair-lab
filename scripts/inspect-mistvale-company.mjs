// Debug only. The archived search and first-try policy are intentionally separate.
import {parseArgs} from 'node:util'
import {M,read,game,qMap,round,companyJobs} from './mistvale-company-runtime.mjs'
await import('../games/mistvale/q-company-model.js')
await import('../games/mistvale/q-company-weights.js')
const {values,positionals}=parseArgs({allowPositionals:true,options:{
  retries:{type:'boolean'},json:{type:'boolean'}
}})
const index=Number(positionals[0]??(values.retries?11000:77000))
if(positionals.length>1)throw Error('Use one map index')
const initial=qMap(index)
let detail
if(values.retries){
  const jobs=companyJobs('refine')
  const job=jobs.find(j=>j.index===index&&j.part!=='check')
  if(!job)throw Error('Not a training map. Use a training index such as 11000.')
  const row=read(job.file),best=row.trials[row.best]
  const replay=game(initial,s=>best.moves[s.round-1],true,false)
  if(replay.score!==best.score||replay.commands!==best.commands||replay.casualties!==best.casualties)
    throw Error('Archived replay mismatch')
  detail={index,seed:initial.config.seed,bestAttempt:row.best+1,attempts:row.trials.map((t,i)=>({
    attempt:i+1,bestSoFar:t.best+1,outcome:t.decisive?'decisive':t.won?'won':t.reason,
    turns:t.moves.length,score:t.score,casualties:t.casualties,lordHP:t.lordHP,
    moves:t.moves.map(a=>M.companyNames[a])
  }))}
}else{
  const trace=[]
  const result=game(initial,s=>{
    const choice=M.companyTurn(s)
    trace.push({turn:s.round,choice:choice.plan.name,
      values:Object.fromEntries(choice.values.map((q,i)=>[M.companyNames[i],round(q)]))})
    return choice.index
  })
  detail={index,seed:initial.config.seed,...result,trace}
}
if(values.json)console.log(JSON.stringify(detail,null,2))
else if(detail.attempts){
  console.log('Archived training on map',index,'best attempt',detail.bestAttempt)
  for(const a of detail.attempts)console.log(a.attempt===detail.bestAttempt?'*':' ',a.attempt,
    a.outcome,'score',a.score,'rounds',a.turns,'losses',a.casualties,'leader HP',a.lordHP,a.moves.join('/'))
}else{
  console.log('First try on map',index,'score',detail.score,'losses',detail.casualties,'decisive',detail.decisive)
  for(const t of detail.trace)console.log(t.turn,t.choice,JSON.stringify(t.values))
}
