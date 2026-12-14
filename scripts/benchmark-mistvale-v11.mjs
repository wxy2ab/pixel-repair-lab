// node scripts/benchmark-mistvale-v11.mjs [workers] [--delta|--fresh] --write|--verify
// These are first attempts against the game's ordinary opponents. The
// head-to-head league is a different protocol. Never include manual retries.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {M} from './mistvale-v10-runtime.mjs'
import {play,hashes as v10} from './benchmark-mistvale-v10.mjs'
import {wide10} from './mistvale-v10-drills.mjs'
import {mix} from './mistvale-budget-drills.mjs'

export const dir=new URL('../training/mistvale/q-v11/',import.meta.url)
export const source=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
export const sha=data=>createHash('sha256').update(data).digest('hex')
export const digest=obj=>sha(JSON.stringify(obj))
const archives={
  regression:'6900b2f8271c04f57ca3520e48c16f8a6640ff3fa4cd884112c62c6eb6c0ad2d',
  special:'ec5d8a928cb268e227a2c284c24daf24fd27555e856d7aa13702c8be18468809',
  benchmark:'2c7032fcb30864fdcf1834573ab8ba2509ffe443b57eb47508696ad4d6eb845f',
  fresh:'0d407b617a924379ae9b3d0d4412fb8497004cbe2c6fadfc2c8e55de4321092b'
}
export function history(){
  const rows=new Map()
  for(const [panel,hash] of Object.entries(archives)){
    const text=source(new URL('../q-v10/'+panel+'.json',dir))
    assert.equal(sha(text),hash,'Modified V10 report '+panel)
    const data=JSON.parse(text)
    assert.equal(data.policySHA256,v10.policySHA256)
    assert.equal(data.modelSHA256,v10.modelSHA256)
    for(const {index,seed,battleSeed,meta,openingSHA256,mapSHA256,v10:game} of data.rows){
      const gameRow={index,seed,battleSeed,meta,openingSHA256,mapSHA256,v10:game}
      if(rows.has(index)){
        assert.equal(index,9509)
        assert.deepEqual(gameRow,rows.get(index))
      }else rows.set(index,gameRow)
    }
  }
  assert.equal(rows.size,532)
  assert.equal(new Set([...rows.values()].map(r=>r.mapSHA256)).size,532)
  return rows
}

