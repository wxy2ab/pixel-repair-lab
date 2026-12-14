// Frozen campaign evaluation. No training, checkpoint selection, replay of
// lost maps or rolled-back commands. One independent start per controller.
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {once} from 'node:events'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {M} from './mistvale-v4-runtime.mjs'
await import('../games/mistvale/v4-weights.js')
await import('../games/mistvale/v4-fog-weights.js')
const seed=9142026,difficulty=1,chapters=12
const stability=process.argv.includes('--stability'),extraSeeds=[31415926,27182818]
const regression=process.argv.includes('--public-hints')
if(regression&&stability)throw Error('Choose one evaluation')
if(!regression)await import('../training/mistvale/q-v4/frozen-view.js')
const suites=['classic','tide','grove','forge','sky','dusk']
const policies=['ordinary','super','v4']
const orders={style:'balanced',focus:0,heroMode:'assist'}
const enhanced={...orders,super:true}
const workers=Number(process.argv[2]??12),verify=process.argv.includes('--verify')
if(!Number.isInteger(workers)||workers<1||workers>14)throw Error('Use 1–14 workers')
if(verify===process.argv.includes('--write'))throw Error('Choose --write or --verify')
if(!M.v4Model||!M.v4Turn||!M.superPlan)throw Error('Missing evaluation policy')
const digest=()=>createHash('sha256').update(JSON.stringify([M.v4Model,M.v4Fog])).digest('hex')
const modelSHA256=digest()
const policyHash=()=>{
  const hash=createHash('sha256')
  for(const name of ['engine','v4-command','v4-policy','v4-weights','v4-fog-weights']){
    hash.update(readFileSync(new URL('../games/mistvale/'+name+'.js',import.meta.url),'utf8').replaceAll('\r\n','\n'))
  }
  return hash.digest('hex')
}
const policySHA256=policyHash()
const round=x=>Math.round(1e6*x)/1e6

function start(suite,chapter,party,bag,stream=seed){
  const args=[chapter-1,difficulty,stream,party,bag]
  if(suite==='classic')return M.startClassic(...args)
  if(suite==='tide')return M.startTide(...args)
  return M.startBook(suite,...args)
}

function play(s,policy){
  const map=M.mapOf(s),ids=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  let commands=0,steps=0,casualties=0,driver
  const decisions=[]
  const fail=(message,action)=>{
    throw Error(message+' '+JSON.stringify({policy,suite:s.campaign??'classic',chapter:s.chapter+1,
      round:s.round,side:s.side,action}))
  }
  if(!M.valid(s)||s.phase!=='playing'||s.side||s.round!==1)fail('Invalid opening')
  while(s.phase==='playing'){
    const {round:turn,side}=s
    if(!steps&&!side&&policy==='v4'){
      driver=M.v4Turn(s)
      if(!driver?.next)fail('Missing V4 turn')
      decisions.push([driver.index,driver.variant,driver.samples,driver.commands])
    }
    const action=side?M.ai(s):driver?driver.next(s):M.ai(s,policy==='super'?enhanced:orders)
    if(!action||++steps>6*s.units.length+150)fail('Controller stalled',action)
    const events=M.act(s,action)
    if(!events)fail('Illegal command',action)
    if(!M.valid(s))fail('Invalid save',action)
    commands++
    for(const e of events)if(e.kind==='death'&&ids.delete(e.id))casualties++
    for(const u of s.units)if(!u.side)ids.add(u.id)
    if(s.round!==turn||s.side!==side){steps=0;driver=null}
  }
  if(!['won','lost'].includes(s.phase))fail('Invalid result')
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  const hp=lord?Math.min(1,lord.hp/M.stats(lord).hp):0,won=s.phase==='won'
  // Same criteria as q-v3. Count replacement troops and use the unrounded
  // health fraction for grading, including the exact 75% boundary.
  const decisive=won&&s.round*5<=map.limit*2&&casualties<=1&&hp>=.75
  return {won,decisive,reason:s.reason,rounds:s.round,casualties,lordHP:round(hp),
    commands,progress:M.progress(s),...(decisions.length?{decisions}:{})}
}

function chapterInfo(s){
  const map=M.mapOf(s)
  return {chapter:s.chapter+1,title:map.title,mission:map.mission,limit:map.limit}
}
function independent(suite,chapter){
  const initial=start(suite,chapter),row={suite,...chapterInfo(initial)}
  for(const name of policies)row[name]=play(structuredClone(initial),name)
  return row
}

