// Frozen expeditions. One start per policy and index, no retries or training.
// node scripts/benchmark-mistvale-v7.mjs [workers] [--dev] --write|--verify
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'

const args=process.argv.slice(2)
const workers=/^\d+$/.test(args[0])?Number(args.shift()):10
const dev=args.includes('--dev'),verify=args.includes('--verify')
assert.ok(workers>=1&&workers<=14&&Number.isSafeInteger(workers),'Use 1–14 workers')
assert.ok(verify!==args.includes('--write')&&new Set(args).size===args.length&&
  args.every(a=>['--write','--verify','--dev'].includes(a)),'Choose --write or --verify with optional --dev')
const start=dev?2000:3000,n=dev?16:48,name=dev?'selection':'benchmark'
const policies=['ordinary','v5','v7','model']
const ordinary=Object.freeze({style:'balanced',focus:0,heroMode:'assist'})
const fallback=Object.freeze({...ordinary,super:true})
const source=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
const digest=obj=>createHash('sha256').update(JSON.stringify(obj)).digest('hex')
function policyHash(){
  const root=new URL('../games/mistvale/',import.meta.url)
  const hash=createHash('sha256')
  const add=(file,base)=>hash.update('\0'+file+'\0').update(source(new URL(file,base)))
  for(const f of ['mistvale-v7-runtime.mjs','mistvale-v7-lessons.mjs','mistvale-v7-drills.mjs'])add(f,import.meta.url)
  const files=['engine.js','scenarios.js','expeditions.js','tactics.js','super-ai.js','v5-policy.js',
    'q-company-model.js','q-company-weights.js','q-state.js',...readdirSync(root).filter(f=>/^v7-.*\.js$/.test(f))]
  for(const f of files.sort())add(f,root)
  return hash.digest('hex')
}
const policySHA256=policyHash()
const {M,dir}=await import('./mistvale-v7-runtime.mjs')
const {wide}=await import('./mistvale-v7-drills.mjs')
assert.ok(M.v7Model&&M.companyModel,'Load both model bundles before evaluation')
for(const k of ['v7Turn','v5Turn','companyTurn','qSupported','superPlan'])assert.equal(typeof M[k],'function',k)
const modelSHA256=digest(M.v7Model)
const header={modelSHA256,policySHA256,difficulty:2,policies,orders:ordinary,v5Fallback:fallback}
function frozen(){
  assert.equal(policyHash(),policySHA256,'Evaluation policy changed')
  assert.equal(digest(M.v7Model),modelSHA256,'Weights changed')
  if(!isMainThread)assert.deepEqual(workerData,header)
}
frozen()
const round=n=>Math.round(n*1e6)/1e6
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
      if(policy==='v5'){
        // The browser first tries both learned controllers. Large generated
        // boards are unsupported, so pilotOptions still carries super:true.
        assert.equal(M.v5Turn(s),null)
        assert.equal(M.companyTurn(s),null)
      }else if(policy!=='ordinary'){
        driver=M.v7Turn(s,M.v7Model,policy==='v7')
        assert.ok(driver&&typeof driver.next==='function','Missing V7 controller')
      }
    }
    do{
      const action=side?M.ai(s):driver?driver.next(s):M.ai(s,policy==='v5'?fallback:ordinary)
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
      assert.ok([index,k,c].every(v=>Number.isSafeInteger(v)&&v>=0)&&index<6)
      assert.ok(typeof plan?.name==='string'&&plan.name)
      if(policy==='model')assert.equal(k+c,0)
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
function attempt(index,policy){
  const {s,meta}=wide(index),map=M.mapOf(s)
  assert.ok(s.config.seed===meta.seed&&s.config.difficulty===2&&[3,4].includes(s.config.size))
  assert.ok(map.w===meta.w&&map.h===meta.h&&map.limit===meta.limit&&s.gold.length===meta.sides)
  const board={index,seed:meta.seed,battleSeed:s.seed,meta,openingSHA256:digest(s),mapSHA256:digest(map)}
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
    if(policy==='v7')continue
    const gain=rows.filter(r=>r.v7.won&&!r[policy].won).length
    const loss=rows.filter(r=>!r.v7.won&&r[policy].won).length
    pairs['v7-vs-'+policy]={gain,loss,bothWon:wins.length-loss,bothLost:n-wins.length-gain,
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
  return {...header,...summarize(rows),groups,rows}
}

// Assign whole games dynamically. The worker regenerates a pristine state
// for every policy. Only equal map and opening hashes can share a result row.
async function run(){
  const file=new URL(name+'.json',dir),partial=new URL(name+'.json.partial',dir)
  if(!verify)mkdirSync(dir,{recursive:true})
  const indices=Array.from({length:n},(_,i)=>start+i)
  const jobs=indices.flatMap(index=>policies.map(policy=>({index,policy})))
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
    return {...board,...Object.fromEntries(policies.map(p=>[p,games[p]]))}
  }))
  frozen()
  const text=JSON.stringify(result,null,2)+'\n'
  if(verify)assert.ok(source(file)===text,name+' mismatch')
  else{writeFileSync(partial,text);renameSync(partial,file)}
  console.log(name,result.scores,result.pairs)
}
if(isMainThread)await run()
else parentPort.on('message',job=>{
  if(!job){frozen();parentPort.close();return}
  const {index,policy}=job
  try{parentPort.postMessage({...attempt(index,policy),policy})}
  catch(e){throw Error('Failed '+name+' '+index+' '+policy+': '+e.message,{cause:e})}
})
