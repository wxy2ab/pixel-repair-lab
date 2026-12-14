// Select a checkpoint on complete games, then run the published weights on
// disjoint boards. Every controller gets the same map, rolls and enemy schedule.
import {readFileSync,writeFileSync} from 'node:fs'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {dir,M,qMap,indices,draw,step,splits,parallel,save,read,gamma,round,full} from './mistvale-q-runtime.mjs'
await import('../games/mistvale/q-policy.js')
const weightsFile=full?'q-full-weights.js':'q-weights.js'
const weights=new URL('../games/mistvale/'+weightsFile,import.meta.url)
const modelKey=full?'qFullModel':'qModel'
const workers=Number(process.argv[2]??8)
const verify=process.argv.includes('--verify')
if(verify===process.argv.includes('--write'))throw Error('Choose --write or --verify')
const policies={select:['refined','initial'],
  test:full?['model','ordinary','random']:['model','guard','balance','random','ordinary']}
const ordinaryOrders={style:'balanced',focus:0,heroMode:'assist'}

function ordinary(s){
  const start=s.round
  for(let commands=0;s.phase==='playing'&&!s.side&&s.round===start;commands++){
    const a=M.ai(s,ordinaryOrders)
    if(commands>=150||!a||!M.act(s,a))throw Error('Invalid ordinary command '+JSON.stringify(a))
  }
}

function play(initial,index,name,model){
  const s=structuredClone(initial),trace=[]
  const {limit}=M.mapOf(s)
  let turns=0,result=0
  while(!result){
    if(++turns>limit)throw Error('Turn limit exceeded')
    let plan=ordinary
    if(name!=='ordinary'){
      const o=M.qObserve(s,full)
      if(!o)throw Error('Unsupported Q state')
      if(name==='random'||name==='balance'||name==='guard'){
        const ids=indices(o.mask)
        const a=name==='balance'?0:name==='guard'?3:ids[draw(index,s.round,73)%ids.length]
        if(!ids.includes(a))throw Error('Invalid baseline plan')
        trace.push({a,mask:o.mask})
        plan=o.plans[a]
      }else{
        const choice=M.qBest(o,model)
        if(!model||!choice?.plan||!(o.mask&(1<<choice.index))||!Number.isFinite(choice.q))
          throw Error('Invalid Q decision')
        // Preserve the legal alternatives and their unshaped Q values.
        const values=choice.values.map(v=>v===null?null:round(v))
        trace.push({a:choice.index,mask:o.mask,q:round(choice.q),values})
        plan=choice.plan
      }
    }
    result=step(s,plan,index)
  }
  if(!['won','lost'].includes(s.phase)||!M.valid(s))throw Error('Invalid final state')
  return {won:result===1,reason:s.reason,turns,discounted:result*gamma**(turns-1),trace}
}

function match(index,part){
  const initial=qMap(index),c=initial.config
  const row={index,seed:c.seed,size:c.size,race:c.race,difficulty:c.difficulty,sides:c.sides,
    mode:c.mode,victory:c.victory,project:c.project,frontier:c.frontier,capped:!!c.townLimits}
  const models={initial:M.qInitial,refined:M.qRefined,model:M[modelKey]}
  for(const name of policies[part]){
    try{row[name]=play(initial,index,name,models[name])}
    catch(error){throw Error('Map '+index+' policy '+name,{cause:error})}
  }
  return row
}

function summarize(rows,names){
  const n=rows.length,scores={},pairs={}
  const [primary,...others]=names
  for(const name of names){
    const games=rows.map(row=>row[name])
    const mean=fn=>games.reduce((sum,g)=>sum+fn(g),0)/n
    const wins=games.filter(g=>g.won).length
    scores[name]={wins,losses:n-wins,winPct:round(100*wins/n),
      timeouts:games.filter(g=>g.reason==='timeout').length,
      meanTurns:round(mean(g=>g.turns)),meanReturn:mean(g=>g.discounted)}
    if(games[0].trace[0]?.q!==undefined){
      scores[name].meanOpeningQ=round(mean(g=>g.trace[0].q))
      scores[name].openingRMSE=round(Math.sqrt(mean(g=>(g.trace[0].q-g.discounted)**2)))
    }
  }
  for(const other of others){
    const gain=rows.filter(r=>r[primary].won&&!r[other].won).length
    const loss=rows.filter(r=>!r[primary].won&&r[other].won).length
    pairs[primary+'-vs-'+other]={gain,loss,unchanged:n-gain-loss,net:gain-loss,netPct:round(100*(gain-loss)/n)}
  }
  return {n,scores,pairs}
}

async function evaluate(part){
  const [base,count]=splits[part],jobs=[]
  const size=full?4:16
  for(let i=0;i<count;i+=size)jobs.push({part,base:base+i,count:Math.min(size,count-i),
    file:part+'-'+String(jobs.length).padStart(3,'0')+'.jsonl.gz'})
  await parallel(new URL(import.meta.url),jobs,workers)
  const rows=jobs.flatMap(job=>read(job.file))
  if(rows.length!==count||rows.some((r,i)=>r.index!==base+i))throw Error('Incomplete '+part)
  const result={jobs,...summarize(rows,policies[part])}
  if(part==='test'){
    result.groups={}
    for(const key of ['mode','difficulty','size','race','sides','victory','project','frontier','capped']){
      const groups={}
      for(const value of new Set(rows.map(r=>r[key])))
        groups[value]=summarize(rows.filter(r=>r[key]===value),policies[part])
      result.groups[key]=groups
    }
  }
  return result
}

if(isMainThread||workerData[0]?.part==='select'){
  await import(new URL('initial.js',dir))
  await import(new URL('refined.js',dir))
}else if(workerData.length)await import(weights)

if(isMainThread){
  const select=await evaluate('select')
  const {initial,refined}=select.scores
  const winner=refined.wins>initial.wins||
    (refined.wins===initial.wins&&refined.meanReturn>initial.meanReturn)?'refined':'initial'
  const model=winner==='refined'?M.qRefined:M.qInitial
  const body=';globalThis.MV.'+modelKey+'='+JSON.stringify(full?{...model,full:true}:model)+'\n'
  if(verify){
    if(readFileSync(weights,'utf8').replaceAll('\r\n','\n')!==body)throw Error('Mismatch '+weightsFile)
  }else writeFileSync(weights,body)
  console.log('Selected',winner,select.scores,select.pairs)
  const test=await evaluate('test')
  save('benchmark.json',{gamma,actions:M.qPlanNames,ordinaryOrders,winner,select,test})
  console.log('Held out',test.scores,test.pairs)
}else for(const {part,base,count,file} of workerData){
  const rows=Array.from({length:count},(_,j)=>match(base+j,part))
  save(file,rows,true)
  parentPort.postMessage({size:rows.length})
}
