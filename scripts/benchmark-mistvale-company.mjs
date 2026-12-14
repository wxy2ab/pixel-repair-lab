// Select the network and the fixed challenger before starting any held-out
// games. Each policy plays exactly once on a fresh clone of the same board.
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {M,dir,read,save,qMap,game,parallel,round} from './mistvale-company-runtime.mjs'
import {save as writeText} from './mistvale-ehp-runtime.mjs'
await import('../games/mistvale/q-company-model.js')
const weights=new URL('../games/mistvale/q-company-weights.js',import.meta.url)
const workers=Number(process.argv[2]??12)
if(process.argv.includes('--write')===process.argv.includes('--verify'))throw Error('Choose --write or --verify')
const splits={select:[55000,72],test:[77000,256]}
const policies={select:['refined','initial','siege','swift','ordinary'],test:['model','ordinary','fixed']}
const modes={ordinary:0,swift:2,siege:4}
if(M.companyNames.length!==6||Object.entries(modes).some(([k,i])=>M.companyNames[i]!==k))
  throw Error('Company order changed')

function trial(initial,name){
  const mode=modes[name]
  if(mode!==undefined){
    const g=game(initial,()=>mode)
    return {...g,turns:g.moves.length}
  }
  const model={initial:M.companyInitial,refined:M.companyRefined,model:M.companyModel}[name]
  if(!model)throw Error('Missing model '+name)
  const trace=[]
  const g=game(initial,s=>{
    const choice=M.companyChoice(M.companyState(s),model)
    if(!choice||choice.values.length!==6||choice.values[choice.index]!==choice.q||
      Math.max(...choice.values)!==choice.q)throw Error('Invalid company decision')
    trace.push({a:choice.index,q:choice.q,values:choice.values})
    return choice.index
  })
  return {...g,turns:g.moves.length,trace}
}

function match(index,part,fixed){
  const initial=qMap(index),c=initial.config
  const row={index,seed:c.seed,mode:c.mode,race:c.race,size:c.size,difficulty:c.difficulty,
    sides:c.sides,victory:c.victory,richness:c.richness,project:c.project,frontier:c.frontier,
    capped:!!c.townLimits}
  for(const name of policies[part]){
    try{row[name]=trial(initial,name==='fixed'?fixed:name)}
    catch(error){throw Error('Map '+index+' policy '+name,{cause:error})}
  }
  return row
}

function summarize(rows,names){
  const n=rows.length,scores={},pairs={}
  const pct=count=>round(100*count/n)
  for(const [i,name] of names.entries()){
    const games=rows.map(row=>row[name]),wins=games.filter(g=>g.won)
    const mean=(gs,key)=>gs.length?round(gs.reduce((sum,g)=>sum+g[key],0)/gs.length):null
    // The simulator scores individual games to six decimals. Accumulate in
    // integer units so the tie break is independent of summation error.
    const total=games.reduce((sum,g)=>sum+Math.round(g.score*1e6),0)
    scores[name]={wins:wins.length,losses:n-wins.length,winPct:pct(wins.length),
      decisive:wins.filter(g=>g.decisive).length,
      timeouts:games.filter(g=>g.reason==='timeout').length,
      meanScore:total/1e6/n,meanTurns:mean(games,'turns'),meanWinTurns:mean(wins,'turns'),
      meanCasualties:mean(games,'casualties'),meanWinCasualties:mean(wins,'casualties')}
    for(const other of names.slice(i+1)){
      const gain=rows.filter(r=>r[name].won&&!r[other].won).length
      const loss=rows.filter(r=>!r[name].won&&r[other].won).length
      pairs[name+'-vs-'+other]={gain,loss,unchanged:n-gain-loss,net:gain-loss,netPct:pct(gain-loss)}
    }
  }
  return {n,scores,pairs}
}

async function evaluate(part,fixed){
  const [base,count]=splits[part],jobs=[]
  for(let i=0;i<count;i+=4)jobs.push({part,base:base+i,count:4,...(fixed?{fixed}:{}),
    file:part+'-'+String(i/4).padStart(3,'0')+'.json.gz'})
  await parallel(new URL(import.meta.url),jobs,workers)
  const rows=jobs.flatMap(job=>read(job.file))
  if(rows.length!==count||rows.some((r,i)=>r.index!==base+i))throw Error('Incomplete '+part)
  const summary=group=>summarize(group,policies[part])
  const result={jobs,...summary(rows)}
  if(part==='test'){
    result.groups={}
    for(const key of ['mode','size','difficulty','race','sides','victory','richness','project','frontier','capped']){
      const groups={}
      for(const value of new Set(rows.map(r=>r[key])))
        groups[value]=summary(rows.filter(r=>r[key]===value))
      result.groups[key]=groups
    }
  }
  return result
}

function choose(scores,a,b){
  const left=scores[a],right=scores[b]
  if(left.wins!==right.wins)return left.wins>right.wins?a:b
  if(left.decisive!==right.decisive)return left.decisive>right.decisive?a:b
  return left.meanScore>=right.meanScore?a:b
}

if(isMainThread||workerData[0]?.part==='select'){
  await import(new URL('initial.js',dir))
  await import(new URL('refined.js',dir))
}else if(workerData.length)await import(weights)

if(isMainThread){
  const select=await evaluate('select')
  const winner=choose(select.scores,'initial','refined')
  const fixed=choose(select.scores,'swift','siege')
  const model=winner==='initial'?M.companyInitial:M.companyRefined
  writeText(weights,';globalThis.MV.companyModel='+JSON.stringify(model)+'\n')
  console.log('Selected',winner,fixed,select.scores)
  const test=await evaluate('test',fixed)
  save('benchmark.json',{winner,fixed,actions:M.companyNames,select,test})
  console.log('Held out',test.scores,test.pairs)
}else for(const {part,base,count,file,fixed} of workerData){
  const rows=Array.from({length:count},(_,i)=>match(base+i,part,fixed))
  save(file,rows)
  parentPort.postMessage({size:rows.length})
}
