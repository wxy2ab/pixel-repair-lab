// node scripts/benchmark-mistvale-v8.mjs [workers] [--dev|--regression|--ablation] --write|--verify
// Fresh maps get both frozen policies. Only the main thread sees archived
// outcomes, and only the regression suite may reuse an archived game.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'

const args=process.argv.slice(2)
const workers=/^\d+$/.test(args[0])?Number(args.shift()):10
const dev=args.includes('--dev'),regression=args.includes('--regression'),verify=args.includes('--verify')
const ablation=args.includes('--ablation')
assert.ok(workers>=1&&workers<=14&&Number.isSafeInteger(workers),'Use 1–14 workers')
assert.ok(verify!==args.includes('--write')&&[dev,regression,ablation].filter(Boolean).length<=1&&new Set(args).size===args.length&&
  args.every(a=>['--write','--verify','--dev','--regression','--ablation'].includes(a)),
  'Choose --write or --verify, with at most one of --dev, --regression or --ablation')
const start=dev?6000:regression?3000:7000,n=dev?16:48,name=ablation?'ablation':dev?'selection':regression?'regression':'benchmark'
const policies=ablation?['wind','direct','v8']:['v7','v8']
const source=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
const sha=text=>createHash('sha256').update(text).digest('hex')
const digest=obj=>sha(JSON.stringify(obj))
// Pin the original report itself. Substituting a different set of thirteen
// losses, or editing an archived controller's moves, must fail immediately.
const archiveSHA256='17d7225fd6a9d8e13a460716487b090f5d6e1bf58cb864f75ad83ceb597ef3cf'
const archiveFile=new URL('../training/mistvale/q-v7/benchmark.json',import.meta.url)
function policyHash(){
  const root=new URL('../games/mistvale/',import.meta.url)
  const names=readdirSync(root)
  const hash=createHash('sha256')
  const add=(f,base)=>hash.update('\0'+f+'\0').update(source(new URL(f,base)))
  // The first prefix is the exact V7 benchmark fingerprint, including the
  // wide generator. V8 extends it without changing what the old hash means.
  for(const f of ['mistvale-v7-runtime.mjs','mistvale-v7-lessons.mjs','mistvale-v7-drills.mjs'])add(f,import.meta.url)
  const files=['engine.js','scenarios.js','expeditions.js','tactics.js','super-ai.js','v5-policy.js',
    'q-company-model.js','q-company-weights.js','q-state.js',...names.filter(f=>/^v7-.*\.js$/.test(f))]
  for(const f of files.sort())add(f,root)
  const v7PolicySHA256=hash.copy().digest('hex')
  add('mistvale-v8-runtime.mjs',import.meta.url)
  if(existsSync(new URL('./mistvale-v8-lessons.mjs',import.meta.url)))add('mistvale-v8-lessons.mjs',import.meta.url)
  for(const f of names.filter(f=>/^v8-.*\.js$/.test(f)).sort())add(f,root)
  return {v7PolicySHA256,policySHA256:hash.digest('hex')}
}
const frozenCode=policyHash()
const {M,dir}=await import('./mistvale-v8-runtime.mjs')
const {wide}=await import('./mistvale-v7-drills.mjs')
for(const p of ['v7','v8']){
  assert.ok(M[p+'Model']&&M[p+'Names']?.length,'Missing '+p+' network')
  assert.equal(typeof M[p+'Turn'],'function')
}
const header={modelSHA256:digest(M.v8Model),v7ModelSHA256:digest(M.v7Model),...frozenCode,
  difficulty:2,policies,...(regression?{archiveSHA256}:{})}
