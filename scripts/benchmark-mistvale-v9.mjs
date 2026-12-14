// node scripts/benchmark-mistvale-v9.mjs [workers] [--dev|--regression|--fresh|--holdout] --write|--verify
// --dev --write --reuse-v8 pins the V8 column of an earlier selection.
// Verification of new maps always reruns both controllers.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'

const args=process.argv.slice(2)
const workers=/^\d+$/.test(args[0])?Number(args.shift()):10
const dev=args.includes('--dev'),regression=args.includes('--regression')
const fresh=args.includes('--fresh'),holdout=args.includes('--holdout')
const verify=args.includes('--verify'),reuse=args.includes('--reuse-v8')
assert.ok(workers>=1&&workers<=14&&Number.isSafeInteger(workers),'Use 1–14 workers')
assert.ok(verify!==args.includes('--write')&&[dev,regression,fresh,holdout].filter(Boolean).length<=1&&new Set(args).size===args.length&&
  args.every(a=>['--write','--verify','--dev','--regression','--fresh','--holdout','--reuse-v8'].includes(a)),
  'Choose --write or --verify, with at most one of --dev, --regression, --fresh or --holdout')
assert.ok(!reuse||dev&&!verify,'--reuse-v8 requires --dev --write')
const span=(start,n)=>Array.from({length:n},(_,i)=>start+i)
const panel=holdout?2:fresh?1:0
const indices=dev?span(9500,24):regression?[...span(3000,48),...span(7000,48),...span(6000,16)]:
  [...span(10000+panel*48,48),...span(11000+panel*24,24)]
const name=dev?'selection':regression?'regression':['benchmark','fresh','holdout'][panel],policies=['v8','v9']
const cohort=i=>i>=11000?'hard':i>=10000?'balanced':i>=9500?'dev':
  i>=7000?'benchmark':i>=6000?'selection':'regression'
const source=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
const sha=text=>createHash('sha256').update(text).digest('hex')
const digest=obj=>sha(JSON.stringify(obj))
const archiveSHA256={
  regression:'717910f12ef3dbe7d482f6e077da507114b66798adeb9c6832ae9402300bab6d',
  benchmark:'5c13b73610953d0818f8d5c28aba2d77943e60a79331f921d7927b0c9cf81437',
  selection:'308b34ce0cfc39d54d05e764cc8b6818ce647981accdb416bca6d643f95526e3',
}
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
  add('mistvale-v8-runtime.mjs',import.meta.url)
  if(existsSync(new URL('./mistvale-v8-lessons.mjs',import.meta.url)))add('mistvale-v8-lessons.mjs',import.meta.url)
  for(const f of names.filter(f=>/^v8-.*\.js$/.test(f)).sort())add(f,root)
  const v8PolicySHA256=hash.copy().digest('hex')
  for(const f of ['mistvale-v9-runtime.mjs','mistvale-v9-drills.mjs'])add(f,import.meta.url)
  if(existsSync(new URL('./mistvale-v9-lessons.mjs',import.meta.url)))add('mistvale-v9-lessons.mjs',import.meta.url)
  for(const f of names.filter(f=>/^v9-.*\.js$/.test(f)).sort())add(f,root)
  return {v8PolicySHA256,policySHA256:hash.digest('hex')}
}
const frozenCode=policyHash()
const {M,dir}=await import('./mistvale-v9-runtime.mjs')
const {wide9}=await import('./mistvale-v9-drills.mjs')
for(const p of policies){
  assert.ok(M[p+'Model']&&M[p+'Names']?.length,'Missing '+p+' network')
  assert.equal(typeof M[p+'Turn'],'function')
}
const header={modelSHA256:digest(M.v9Model),v8ModelSHA256:digest(M.v8Model),...frozenCode,
  difficulty:2,policies,...(regression?{archiveSHA256}:{})}