// Every combination of side count and fog has 8 starts, four per size,
// mode, victory condition and budget. In each cell test all four caps.
const first=811110000
export function freshConfigs(){
  const ordinal=Array(9).fill(0)
  return Array.from({length:72},(_,i)=>{
    const seed=first+i,side=Math.floor(i/24),race=(i>>2)%6,k=i%4
    const x=k%2,y=k>>1,fog=(side+race+k)%3
    const parity=Math.floor(race/3)
    const limited=[x,y,x^y][side]^parity
    const eliminate=[x^y,x^y,x][side]^parity
    const draw=(p,n)=>mix(seed^Math.imul(p,0x9e3779b9))%n
    const config={seed,length:1,difficulty:2,sides:2+side,race,size:3+x,
      mode:y?'city':'war',fog:['off','partial','all'][fog],
      victory:eliminate?'eliminate':'leaders',
      richness:1+draw(1,3),buildings:4+draw(2,3),neutral:'off',frontier:'off'}
    if(y)config.project=['trade','beacon','either','off'][draw(3,4)]
    if(limited){
      const slot=(ordinal[side*3+fog]+fog+side)%4
      ordinal[side*3+fog]++
      config.townLimits={actions:2+(slot>>1),trade:1+slot%2}
    }
    return config
  })
}
export function opening(index){
  let s,meta
  if(index<first)({s,meta}=wide10(index))
  else{
    const config=freshConfigs()[index-first]
    assert.ok(config&&config.seed===index)
    s=M.createExpedition(config)
    const {w,h,limit}=M.mapOf(s)
    meta={...config,w,h,limit}
  }
  const map=M.mapOf(s)
  assert.ok(map.w===meta.w&&map.h===meta.h&&map.limit===meta.limit&&M.valid(s))
  assert.equal(s.config.seed,meta.seed)
  assert.equal(map.rules.difficulty,2)
  // The generated metadata sometimes has undefined optional fields. Its
  // serialized representation must match the archived metadata exactly.
  const board={index,seed:meta.seed,battleSeed:s.seed,meta:JSON.parse(JSON.stringify(meta)),
    openingSHA256:digest(s),mapSHA256:digest(map)}
  return {s,board}
}
export function panel(name){
  if(name==='fresh')return {indices:freshConfigs().map(c=>c.seed)}
  assert.ok(['delta','regression'].includes(name))
  const prior=history()
  let indices=[...prior.keys()]
  if(name==='delta'&&typeof M.v11Changed==='function')
    indices=indices.filter(i=>M.v11Changed(wide10(i).s))
  assert.ok(indices.length,'No qualifying maps')
  return {indices,prior}
}
export async function load(name){
  await import('./mistvale-v11-runtime.mjs')
  if(name==='fresh')await import('./mistvale-v12-runtime.mjs')
  return fingerprint(name)
}
export function fingerprint(name){
  const policies=name==='fresh'?['v10','v11','v12']:['v10','v11']
  const hashes={v10:v10.policySHA256},models={}
  for(const p of policies){
    assert.equal(typeof M[p+'Turn'],'function')
    assert.ok(M[p+'Model']&&M[p+'Names']?.length)
    models[p]=digest(M[p+'Model'])
    if(p==='v10'){assert.equal(models[p],v10.modelSHA256);continue}
    const files=['mistvale-'+p+'-runtime.mjs',...['command','weights','policy'].map(k=>'../games/mistvale/'+p+'-'+k+'.js')]
    hashes[p]=digest(files.map(f=>[f,sha(source(new URL(f,import.meta.url)))]))
  }
  return {panel:name,opponent:'ordinary',policies,hashes,models,archives,
    runner:sha(source(new URL(import.meta.url))),protocol:sha(source(new URL('benchmark-mistvale-v10.mjs',import.meta.url)))}
}
const round=n=>Math.round(n*1e6)/1e6
function summarize(rows,policies){
  const n=rows.length,scores={},pairs={}
  for(const [i,p] of policies.entries()){
    const games=rows.map(r=>r[p]),wins=games.filter(g=>g.won).length
    const decisive=games.filter(g=>g.decisive).length
    const sum=k=>games.reduce((a,g)=>a+g[k],0)
    scores[p]={wins,losses:n-wins,decisive,winPct:round(100*wins/n),decisivePct:round(100*decisive/n),
      timeouts:games.filter(g=>g.reason==='timeout').length,casualties:sum('casualties'),
      meanRounds:round(sum('rounds')/n),commands:sum('commands'),samples:sum('samples'),probes:sum('probes')}
    for(const q of policies.slice(0,i)){
      const changed=k=>rows.filter(r=>r[p][k]&&!r[q][k]).map(r=>r.index)
      const dropped=k=>rows.filter(r=>!r[p][k]&&r[q][k]).map(r=>r.index)
      pairs[p+'-vs-'+q]={gained:changed('won'),dropped:dropped('won'),
        gainedDecisive:changed('decisive'),droppedDecisive:dropped('decisive')}
    }
  }
  return {n,scores,pairs}
}
export function report(rows,header){
  const groups={}
  const labels={size:m=>m.w+'x'+m.h,sides:m=>m.sides,mode:m=>m.mode,fog:m=>m.fog,
    victory:m=>m.victory,race:m=>m.race,fogSides:m=>m.fog+'-'+m.sides,
    budget:m=>m.townLimits?.actions?'limited':'open',
    limits:m=>m.townLimits?.actions?m.townLimits.actions+'-'+m.townLimits.trade:'open'}
  for(const [dimension,key] of Object.entries(labels)){
    const buckets=Object.groupBy(rows,r=>key(r.meta))
    groups[dimension]=Object.fromEntries(Object.entries(buckets).map(([k,g])=>[k,summarize(g,header.policies)]))
  }
  return {...header,...summarize(rows,header.policies),groups,rows}
}