function frozen(){
  assert.deepEqual(policyHash(),frozenCode,'Evaluation policy changed')
  assert.equal(digest(M.v7Model),header.v7ModelSHA256,'V7 weights changed')
  assert.equal(digest(M.v8Model),header.modelSHA256,'V8 weights changed')
  if(!isMainThread)assert.deepEqual(workerData,header)
}
frozen()
function readArchive(){
  const text=source(archiveFile)
  assert.equal(sha(text),archiveSHA256,'The original V7 benchmark changed')
  const data=JSON.parse(text)
  assert.equal(data.policySHA256,header.v7PolicySHA256)
  assert.equal(data.modelSHA256,header.v7ModelSHA256)
  assert.equal(data.rows.length,48)
  return data.rows.map(({index,seed,battleSeed,meta,openingSHA256,mapSHA256,v7},i)=>{
    assert.equal(index,3000+i)
    return {board:{index,seed,battleSeed,meta,openingSHA256,mapSHA256},v7}
  })
}
const round=n=>Math.round(n*1e6)/1e6
// The control arms share the same legal executor used for collecting
// experience. Neither gets the planner's economy or defensive overrides.
function controller(s,policy){
  if(policy==='direct')return M.v8Turn(s,M.v8Model,false)
  if(policy==='wind'){
    const index=M.v8Names.indexOf('wind')
    return {index,plan:{name:'wind'},samples:0,commands:0,next:M.v8Commands(s,index)}
  }
  return M[policy+'Turn'](s,M[policy+'Model'],true)
}
function play(s,policy,limit){
  assert.ok(M.valid(s)&&s.phase==='playing'&&s.round===1&&!s.side,'Invalid opening')
  const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  const bySide=s.gold.map(()=>0),decisions=[]
  let commands=0,casualties=0,turns=0,samples=0,probes=0
  while(s.phase==='playing'){
    const {round:turn,side}=s
    let driver,steps=0
    if(!side){
      turns++
      driver=controller(s,policy)
      assert.ok(driver&&typeof driver.next==='function','Missing '+policy+' controller')
    }
    do{
      const action=side?M.ai(s):driver.next(s)
      assert.ok(action&&++steps<=6*s.units.length+150,'Stalled side '+side+' round '+turn)
      const events=M.act(s,action)
      assert.ok(events,'Illegal command '+JSON.stringify(action))
      bySide[side]++
      commands++
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id))casualties++
      for(const u of s.units)if(!u.side)alive.add(u.id)
    }while(s.phase==='playing'&&s.side===side&&s.round===turn)
    // Defeated armies can be skipped, including all remaining opponents.
    assert.ok(M.valid(s),'Invalid state after side '+side+' round '+turn)
    if(driver){
      const {index,plan,samples:k,commands:c}=driver
      const names=policy==='v7'?M.v7Names:M.v8Names
      assert.ok([index,k,c].every(v=>Number.isSafeInteger(v)&&v>=0)&&index<names.length)
      assert.equal(plan?.name,names[index])
      samples+=k
      probes+=c
      decisions.push([turn,index,plan.name,k,c])
    }
  }
  assert.ok(['won','lost'].includes(s.phase)&&turns>0)
  const won=s.phase==='won',lord=s.units.find(u=>!u.side&&u.type==='leader')
  const hp=lord?.hp??0,maxHP=lord?M.stats(lord).hp:0
  // Use the exact fraction for the 75% boundary. The initial army and
  // subsequent recruits are both included in the casualty ledger.
  const decisive=won&&s.round*5<=2*limit&&casualties<=1&&maxHP>0&&4*hp>=3*maxHP
  return {won,decisive,reason:s.reason,rounds:s.round,turns,casualties,hp,maxHP,
    lordHP:maxHP?round(Math.min(1,hp/maxHP)):0,commands,bySide,samples,probes,decisions,
    progress:M.progress(s)}
}
function attempt({index,policy,expected}){
  const {s,meta}=wide(index),map=M.mapOf(s)
  assert.ok(s.config.seed===meta.seed&&s.config.difficulty===2&&[3,4].includes(s.config.size))
  assert.ok(map.w===meta.w&&map.h===meta.h&&map.limit===meta.limit&&s.gold.length===meta.sides)
  const board={index,seed:meta.seed,battleSeed:s.seed,meta,openingSHA256:digest(s),mapSHA256:digest(map)}
  if(regression){
    assert.equal(policy,'v8')
    assert.deepEqual(board,expected,'Map or opening changed since V7 at index '+index)
  }
  const game=play(s,policy,map.limit)
  assert.equal(digest(map),board.mapSHA256,'A controller changed the shared map')
  frozen()
  return {board,game}
}