function frozen(){
  assert.deepEqual(policyHash(),frozenCode,'Evaluation policy changed')
  assert.equal(digest(M.v8Model),header.v8ModelSHA256,'V8 weights changed')
  assert.equal(digest(M.v9Model),header.modelSHA256,'V9 weights changed')
  if(!isMainThread)assert.deepEqual(workerData,header)
}
frozen()
const file=new URL(name+'.json',dir),partial=new URL(name+'.json.partial',dir)
function baseline({index,seed,battleSeed,meta,openingSHA256,mapSHA256,v8}){
  return {board:{index,seed,battleSeed,meta,openingSHA256,mapSHA256},v8}
}
// Archived outcomes never cross into the workers. The expected public
// opening fingerprints do, so mismatched comparisons abort before play.
function readArchive(){
  const prior=new Map()
  for(const key of reuse?['selection']:Object.keys(archiveSHA256)){
    const path=reuse?file:new URL('../training/mistvale/q-v8/'+key+'.json',import.meta.url)
    const text=source(path),r=JSON.parse(text)
    if(reuse){
      assert.equal(r.v8PolicySHA256,header.v8PolicySHA256)
      assert.equal(r.v8ModelSHA256,header.v8ModelSHA256)
      assert.equal(digest(r.rows.map(baseline)),r.baselineSHA256)
    }else{
      assert.equal(sha(text),archiveSHA256[key],'Changed V8 archive '+key)
      assert.equal(r.policySHA256,header.v8PolicySHA256)
      assert.equal(r.modelSHA256,header.v8ModelSHA256)
    }
    for(const row of r.rows){
      assert.ok(!prior.has(row.index)&&row.v8)
      prior.set(row.index,baseline(row))
    }
  }
  assert.deepEqual([...prior.keys()],indices)
  return prior
}
const round=n=>Math.round(n*1e6)/1e6
const resources=['gold','wood','stone','metal','gem','crystal']

// Count only accepted orders. Re-equipping several units is a single
// command but multiple real transfers. A potion at full HP can restore SP.
function activity(log,turn,a,events,goldSpent){
  if(a.kind==='economy'){
    const trade=a.op==='buy'||a.op==='sell'
    log.push([turn,a.op,a.type,trade?a.amount??1:1,trade?Math.abs(goldSpent):0])
  }else if(a.kind==='use'){
    const healing=events.reduce((n,e)=>n+(e.kind==='heal'?e.amount:0),0)
    log.push([turn,'use',a.item,1,healing])
  }else if(a.kind==='equip'||a.kind==='autoEquip'){
    for(const e of events)if(e.kind==='item')log.push([turn,'equip',e.item,1,0])
  }else if(a.kind==='learn')log.push([turn,'learn',a.skill,1,0])
}
function military(s,initial,casualties,log){
  const units=s.units.filter(u=>!u.side)
  const opening=units.filter(u=>initial.has(u.id))
  const survival={initial:initial.size,initialSurvivors:opening.length,initialLosses:initial.size-opening.length,
    initialHP:[...initial.values()].reduce((n,hp)=>n+hp,0),
    retainedHP:opening.reduce((n,u)=>n+Math.min(initial.get(u.id),u.hp),0),
    survivors:units.length,reinforcements:units.length+casualties-initial.size,
    reinforcementLosses:casualties-(initial.size-opening.length)}
  const count=(op,type)=>log.filter(r=>r[1]===op&&(type===undefined||r[2]===type)).length
  const buys=log.filter(r=>r[1]==='buy')
  const economy={potions:count('use','potion'),potionHealing:log.reduce((n,r)=>n+(r[1]==='use'&&r[2]==='potion'?r[4]:0),0),
    consumables:count('use'),potionsCrafted:count('craft','potion'),potionsLeft:s.bag.potion??0,
    gearCrafted:log.filter(r=>r[1]==='craft'&&M.items[r[2]]?.kind==='equip').length,
    equips:count('equip'),wearers:units.filter(u=>u.gear).length,
    gearLeft:Object.keys(s.bag).reduce((n,k)=>n+(M.items[k]?.kind==='equip'?s.bag[k]:0),0),
    training:count('train'),learned:count('learn'),builds:count('build'),upgrades:count('upgrade'),
    buys:buys.length,purchased:buys.reduce((n,r)=>n+r[3],0),buyGold:buys.reduce((n,r)=>n+r[4],0),sales:count('sell')}
  // Separate units of account. No assumed liquidation or spendable value
  // for a last-turn stockpile.
  const idle=Object.fromEntries(resources.map(k=>[k,k==='gold'?s.gold[0]:M.ecoStock(s,0)[k]]))
  return {survival,economy,idle,activity:log}
}
function play(s,policy,limit){
  assert.ok(M.valid(s)&&s.phase==='playing'&&s.round===1&&!s.side,'Invalid opening')
  const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  const initial=new Map(s.units.filter(u=>!u.side).map(u=>[u.id,u.hp])),log=[]
  const bySide=s.gold.map(()=>0),decisions=[]
  let commands=0,casualties=0,turns=0,samples=0,probes=0
  while(s.phase==='playing'){
    const {round:turn,side}=s
    let driver,steps=0
    if(!side){
      turns++
      driver=M[policy+'Turn'](s,M[policy+'Model'],true)
      assert.ok(driver&&typeof driver.next==='function','Missing '+policy+' controller')
    }
    do{
      const action=side?M.ai(s):driver.next(s)
      assert.ok(action&&++steps<=6*s.units.length+150,'Stalled side '+side+' round '+turn)
      const gold=s.gold[0],events=M.act(s,action)
      assert.ok(events,'Illegal command '+JSON.stringify(action))
      if(!side)activity(log,turn,action,events,gold-s.gold[0])
      bySide[side]++
      commands++
      for(const e of events)if(e.kind==='death'&&alive.delete(e.id))casualties++
      for(const u of s.units)if(!u.side)alive.add(u.id)
    }while(s.phase==='playing'&&s.side===side&&s.round===turn)
    // Defeated armies can be skipped, including all remaining opponents.
    assert.ok(M.valid(s),'Invalid state after side '+side+' round '+turn)
    if(driver){
      const {index,plan,samples:k,commands:c}=driver
      const names=M[policy+'Names']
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
    progress:M.progress(s),...military(s,initial,casualties,log)}
}
function attempt({index,policy,expected}){
  const {s,meta}=wide9(index),map=M.mapOf(s)
  assert.ok(s.config.seed===meta.seed&&s.config.difficulty===2&&[3,4].includes(s.config.size))
  assert.ok(map.w===meta.w&&map.h===meta.h&&map.limit===meta.limit&&s.gold.length===meta.sides)
  const board={index,seed:meta.seed,battleSeed:s.seed,meta,openingSHA256:digest(s),mapSHA256:digest(map)}
  if(regression||reuse){
    assert.equal(policy,'v9')
    assert.deepEqual(board,expected,'Map or opening changed since V8 at index '+index)
  }
  const game=play(s,policy,map.limit)
  assert.equal(digest(map),board.mapSHA256,'A controller changed the shared map')
  frozen()
  return {board,game}
}

function totals(games){
  const group=k=>Object.fromEntries(Object.keys(games[0][k]).map(field=>
    [field,games.reduce((sum,g)=>sum+g[k][field],0)]))
  const survival=group('survival'),economy=group('economy'),idle=group('idle')
  survival.initialSurvivalPct=round(100*survival.initialSurvivors/survival.initial)
  survival.retainedHPPct=round(100*survival.retainedHP/survival.initialHP)
  return {survival,economy,idle}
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
    if(!regression||policy==='v9')Object.assign(scores[policy],totals(games))
    if(policy==='v9')continue
    const gain=rows.filter(r=>r.v9.won&&!r[policy].won).length
    const loss=rows.filter(r=>!r.v9.won&&r[policy].won).length
    pairs['v9-vs-'+policy]={gain,loss,bothWon:wins.length-loss,bothLost:n-wins.length-gain,
      net:gain-loss,netPct:round(100*(gain-loss)/n)}
  }
  return {n,scores,pairs}
}
function report(rows){
  const groups={}
  for(const dim of ['size','sides','mode','fog','victory','race','cohort','fogSides']){
    const key=({index,meta:m})=>dim==='cohort'?cohort(index):dim==='fogSides'?m.fog+'-'+m.sides:
      dim==='size'?m.w+'x'+m.h:String(m[dim])
    const buckets=Object.groupBy(rows,key)
    groups[dim]=Object.fromEntries(Object.entries(buckets).map(([k,items])=>[k,summarize(items)]))
  }
  return {...header,baselineSHA256:digest(rows.map(baseline)),...summarize(rows),groups,rows}
}