// benchmark-mistvale-v10 registers its own worker_threads message handler.
// Child processes keep the original play() and engine free of that handler.
async function child(name){
  const header=await load(name)
  process.on('message',({index,policy})=>{
    const {s,board}=opening(index)
    const game=play(s,policy,board.meta.limit)
    assert.equal(digest(M.mapOf(s)),board.mapSHA256)
    assert.deepEqual(fingerprint(name),header)
    process.send({board,policy,game})
  })
  process.send({ready:header})
}
async function run(){
  const args=process.argv.slice(2)
  const workers=/^\d+$/.test(args[0])?Number(args.shift()):8
  const flag=args.at(-1)
  const name=args.length===1?'regression':args[0]?.slice(2)
  assert.ok(Number.isSafeInteger(workers)&&workers>=1&&workers<=16)
  assert.ok(['--write','--verify'].includes(flag)&&
    (args.length===1||args.length===2&&['--regression','--delta','--fresh'].includes(args[0])))
  const header=await load(name),{indices,prior}=panel(name)
  const jobs=indices.flatMap(index=>(prior?['v11']:header.policies).map(policy=>({index,policy})))
  const records=new Map(),pool=[]
  let queued=0,finished=0
  function launch(){
    return new Promise((resolve,reject)=>{
      const worker=fork(new URL(import.meta.url),['--child',name])
      pool.push(worker)
      let job
      worker.on('message',message=>{
        try{
          if(message.ready)assert.deepEqual(message.ready,header)
          else{
            const {board,policy,game}=message
            assert.equal(board.index,job.index)
            assert.equal(policy,job.policy)
            if(!records.has(board.index))records.set(board.index,{...board,games:{}})
            const {games,...opening}=records.get(board.index)
            assert.deepEqual(opening,board)
            if(prior){
              const {v10,...archived}=prior.get(board.index)
              assert.deepEqual(board,archived,'Changed opening '+board.index)
              games.v10=v10
            }
            assert.ok(!games[policy])
            games[policy]=game
            console.log(name,++finished+'/'+jobs.length,board.index,policy,game.reason,game.rounds,game.casualties,game.decisive?'decisive':'')
          }
          job=jobs[queued++]
          if(job)worker.send(job)
          else worker.disconnect()
        }catch(error){reject(error)}
      })
      worker.once('error',reject)
      worker.once('exit',code=>code===0&&!job?resolve():reject(Error('Worker failed '+JSON.stringify(job))))
    })
  }
  try{await Promise.all(Array.from({length:Math.min(workers,jobs.length)},launch))}
  catch(error){for(const p of pool)if(p.exitCode===null)p.kill();throw error}
  assert.equal(finished,jobs.length)
  assert.deepEqual(fingerprint(name),header)
  const rows=indices.map(i=>{
    const {games,...board}=records.get(i)
    return {...board,...Object.fromEntries(header.policies.map(p=>[p,games[p]]))}
  })
  const result=report(rows,header),text=JSON.stringify(result)+'\n'
  const file=new URL(name+'.json',dir)
  if(flag==='--verify')assert.ok(source(file)===text,'Replay mismatch in '+name)
  else{
    mkdirSync(dir,{recursive:true})
    const part=new URL(name+'.json.partial',dir)
    writeFileSync(part,text)
    renameSync(part,file)
  }
  console.log(name,result.scores,result.pairs)
}
if(import.meta.main){
  if(process.argv[2]==='--child'&&process.send)await child(process.argv[3])
  else await run()
}
