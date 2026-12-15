// Verify every improved route from a new game, without checkpoint code.
//   node --import ./scripts/mistvale-v13-fast.mjs scripts/replay-mistvale-v136.mjs camp 2 6 --write
//   node scripts/replay-mistvale-v136.mjs camp 2 6 --summary --verify
//   node scripts/replay-mistvale-v136.mjs camp 2 --case SEED ONE_BASED_SEAT [--export]
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {workerData} from 'node:worker_threads'
import {match} from './arena-mistvale-v13.mjs'
import {M,createFFA,playFFA} from './mistvale-free-for-all.mjs'
import {path,read,json,write,opp,reference,digest,lines} from './arena-mistvale-v136.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'

// The frozen FFA adapter starts at V12x. Later matches use the shared
// Reefbow cost/stats patch even when playing stored orders without any AI.
await import('../games/mistvale/v12-balance.js')

const file=new URL(import.meta.url),prefix='replay136/'
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const won=g=>g.result.winner===g.seat
const short=({winner,reason,rounds,hp,lordHP,outAt})=>({winner,reason,rounds,hp,lordHP,outAt})
const job=({i,config,seat})=>({i,config,seat})
const key=g=>g.config.seed+'/'+(g.seat+1)
const searchDigest=set=>{
  const search=src(new URL('./search-mistvale-v136.mjs',file))
  const forks=src(new URL('./mistvale-v136-forks.mjs',file))
  return set==='replay'?sha([src(new URL('./refine-mistvale-v136.mjs',file)),digest('column'),search,forks].join('\n')):
    sha(search+digest('column')+forks)
}

// Last edit wins where intervals overlap. Deliberately avoid importing the
// search simulator. match and playFFA start with the original arena and
// generate all public decisions, including opponents' and lordless turns.
export function replay(t,rival){
  const orders=[]
  const api=Object.assign(Object.create(M),{
    v13Turn(s){
      const edit=t.plan.findLast(x=>x.start<=s.round&&s.round<x.start+x.length)
      return M.v136Option(s,M.v135Turn(s),edit?.arm??'base')
    },
    v12dTurn:s=>rival==='v124'?M.v12dTurn(s):M.v131Turn(s)
  })
  const record=(cfg,players,onTurn,onAction)=>playFFA(cfg,players,onTurn,(v,j,a)=>{
    onAction(v,j,a)
    orders.push(JSON.parse(JSON.stringify([j,v.round,a])))
  })
  const g=match(job(t),{M:api,playFFA:record})
  assert.equal(g.actionsSHA256,t.hash,key(t))
  assert.deepEqual(short(g.result),t.best,key(t))
  const {plan,initialHash,initial,baseline,score}=t
  return {...g,initialHash,initial,baseline,score,plan,orders}
}

// Pure archive checks. Seat numbers in the action stream are zero-based,
// exactly as fed to match()'s SHA-256. The CLI takes one-based seat numbers.
export function check(g){
  const {config:c,orders,result:r}=g
  assert.equal(sha(lines(orders)),g.actionsSHA256,key(g))
  const counts=c.races.map(()=>0)
  let round=1
  for(const [j,n,a] of orders){
    assert.ok(Number.isInteger(j)&&j>=0&&j<c.sides)
    assert.ok(n===round||n===round+1)
    assert.ok(typeof a.kind==='string')
    counts[j]++
    round=n
  }
  assert.deepEqual(counts,r.commands)
  assert.equal(orders.length,sum(counts))
  assert.equal(orders[0][0],0)
  assert.equal(orders[0][1],1)
  assert.ok(r.rounds===round||r.rounds===round+1)
  assert.ok(g.score>g.baseline&&g.plan.length&&g.initialHash!==g.actionsSHA256)
}

// A stored game can run directly on the native engine with no trained
// weights, controller state, search records, or recovery of hidden RNG.
// playFFA normally increments remnantTurns on the first lordless command
// of a seat's turn, including when a counterattack kills its lord.
export function playOrders(g){
  check(g)
  const game=createFFA(g.config),{s}=game
  try{
    const v=game.view(),map=M.mapOf(v)
    assert.equal(sha(JSON.stringify([map,v.units,v.gold,v.eco])),g.openingHash)
    assert.equal(sha(JSON.stringify(map.tiles)),g.terrainHash)
    let orphan=false
    for(const [j,n,a] of g.orders){
      assert.equal(game.side,j)
      assert.equal(s.round,n)
      if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        game.remnantTurns[j]++
      }
      assert.ok(game.act(a))
      if(game.side!==j||a.kind==='end')orphan=false
    }
    const result=game.result()
    assert.deepEqual(result,g.result,key(g))
    return result
  }finally{game.dispose()}
}