// Assign whole games dynamically. The worker regenerates a pristine state
// for every policy. Only equal map and opening hashes can share a result row.
async function run(){
  if(!verify)mkdirSync(dir,{recursive:true})
  const prior=regression||reuse?readArchive():null
  const jobs=indices.flatMap(index=>prior?[{index,policy:'v9',expected:prior.get(index).board}]:
    policies.map(policy=>({index,policy})))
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
    if(prior){
      assert.deepEqual(board,prior.get(index).board)
      assert.ok(!games.v8)
      games.v8=prior.get(index).v8
    }
    return {...board,...Object.fromEntries(policies.map(p=>[p,games[p]]))}
  }))
  frozen()
  if(prior)assert.equal(digest([...readArchive().values()]),result.baselineSHA256)
  const text=JSON.stringify(result,null,2)+'\n'
  if(verify)assert.ok(source(file)===text,name+' mismatch')
  else{writeFileSync(partial,text);renameSync(partial,file)}
  console.log(name,result.scores,result.pairs)
  for(const [label,stats] of Object.entries(result.groups.cohort))console.log(label,stats.n,stats.scores.v8.wins,stats.scores.v9.wins)
}
if(isMainThread)await run()
else parentPort.on('message',job=>{
  if(!job){frozen();parentPort.close();return}
  const {index,policy}=job
  try{parentPort.postMessage({...attempt(job),policy})}
  catch(e){throw Error('Failed '+name+' '+index+' '+policy+': '+e.message,{cause:e})}
})
