// node scripts/benchmark-mistvale-v10.mjs [workers] [--regression|--special|--fresh|--subset] --write|--verify
// The default benchmark always plays both sides of the comparison from
// independently regenerated openings. Only archived panels reuse V9 games.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'

const span=(start,n)=>Array.from({length:n},(_,i)=>start+i)
const policies=['v9','v10']
const source=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
const sha=text=>createHash('sha256').update(text).digest('hex')
const digest=obj=>sha(JSON.stringify(obj))

// Hash the complete archived reports, including unsuccessful outcomes.
const history={
  regression:'108fa479f41a52c62a80414f0bc96331bac67b6c8f2cca95d331c06b9eeb4f61',
  selection:'8405e0ff53b3f6966b53a83a3022439bd69a4f60da84a9e6b561037f5640b7c0',
  benchmark:'5b0f5f537cabb11383663a3807b81b5af874bdfc5030e78228c1beb52e2cafb5',
  fresh:'72c72ed3ec7399cd0d853c949e3b69fa2065c38ceee3aa60a53212a8f5d3c03f',
  holdout:'d072c50e95f4dec56dc41c8f392d1aff29c0bf11e83493170e014b39c9b5d5c1',
}
const focused={
  wing:'c5c1cd6d62fa0c6eacf8c6bfcb85262dc6333a63bef32cb9cd7ded5acc976645',
  trades:'d8528e364d78a8b11dbc09b8a296f82eeb62c26b46b196f02245527536bb255f',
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
  for(const f of ['mistvale-v9-runtime.mjs','mistvale-v9-drills.mjs'])add(f,import.meta.url)
  if(existsSync(new URL('./mistvale-v9-lessons.mjs',import.meta.url)))add('mistvale-v9-lessons.mjs',import.meta.url)
  for(const f of names.filter(f=>/^v9-.*\.js$/.test(f)).sort())add(f,root)

  const v9PolicySHA256=hash.copy().digest('hex')
  for(const f of ['mistvale-v10-runtime.mjs','mistvale-v10-drills.mjs'])add(f,import.meta.url)
  if(existsSync(new URL('./mistvale-v10-lessons.mjs',import.meta.url)))add('mistvale-v10-lessons.mjs',import.meta.url)
  for(const f of names.filter(f=>/^v10-.*\.js$/.test(f)).sort())add(f,root)
  return {v9PolicySHA256,policySHA256:hash.digest('hex')}
}
const frozenCode=policyHash()
const {M,dir}=await import('./mistvale-v10-runtime.mjs')
const {wide10}=await import('./mistvale-v10-drills.mjs')
for(const p of policies){
  assert.ok(M[p+'Model']&&M[p+'Names']?.length,'Missing '+p+' model')
  assert.equal(typeof M[p+'Turn'],'function')
}
export const hashes={modelSHA256:digest(M.v10Model),v9ModelSHA256:digest(M.v9Model),...frozenCode}
assert.equal(hashes.v9ModelSHA256,'7363e10974d178255c498bb3a63458e8440cda6ffd36123818fde904a8a4bef6')
assert.equal(hashes.v9PolicySHA256,'828bd9a900a3c578b33ab745ca6591474825f014fdbc61ff2557f7d64b09e170')
function frozen(){
  assert.deepEqual(policyHash(),frozenCode,'Evaluation policy changed')
  assert.equal(digest(M.v9Model),hashes.v9ModelSHA256,'V9 weights changed')
  assert.equal(digest(M.v10Model),hashes.modelSHA256,'V10 weights changed')
}
frozen()
function baseline({index,seed,battleSeed,meta,openingSHA256,mapSHA256,v9}){
  return {board:{index,seed,battleSeed,meta,openingSHA256,mapSHA256},v9}
}
function describe(index,s,meta){
  const map=M.mapOf(s)
  assert.ok(s.config.seed===meta.seed&&s.config.difficulty===2&&[3,4].includes(s.config.size))
  assert.ok(map.w===meta.w&&map.h===meta.h&&map.limit===meta.limit&&s.gold.length===meta.sides)
  if(index>=15000){
    assert.equal(meta.seed,731000000+index)
    assert.equal(meta.sides,4)
    assert.equal(meta.fog,'all')
    assert.equal(!!meta.townLimits?.actions,(index-15000)%72>=36)
  }
  return {index,seed:meta.seed,battleSeed:s.seed,meta,openingSHA256:digest(s),mapSHA256:digest(map)}
}
// The specialty archive has only a config and opening fingerprint. Recreate
// the exact initial state before use. Every V9 victory here fails at least
// one of the first two decisive tests, so missing leader HP is immaterial.
function focusedBaseline({index,cfg,opening,limit,final}){
  const s=M.createExpedition(cfg),map=M.mapOf(s)
  assert.equal(digest(s),opening,'Changed V9 specialty opening '+index)
  assert.equal(map.limit,limit)
  assert.ok(!final.won||5*final.rounds>2*limit||final.casualties>1,'Missing V9 leader HP')
  const board=describe(index,s,{...cfg,w:map.w,h:map.h,limit})
  return {board,v9:{...final,decisive:false}}
}
export function panel(name){
  const header={...hashes,difficulty:2,policies,panel:name}
  if(name==='benchmark'||name==='fresh')return {header,indices:span(name==='fresh'?15072:15000,72)}
  assert.ok(['regression','subset','special'].includes(name))
  const special=name==='special',prior=new Map()
  header.archiveSHA256=special?focused:history
  for(const [key,expected] of Object.entries(header.archiveSHA256)){
    const text=source(new URL('../q-v9/'+key+'.json',dir))
    assert.equal(sha(text),expected,'Changed V9 archive '+key)
    const r=JSON.parse(text)
    assert.equal(r.modelSHA256,hashes.v9ModelSHA256)
    if(!special)assert.equal(r.policySHA256,hashes.v9PolicySHA256)
    for(const row of r.rows){
      if(name==='subset'&&!(row.meta.sides===4&&(row.meta.fog==='all'||row.meta.townLimits?.actions)))continue
      const entry=special?focusedBaseline(row):baseline(row)
      assert.ok(!prior.has(row.index)&&entry.v9)
      prior.set(row.index,entry)
    }
  }
  const indices=[...prior.keys()]
  assert.equal(indices.length,special?37:name==='subset'?126:352)
  return {header,indices,prior}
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
export function play(s,policy,limit,rematch=null){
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
      driver=rematch?rematch.turn(s):M[policy+'Turn'](s,M[policy+'Model'],true)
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
  const {s,meta}=wide10(index),map=M.mapOf(s)
  const board=describe(index,s,meta)
  if(expected){
    assert.equal(policy,'v10')
    assert.deepEqual(board,expected,'Map or opening changed since V9 at index '+index)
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
  const n=rows.length,scores={}
  for(const policy of policies){
    const games=rows.map(r=>r[policy]),wins=games.filter(g=>g.won)
    const sum=k=>games.reduce((a,g)=>a+g[k],0)
    scores[policy]={wins:wins.length,losses:n-wins.length,winPct:round(100*wins.length/n),
      decisive:wins.filter(g=>g.decisive).length,timeouts:games.filter(g=>g.reason==='timeout').length,
      casualties:sum('casualties'),meanRounds:round(sum('rounds')/n)}
    if(games[0].survival){
      const turns=sum('turns')
      Object.assign(scores[policy],{turns,commands:sum('commands'),samples:sum('samples'),
        probes:sum('probes'),probesPerTurn:round(sum('probes')/turns)},totals(games))
    }
  }
  const gain=rows.filter(r=>r.v10.won&&!r.v9.won).length
  const loss=rows.filter(r=>!r.v10.won&&r.v9.won).length
  const bothWon=scores.v9.wins-loss,bothLost=n-scores.v9.wins-gain
  const pairs={'v10-vs-v9':{gain,loss,bothWon,bothLost,net:gain-loss,netPct:round(100*(gain-loss)/n)}}
  return {n,scores,pairs}
}
function cohort(panel,i){
  if(panel==='special')return i>=8340&&i<=8361?'trades':'wing'
  if(panel==='benchmark'||panel==='fresh')return (i-15000)%72>=36?'limited':'open'
  if(i<9500)return 'regression'
  if(i<10000)return 'selection'
  const prior=i>=11000?Math.floor((i-11000)/24):Math.floor((i-10000)/48)
  return ['benchmark','fresh','holdout'][prior]
}
function report(rows,header){
  const groups={}
  const dimensions={
    size:r=>r.meta.w+'x'+r.meta.h,
    sides:r=>r.meta.sides,mode:r=>r.meta.mode,fog:r=>r.meta.fog,
    victory:r=>r.meta.victory,race:r=>r.meta.race,
    cohort:r=>cohort(header.panel,r.index),fogSides:r=>r.meta.fog+'-'+r.meta.sides,
    budget:r=>r.meta.townLimits?.actions?'limited':'open',
    limits:r=>r.meta.townLimits?.actions?(r.meta.townLimits.actions+'-'+(r.meta.townLimits.trade??0)):'open',
    fogBudget:r=>r.meta.fog+'-'+r.meta.sides+'-'+(r.meta.townLimits?.actions?'limited':'open'),
  }
  for(const [dim,key] of Object.entries(dimensions)){
    const buckets=Object.groupBy(rows,key)
    groups[dim]=Object.fromEntries(Object.entries(buckets).map(([k,items])=>[k,summarize(items)]))
  }
  return {...header,baselineSHA256:digest(rows.map(baseline)),...summarize(rows),groups,rows}
}

// Assign whole games dynamically. The expected openings never include a
// previous result. Only matching initial-state and board hashes may be paired.
async function run(){
  const args=process.argv.slice(2)
  const workers=/^\d+$/.test(args[0])?Number(args.shift()):10
  const verify=args.includes('--verify')
  const sets=args.filter(a=>['--regression','--special','--fresh','--subset'].includes(a))
  assert.ok(workers>=1&&workers<=14&&Number.isSafeInteger(workers),'Use 1–14 workers')
  assert.ok(verify!==args.includes('--write')&&new Set(args).size===args.length&&
    sets.length<=1&&args.length===1+sets.length,
    'Use --write or --verify, optionally with --regression, --special, --fresh or --subset')
  const name=sets[0]?.slice(2)??'benchmark'
  const {header,indices,prior}=panel(name)
  const file=new URL(name+'.json',dir),partial=new URL(name+'.json.partial',dir)
  if(!verify)mkdirSync(dir,{recursive:true})
  const jobs=indices.flatMap(index=>prior?[{index,policy:'v10',expected:prior.get(index).board}]:
    policies.map(policy=>({index,policy})))
  const pool=[],records=new Map()
  let next=0,done=0
  function launch(){
    const w=new Worker(new URL(import.meta.url),{workerData:hashes})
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
          if(!verify&&(done%5===0||done===jobs.length))writeFileSync(partial,JSON.stringify({...header,incomplete:true,records:[...records.values()]})+'\n')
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
      assert.ok(!games.v9)
      games.v9=prior.get(index).v9
    }
    return {...board,...Object.fromEntries(policies.map(p=>[p,games[p]]))}
  }),header)
  frozen()
  if(prior)assert.equal(digest([...panel(name).prior.values()]),result.baselineSHA256)
  const text=JSON.stringify(result,null,2)+'\n'
  if(verify)assert.ok(source(file)===text,name+' mismatch')
  else{writeFileSync(partial,text);renameSync(partial,file)}
  console.log(name,result.scores,result.pairs)
  for(const [label,stats] of Object.entries(result.groups.cohort))console.log(label,stats.n,stats.scores.v9.wins,stats.scores.v10.wins)
}

if(!isMainThread){
  assert.deepEqual(workerData,hashes)
  parentPort.on('message',job=>{
    if(!job){frozen();parentPort.close();return}
    try{parentPort.postMessage({...attempt(job),policy:job.policy})}
    catch(e){throw Error('Failed '+job.index+' '+job.policy+': '+e.message,{cause:e})}
  })
}else if(import.meta.main)await run()