// Same carry order as simulate-mistvale.mjs. The engine carries the lord,
// adds up to two surviving veterans and recovers all equipped items.
function route(suite){
  const games=[]
  let party=[],bag
  for(let chapter=1;chapter<=chapters;chapter++){
    const s=start(suite,chapter,party,bag)
    const row={...chapterInfo(s),...play(s,'v4')}
    games.push(row)
    if(!row.won||chapter===chapters)break
    const ids=s.units.filter(u=>!u.side&&u.type!=='leader')
      .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp)
      .slice(0,2).map(u=>u.id)
    party=M.veterans(s,ids)
    bag=M.carryItems(s)
    row.carry={ids,party:party.map(({type,branch,xp})=>({type,branch,xp})),bag:{...bag}}
  }
  const won=games.at(-1).won
  return {suite,won,cleared:games.length-Number(!won),stoppedAt:won?null:games.length,games}
}

function summarize(rows){
  const n=rows.length,scores={},pairs={}
  for(const name of policies){
    const all=rows.map(r=>r[name]),wins=all.filter(g=>g.won)
    const mean=(list,key)=>list.length?round(list.reduce((v,g)=>v+g[key],0)/list.length):null
    const total=all.reduce((v,g)=>v+g.casualties,0)
    scores[name]={wins:wins.length,losses:n-wins.length,winPct:round(100*wins.length/n),
      decisive:wins.filter(g=>g.decisive).length,timeouts:all.filter(g=>g.reason==='timeout').length,
      meanTurns:mean(all,'rounds'),meanWinTurns:mean(wins,'rounds'),casualties:total,
      meanCasualties:mean(all,'casualties'),meanWinCasualties:mean(wins,'casualties')}
    if(name==='v4')continue
    const gain=rows.filter(r=>r.v4.won&&!r[name].won).length
    const loss=rows.filter(r=>!r.v4.won&&r[name].won).length
    pairs['v4-vs-'+name]={gain,loss,unchanged:n-gain-loss,net:gain-loss,netPct:round(100*(gain-loss)/n)}
  }
  return {n,scores,pairs}
}

function assertSamePolicy(data){
  if(data.modelSHA256!==modelSHA256||policyHash()!==data.policySHA256||data.difficulty!==difficulty)
    throw Error('Test policy or difficulty changed')
}
function assertSameChapter(a,b){
  if(a.suite!==b.suite||a.chapter!==b.chapter||a.limit!==b.limit)throw Error('Unpaired chapter')
}

async function batch(jobs){
  const count=Math.min(workers,jobs.length),rows=[]
  await Promise.all(Array.from({length:count},async(_,id)=>{
    const tasks=jobs.filter((_,i)=>i%count===id)
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:{tasks,modelSHA256,policySHA256}})
    w.on('message',row=>rows.push(row))
    const [code]=await once(w,'exit')
    if(code)throw Error('Evaluation worker failed')
  }))
  if(rows.length!==jobs.length)throw Error('Missing evaluation records')
  return rows.sort((a,b)=>suites.indexOf(a.suite)-suites.indexOf(b.suite)||(a.chapter??0)-(b.chapter??0))
}