function summarize(rows){
  const n=rows.length,scores={},pairs={}
  for(const policy of policies){
    const games=rows.map(r=>r[policy]),wins=games.filter(g=>g.won)
    const sum=k=>games.reduce((a,g)=>a+g[k],0)
    const turns=sum('turns')
    scores[policy]={wins:wins.length,losses:n-wins.length,winPct:round(100*wins.length/n),
      decisive:wins.filter(g=>g.decisive).length,timeouts:games.filter(g=>g.reason==='timeout').length,
      casualties:sum('casualties'),meanRounds:round(sum('rounds')/n),turns,
      commands:sum('commands'),samples:sum('samples'),probes:sum('probes'),probesPerTurn:round(sum('probes')/turns)}
    if(policy==='v8')continue
    const gain=rows.filter(r=>r.v8.won&&!r[policy].won).length
    const loss=rows.filter(r=>!r.v8.won&&r[policy].won).length
    pairs['v8-vs-'+policy]={gain,loss,bothWon:wins.length-loss,bothLost:n-wins.length-gain,
      net:gain-loss,netPct:round(100*(gain-loss)/n)}
  }
  return {n,scores,pairs}
}
function report(rows){
  const groups={}
  for(const dim of ['size','sides','mode','fog','victory','race']){
    const key=({meta:m})=>dim==='size'?m.w+'x'+m.h:String(m[dim])
    const buckets=Object.groupBy(rows,key)
    groups[dim]=Object.fromEntries(Object.entries(buckets).map(([k,items])=>[k,summarize(items)]))
  }
  if(!dev){
    assert.deepEqual(Object.values(groups.size).map(v=>v.n),[24,24])
    assert.deepEqual(Object.values(groups.sides).map(v=>v.n),[16,16,16])
  }
  const result={...header,...summarize(rows),groups,rows}
  if(regression){
    const indices=f=>rows.filter(f).map(r=>r.index)
    result.recovery={
      originalLosses:indices(r=>!r.v7.won),
      rescued:indices(r=>!r.v7.won&&r.v8.won),
      stillLost:indices(r=>!r.v7.won&&!r.v8.won),
      regressions:indices(r=>r.v7.won&&!r.v8.won),
    }
    assert.equal(result.recovery.originalLosses.length,13)
  }
  return result
}

// Assign whole games dynamically. The worker regenerates a pristine state
// for every policy. Only equal map and opening hashes can share a result row.
async function run(){
  const file=new URL(name+'.json',dir),partial=new URL(name+'.json.partial',dir)
  if(!verify)mkdirSync(dir,{recursive:true})
  const indices=Array.from({length:n},(_,i)=>start+i)
  const prior=regression?readArchive():null
  // Reuse the locked full-policy result, never select a replay.
  const baseline=ablation?JSON.parse(source(new URL('benchmark.json',dir))):null
  if(baseline){
    assert.equal(baseline.policySHA256,header.policySHA256)
    assert.equal(baseline.modelSHA256,header.modelSHA256)
    assert.equal(baseline.rows.length,n)
  }
  const jobs=indices.flatMap((index,i)=>prior?[{index,policy:'v8',expected:prior[i].board}]:
    policies.filter(p=>!ablation||p!=='v8').map(policy=>({index,policy})))
  const pool=[],records=new Map()
  let next=0,done=0
  function launch(){
    const w=new Worker(new URL(import.meta.url),{argv:process.argv.slice(2),workerData:header})
    pool.push(w)
    let job
    function send(){job=jobs[next++];w.postMessage(job??null)}
    return new Promise((resolve,reject)=>{
      w.on('message',({board,game,policy})=>{
        try{
          assert.equal(board.index,job.index)
          assert.equal(policy,job.policy)
          if(!records.has(board.index))records.set(board.index,{board,games:{}})
          const r=records.get(board.index)
          assert.deepEqual(r.board,board,'Different opening for '+board.index)
          assert.ok(!r.games[policy])
          r.games[policy]=game
          console.log(name,++done+'/'+jobs.length,board.index,policy,game.reason,game.rounds,'rounds')
          if(!verify)writeFileSync(partial,JSON.stringify({...header,incomplete:true,records:[...records.values()]})+'\n')
          send()
        }catch(e){reject(e)}
      })
      w.once('error',reject)
      w.once('exit',code=>code||job?reject(Error('Unfinished evaluation worker')):resolve())
      send()
    })
  }
  try{await Promise.all(Array.from({length:workers},launch))}
  catch(e){await Promise.all(pool.map(w=>w.terminate()));throw e}
  assert.equal(done,jobs.length)
  const result=report(indices.map(index=>{
    const {board,games}=records.get(index)
    if(baseline){
      const {v7,v8,...expected}=baseline.rows[index-start]
      assert.deepEqual(board,expected)
      games.v8=v8
    }
    if(prior){
      assert.deepEqual(board,prior[index-start].board)
      assert.ok(!games.v7)
      games.v7=prior[index-start].v7
    }
    return {...board,...Object.fromEntries(policies.map(p=>[p,games[p]]))}
  }))
  frozen()
  if(prior)assert.equal(sha(source(archiveFile)),archiveSHA256)
  const text=JSON.stringify(result,null,2)+'\n'
  if(verify)assert.ok(source(file)===text,name+' mismatch')
  else{writeFileSync(partial,text);renameSync(partial,file)}
  console.log(name,result.scores,result.pairs)
  if(regression)console.log(result.recovery)
}
if(isMainThread)await run()
else parentPort.on('message',job=>{
  if(!job){frozen();parentPort.close();return}
  const {index,policy}=job
  try{parentPort.postMessage({...attempt(job),policy})}
  catch(e){throw Error('Failed '+name+' '+index+' '+policy+': '+e.message,{cause:e})}
})