function inputs(set,pass){
  const diagnostic=set==='replay'
  const name=(diagnostic?'refine/':'search/')+set+'-'+pass
  const meta=json(name),records=read(name),original=read(reference(set))
  const base=diagnostic?original.filter(g=>g.result.reason==='timeout'):original
  if(diagnostic){
    assert.ok(meta.diagnostic&&!meta.training)
    assert.equal(meta.source[reference(set)],sha(lines(original)))
    // The refinement report measures new wins since the previous pass.
    // The replay archive compares every final route against V13.5.
    Object.assign(meta,{set,base:sha(lines(base)),before:0})
  }
  assert.equal(meta.set,set)
  assert.equal(meta.pass,pass)
  assert.equal(meta.sha,sha(lines(records)))
  assert.equal(meta.base,sha(lines(base)))
  assert.equal(records.length,base.length)
  assert.equal(records.length,meta.games)
  assert.equal(new Set(records.map(key)).size,records.length)
  const jobs=[]
  for(const [j,t] of records.entries()){
    const b=base[j]
    assert.deepEqual(job(t),job(b))
    assert.equal(t.initialHash,b.actionsSHA256)
    assert.deepEqual(t.initial,short(b.result))
    assert.ok(t.score>=t.baseline)
    if(t.score===t.baseline){
      assert.equal(t.hash,t.initialHash)
      assert.deepEqual(t.best,t.initial)
      continue
    }
    const {attempts,...route}=t
    jobs.push({...route,openingHash:b.openingHash,terrainHash:b.terrainHash})
  }
  assert.equal(jobs.length,meta.improved)
  return {meta,jobs}
}

function summary(meta,jobs,games,sha256){
  assert.equal(games.length,jobs.length)
  for(const [i,g] of games.entries()){
    const t=jobs[i]
    check(g)
    for(const k of ['config','seat','i','openingHash','terrainHash','plan','initialHash','initial','baseline','score'])
      assert.deepEqual(g[k],t[k],k+' '+key(g))
    assert.equal(g.actionsSHA256,t.hash)
    assert.deepEqual(short(g.result),t.best)
  }
  const wins=games.filter(won)
  const converted=wins.filter(g=>g.initial.winner!==g.seat)
  const rescued=converted.filter(g=>g.initial.reason==='timeout')
  assert.equal(converted.length,meta.wins-meta.before)
  assert.equal(rescued.length,meta.rescued)
  const {set,pass,digest,base,sha:source}=meta
  return {set,pass,rival:opp(set),digest,base,source,sha:sha256,
    games:games.length,commands:sum(games.map(g=>g.orders.length)),wins:wins.length,
    converted:converted.length,rescued:rescued.length,
    cases:games.map(g=>({seed:g.config.seed,seat:g.seat+1,commands:g.orders.length,
      before:g.initial.reason,wasWon:g.initial.winner===g.seat,won:won(g),rounds:g.result.rounds,hash:g.actionsSHA256}))}
}

const packed=name=>path(name+'.jsonl.gz')
function unpack(name){
  const raw=gunzipSync(readFileSync(packed(name))).toString('utf8')
  assert.equal(sha(raw),json(name).sha)
  const games=raw?raw.trimEnd().split('\n').map(JSON.parse):[]
  assert.ok(lines(games)===raw,'Invalid replay stream')
  return games
}
async function main(){
  const args=process.argv.slice(2)
  const [set,passArg,workers]=args,pass=Number(passArg)
  assert.ok(['camp','league','dev','advanced','replay'].includes(set))
  assert.ok(Number.isSafeInteger(pass)&&pass>=1)
  const name='replays/'+set+'-'+pass
  const index=args.indexOf('--case')
  if(index>=0){
    const wanted=args[index+1]+'/'+args[index+2]
    const g=unpack(name).find(t=>key(t)===wanted)
    assert.ok(g,'Unknown seed/one-based seat '+wanted)
    playOrders(g)
    if(args.includes('--export'))console.log(JSON.stringify(g))
    else console.log('Verified',wanted,g.actionsSHA256,g.result)
    return
  }
  const offline=args.includes('--summary'),mode=args.at(-1)
  assert.ok(mode==='--verify'||!offline&&mode==='--write')
  const {meta,jobs}=inputs(set,pass)
  let games
  if(offline)games=unpack(name)
  else{
    assert.equal(searchDigest(set),meta.digest,'Search source or policies changed')
    const id=prefix+set+'/'+meta.digest
    games=await batch(file,id,jobs,null,workers)
  }
  const raw=lines(games)
  const report=summary(meta,jobs,games,sha(raw))
  if(mode==='--write'){
    mkdirSync(path('replays/'),{recursive:true})
    writeFileSync(packed(name),gzipSync(raw,{level:9}))
  }else if(!offline)assert.ok(lines(unpack(name))===raw,'Native replay differs from archive')
  write(name,report)
  console.log(name,report.games,'improved,',report.converted,'new wins,',report.rescued,
    'won from timeout,',report.commands,'commands',report.sha)
}

if(workerData?.startsWith?.(prefix)){
  const [,set,hash]=workerData.split('/')
  assert.equal(searchDigest(set),hash)
  await import('./mistvale-v136-trials.mjs')
  await batch(file,workerData,[],t=>replay(t,opp(set)),1)
}else if(import.meta.main)await main()
