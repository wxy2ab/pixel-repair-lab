// One attempt per chapter or route. No training, result selection or retries.
// node scripts/benchmark-mistvale-v5.mjs [workers] --write|--verify [--v6] [--legacy] [--routes]
// --v6 --regression runs only the independent chapters on the V5 seed.
// --paired gives the V5 independent baseline on the V6 seed.
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'

const args=process.argv.slice(2)
const workers=/^\d+$/.test(args[0])?Number(args.shift()):12
const verify=args.includes('--verify'),legacy=args.includes('--legacy'),routes=args.includes('--routes')
const v6=args.includes('--v6'),regression=args.includes('--regression')
const paired=args.includes('--paired')
if(paired&&(v6||legacy||routes||regression))throw Error('--paired is V5 independent only')
const policy=v6?'v6':'v5',controller=policy+'Turn'
if(!Number.isInteger(workers)||workers<1||workers>14)throw Error('Use 1–14 workers')
if(verify===args.includes('--write')||new Set(args).size!==args.length||
    args.some(a=>!['--write','--verify','--legacy','--routes','--v6','--regression','--paired'].includes(a)))
  throw Error('Choose --write or --verify with optional --v6, --legacy and --routes')
if(regression&&(!v6||legacy||routes))throw Error('--regression requires --v6 without --legacy or --routes')
const seed=legacy?9142026:paired||v6&&!regression?16180339:7540319,difficulty=1,chapters=12
const suites=['classic','tide','grove','forge','sky','dusk']
const prefix=v6?'v6-':''
const name=paired?'paired':prefix+(regression?'regression':routes?(legacy?'legacy-routes':'routes'):(legacy?'legacy':'benchmark'))
const round=n=>Math.round(n*1e6)/1e6
const source=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')

// Include the shared V4 machinery and the model scripts. Check before
// loading, in each worker, between games, and before publishing a report.
function policyHash(){
  const root=new URL('../games/mistvale/',import.meta.url)
  const hash=createHash('sha256').update(source(new URL('./mistvale-v5-runtime.mjs',import.meta.url)))
  if(v6)hash.update('\0mistvale-v6-runtime.mjs\0').update(source(new URL('./mistvale-v6-runtime.mjs',import.meta.url)))
  const modules=v6?/^v[456]-.*\.js$/:/^v[45]-.*\.js$/
  const files=readdirSync(root).filter(f=>modules.test(f)||f==='engine.js').sort()
  for(const f of files)hash.update('\0'+f+'\0').update(source(new URL(f,root)))
  return hash.digest('hex')
}
const policySHA256=policyHash()
const {M,dir}=await import(v6?'./mistvale-v6-runtime.mjs':'./mistvale-v5-runtime.mjs')
const file=new URL(name+'.json',dir),partial=new URL(name+'.json.partial',dir)
if(!M.v5Model||typeof M[controller]!=='function')throw Error('Missing '+policy+' policy or weights')
const digest=()=>createHash('sha256').update(JSON.stringify(M.v5Model)).digest('hex')
const modelSHA256=digest()
const header={seed,difficulty,modelSHA256,policySHA256}
function assertFrozen(){
  if(modelSHA256!==digest()||policySHA256!==policyHash()||
      !isMainThread&&(modelSHA256!==workerData.modelSHA256||policySHA256!==workerData.policySHA256))
    throw Error('The policy changed during evaluation. No report published.')
}
assertFrozen()