if(isMainThread&&regression){
  // Report the public clue adapter check separately. Never replace the
  // primary results or select a controller based on this replay.
  const dir=new URL('../training/mistvale/q-v4/',import.meta.url)
  const main=JSON.parse(readFileSync(new URL('benchmark.json',dir)))
  assertSamePolicy(main)
  const affected=main.rows.filter(({suite,chapter})=>{
    const s=start(suite,chapter)
    return M.bookOf(s)?.copyHints?.(s,{})===true
  })
  if(!affected.length)throw Error('No clue interfaces found')
  const changed=[...new Set(affected.map(r=>r.suite))]
  const jobs=[...changed.map(suite=>({suite})),...main.rows.map(({suite,chapter})=>({suite,chapter,stream:seed})),
    ...affected.flatMap(({suite,chapter})=>extraSeeds.map(stream=>({suite,chapter,stream})))]
  const records=await batch(jobs),routes=records.filter(r=>r.games),rows=records.filter(r=>r.v4)
  rows.sort((a,b)=>a.stream-b.stream)
  const rerun=rows.filter(r=>r.stream===seed)
  for(const [i,item] of rerun.entries()){
    const prior=main.rows[i]
    assertSameChapter(prior,item)
    if(!affected.includes(prior)&&JSON.stringify(prior.v4)!==JSON.stringify(item.v4))
      throw Error('Unexpected change outside the public clue interface')
  }
  const scores={wins:rerun.filter(r=>r.v4.won).length,decisive:rerun.filter(r=>r.v4.decisive).length}
  const file=new URL('public-hints.json',dir)
  const body=JSON.stringify({modelSHA256,policySHA256,difficulty,scores,routes,rows},null,2)+'\n'
  if(verify){
    if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==body)throw Error('Public hints mismatch')
  }else writeFileSync(file,body)
  console.log('Regression',scores,routes.map(r=>[r.suite,r.cleared]))
}else if(isMainThread&&stability){
  // Secondary first attempts only. Never replace any of the primary scores
  // with the best outcome over random draws.
  const dir=new URL('../training/mistvale/q-v4/',import.meta.url)
  const main=JSON.parse(readFileSync(new URL('benchmark.json',dir)))
  assertSamePolicy(main)
  const trials=[]
  for(const stream of extraSeeds){
    const rows=await batch(suites.flatMap((suite,k)=>Array.from({length:chapters},(_,i)=>
      ({suite,chapter:1+(i+5*k)%chapters,stream}))))
    trials.push({seed:stream,wins:rows.filter(r=>r.v4.won).length,
      decisive:rows.filter(r=>r.v4.decisive).length,rows})
  }
  const all=[main.rows,...trials.map(t=>t.rows)]
  const tally=field=>all[0].map((r,i)=>all.reduce((v,rows)=>{
    assertSameChapter(r,rows[i])
    return v+Number(rows[i].v4[field])
  },0))
  const wins=tally('won'),margins=tally('decisive')
  const sum=xs=>xs.reduce((n,v)=>n+v,0)
  const scores={attempts:wins.length*all.length,wins:sum(wins),decisive:sum(margins),
    alwaysWon:wins.filter(n=>n===all.length).length,alwaysDecisive:margins.filter(n=>n===all.length).length,
    neverWon:wins.filter(n=>n===0).length}
  const output={primary:seed,difficulty,modelSHA256,policySHA256,scores,trials}
  assertSamePolicy(output)
  const file=new URL('stability.json',dir),body=JSON.stringify(output,null,2)+'\n'
  if(verify){
    if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==body)throw Error('Stability mismatch')
  }else writeFileSync(file,body)
  console.log(scores)
}else if(isMainThread){
  // Offset each book to distribute longer, later chapters across workers.
  const jobs=suites.flatMap((suite,k)=>Array.from({length:chapters},(_,i)=>
    ({suite,chapter:1+(i+5*k)%chapters})))
  const rows=await batch(jobs)
  const routes=await batch(suites.map(suite=>({suite})))
  const groups={}
  for(const suite of suites){
    const maps=rows.filter(r=>r.suite===suite)
    if(maps.length!==chapters||maps.some((r,i)=>r.chapter!==i+1))throw Error('Invalid book '+suite)
    // Chapter one has no inherited party. Running it in a different worker
    // must still give the same result before carryover can affect a route.
    const opener=routes.find(r=>r.suite===suite)?.games[0]
    if(!opener||['won','reason','rounds','casualties','commands','lordHP'].some(k=>opener[k]!==maps[0].v4[k]))
      throw Error('Inconsistent route opening '+suite)
    groups[suite]=summarize(maps)
  }
  if(policyHash()!==policySHA256)throw Error('Policy changed during evaluation')
  const result={seed,difficulty,orders,modelSHA256,policySHA256,...summarize(rows),groups,rows,routes}
  const dir=new URL('../training/mistvale/q-v4/',import.meta.url)
  const file=new URL('benchmark.json',dir),body=JSON.stringify(result,null,2)+'\n'
  if(verify){
    if(readFileSync(file,'utf8').replaceAll('\r\n','\n')!==body)throw Error('Benchmark mismatch')
  }else{
    mkdirSync(dir,{recursive:true})
    writeFileSync(file,body)
  }
  console.log(result.scores,result.pairs,routes.map(({suite,cleared,stoppedAt})=>({suite,cleared,stoppedAt})))
}else{
  if(modelSHA256!==workerData.modelSHA256||policySHA256!==workerData.policySHA256)throw Error('Weights changed during evaluation')
  for(const {suite,chapter,stream} of workerData.tasks){
    if(regression&&!chapter)parentPort.postMessage(route(suite))
    else if(stability||regression){
      const s=start(suite,chapter,undefined,undefined,stream)
      parentPort.postMessage({suite,...chapterInfo(s),...(regression?{stream}:{}),v4:play(s,'v4')})
    }else parentPort.postMessage(chapter?independent(suite,chapter):route(suite))
  }
  if(digest()!==modelSHA256)throw Error('Evaluation mutated the model')
}