function start(suite,chapter,party,bag){
  const game=[chapter-1,difficulty,seed,party,bag]
  if(suite==='classic')return M.startClassic(...game)
  if(suite==='tide')return M.startTide(...game)
  return M.startBook(suite,...game)
}
function info(s){
  const map=M.mapOf(s)
  return {chapter:s.chapter+1,title:map.title,mission:map.mission,limit:map.limit}
}
function play(s){
  const ids=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  const map=M.mapOf(s),decisions=[]
  let commands=0,steps=0,casualties=0,driver
  function fail(message,action){
    throw Error(message+' '+JSON.stringify({suite:s.campaign??'classic',chapter:s.chapter+1,
      round:s.round,side:s.side,action}))
  }
  function snapshot(){
    const d=[driver.index,driver.variant,driver.samples,driver.commands]
    if(!d.every(n=>Number.isSafeInteger(n)&&n>=0))fail('Invalid decision',d)
    if(v6&&(driver.index>=6||driver.commands<driver.samples||
        ![0,1,2,10,11,12,13,14].includes(driver.variant)&&(driver.variant<20||driver.variant>29)))
      fail('Invalid V6 decision',d)
    return d
  }
  if(s.phase!=='playing'||s.side||s.round!==1||s.seed!==seed||M.difficultyOf(s)!==difficulty||
      !M.valid(s))fail('Invalid opening')
  while(s.phase==='playing'){
    const {round:turn,side}=s
    if(!side&&!driver){
      driver=M[controller](s)
      if(typeof driver?.next!=='function')fail('Missing '+policy+' turn')
      decisions.push(snapshot())
    }
    const action=side?M.ai(s):driver.next(s)
    // The last call, including a proposed end turn, may invoke a V6
    // defensive search. Retain its work in the same blue turn's record.
    if(v6&&!side)decisions[decisions.length-1]=snapshot()
    if(!action||++steps>6*s.units.length+150)fail('Controller stalled',action)
    const events=M.act(s,action)
    if(!events)fail('Illegal command',action)
    if(!M.valid(s))fail('Invalid save',action)
    commands++
    for(const e of events)if(e.kind==='death'&&ids.delete(e.id))casualties++
    for(const u of s.units)if(!u.side)ids.add(u.id)
    if(s.round!==turn||s.side!==side){steps=0;driver=null}
  }
  if(!['won','lost'].includes(s.phase)||!decisions.length)fail('Invalid result')
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  const hp=lord?Math.min(1,lord.hp/M.stats(lord).hp):0,won=s.phase==='won'
  // Same V4 boundary. Count newly recruited units too, and only round the
  // reported fraction after deciding whether the lord has at least 75% HP.
  const decisive=won&&s.round*5<=map.limit*2&&casualties<=1&&hp>=.75
  assertFrozen()
  return {won,decisive,reason:s.reason,rounds:s.round,casualties,lordHP:round(hp),
    commands,progress:M.progress(s),decisions}
}
function independent(suite,chapter){
  const s=start(suite,chapter)
  return {suite,...info(s),[policy]:play(s)}
}
function route(suite){
  let party=[],bag
  const games=[]
  for(let chapter=1;chapter<=chapters;chapter++){
    const s=start(suite,chapter,party,bag)
    const row={...info(s),...play(s)}
    games.push(row)
    if(row.won&&chapter<chapters){
      const ids=s.units.filter(u=>!u.side&&u.type!=='leader')
        .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp)
        .slice(0,2).map(u=>u.id)
      party=M.veterans(s,ids)
      bag=M.carryItems(s)
      row.carry={ids,party:party.map(({type,branch,xp})=>({type,branch,xp})),bag:{...bag}}
    }
    parentPort.postMessage({suite,game:row})
    if(!row.won)break
  }
  const won=games.at(-1).won
  return {suite,won,cleared:games.length-Number(!won),stoppedAt:won?null:games.length,games}
}

function summarize(games){
  const n=games.length,wins=games.filter(g=>g.won)
  const sum=(list,key)=>list.reduce((v,g)=>v+g[key],0)
  const mean=(list,key)=>list.length?round(sum(list,key)/list.length):null
  const score={wins:wins.length,losses:n-wins.length,winPct:round(100*wins.length/n),
    decisive:wins.filter(g=>g.decisive).length,timeouts:games.filter(g=>g.reason==='timeout').length,
    meanTurns:mean(games,'rounds'),meanWinTurns:mean(wins,'rounds'),casualties:sum(games,'casualties'),
    meanCasualties:mean(games,'casualties'),meanWinCasualties:mean(wins,'casualties')}
  return {n,scores:{[policy]:score}}
}
function report(rows){
  const games=[],groups={}
  for(const suite of suites){
    const selected=rows.filter(r=>r.suite===suite)
    const series=routes?selected[0]?.games:selected.map(r=>({...r[policy],chapter:r.chapter}))
    if(!series?.length||series.length>chapters||series.some((r,i)=>r.chapter!==i+1))
      throw Error('Invalid chapter sequence '+suite)
    if(routes){
      const [route]=selected,won=series.at(-1).won
      if(selected.length!==1||series.slice(0,-1).some(g=>!g.won||!g.carry)||
          won&&series.length!==chapters||route.won!==won||route.cleared!==series.length-Number(!won)||
          route.stoppedAt!==(won?null:series.length))throw Error('Invalid route '+suite)
    }else if(series.length!==chapters)throw Error('Missing independent chapters '+suite)
    groups[suite]=summarize(series)
    games.push(...series)
  }
  const result={...header,...summarize(games),groups}
  if(!routes)return {...result,rows}
  return {...result,completed:rows.filter(r=>r.won).length,cleared:result.scores[policy].wins,routes:rows}
}

// Only verification can open a companion report, and only after all play
// is over. No carry exists on chapter one, so both jobs must agree exactly.
function verifyOpeners(result){
  if(regression||paired)return
  const pair=routes?(legacy?'legacy':'benchmark'):(legacy?'legacy-routes':'routes')
  const other=new URL(prefix+pair+'.json',dir)
  if(!existsSync(other))return
  const companion=JSON.parse(source(other))
  if(Object.keys(header).some(k=>companion[k]!==header[k]))throw Error('Mismatched evaluations '+name+' / '+pair)
  const independent=routes?companion:result,series=routes?result:companion
  for(const suite of suites){
    const single=independent.rows.find(r=>r.suite===suite&&r.chapter===1)
    const first=series.routes.find(r=>r.suite===suite)?.games[0]
    if(!single||!first||first.chapter!==1||first.limit!==single.limit||
        Object.keys(single[policy]).some(k=>JSON.stringify(single[policy][k])!==JSON.stringify(first[k])))
      throw Error('Inconsistent campaign opening '+suite)
  }
}

// Assign the next untouched job to the first free worker. Completion order
// never determines report order. An interrupted run leaves a partial file
// for diagnosis only. No worker can read that file or skip a failed game.
async function run(){
  const jobs=routes?suites.map(suite=>({suite})):Array.from({length:chapters},(_,i)=>
    suites.map((suite,k)=>({suite,chapter:1+(i+5*k)%chapters}))).flat()
  const rows=Array(jobs.length),pool=[],played=[]
  let next=0
  if(!verify)mkdirSync(dir,{recursive:true})
  function progress(suite,game){
    played.push({suite,...game})
    console.log(name,played.length+'/'+(suites.length*chapters),suite,game.chapter,
      game.won?'won':'lost',game.rounds,game.reason)
    if(!verify)writeFileSync(partial,JSON.stringify({...header,incomplete:true,played})+'\n')
  }
  function launch(){
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:header})
    pool.push(w)
    let i
    function send(){
      i=next++
      w.postMessage(jobs[i]??null)
    }
    return new Promise((resolve,reject)=>{
      w.on('message',({row,suite,game})=>{
        try{
          const job=jobs[i]
          if(!job||job.suite!==(row?.suite??suite)||row&&job.chapter!==row.chapter)
            throw Error('Unexpected evaluation record')
          if(game)return progress(suite,game)
          rows[i]=row
          if(!routes)progress(row.suite,{chapter:row.chapter,...row[policy]})
          send()
        }catch(error){reject(error)}
      })
      w.once('error',reject)
      w.once('exit',code=>code||jobs[i]?reject(Error('Worker failed to finish')):resolve())
      send()
    })
  }
  try{
    await Promise.all(Array.from({length:Math.min(workers,jobs.length)},launch))
  }catch(error){
    await Promise.all(pool.map(w=>w.terminate()))
    throw error
  }
  rows.sort((a,b)=>suites.indexOf(a.suite)-suites.indexOf(b.suite)||(a.chapter??0)-(b.chapter??0))
  const result=report(rows)
  if(result.n!==played.length)throw Error('Missing evaluation records')
  assertFrozen()
  const body=JSON.stringify(result,null,2)+'\n'
  if(verify){
    if(source(file)!==body)throw Error(name+' mismatch')
    verifyOpeners(result)
  }else{
    writeFileSync(partial,body)
    renameSync(partial,file)
  }
  console.log(name,result.scores[policy])
  if(routes)console.log('Completed',result.completed,'Cleared',result.cleared,
    rows.map(({suite,cleared,stoppedAt})=>({suite,cleared,stoppedAt})))
}
if(isMainThread)await run()
else parentPort.on('message',job=>{
  if(!job){assertFrozen();parentPort.close();return}
  const row=routes?route(job.suite):independent(job.suite,job.chapter)
  parentPort.postMessage({row})
})
