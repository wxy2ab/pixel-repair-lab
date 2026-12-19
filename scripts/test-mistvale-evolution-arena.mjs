import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {arena,empty} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {battle,boardSeed,runArena,schedule} from './mistvale-evolution-arena.mjs'
import {summarize} from './mistvale-evolution-arena-stats.mjs'

const settings={maps:12,streams:2,seed:7,split:'dev'}
const jobs=schedule(settings)
assert.deepEqual(jobs,schedule(settings))
const configs=jobs.filter(j=>!j.stream&&j.seat===-1).map(j=>j.config)
assert.equal(configs.length,36)
assert.equal(new Set(configs.map(c=>c.seed)).size,36)
assert.ok(configs.every(c=>c.seed>=2**31&&c.seed<0xc0000000))
assert.ok(boardSeed('final',16383,16383,4)>=0xc0000000)
assert.throws(()=>schedule({...settings,split:'train'}))
assert.throws(()=>boardSeed('dev',16384,0,2))
const panel=schedule({...settings,seed:8})
assert.ok(!panel.some(j=>configs.some(c=>c.seed===j.config.seed)))
for(const sides of [2,3,4]){
  const block=configs.filter(c=>c.sides===sides).slice(0,6)
  assert.equal(new Set(block.map(c=>c.mode+'/'+c.fog)).size,6)
  for(let seat=0;seat<sides;seat++)assert.equal(new Set(block.map(c=>c.races[seat])).size,6)
}

function synthetic(job){
  const {i,config,stream,seat}=job
  const timeout=seat!==-1&&i>=6
  const stats=config.races.map(()=>({attacks:4,turns:2,decisions:10,ms:20}))
  return {job,terrain:String(config.seed),combat:stream,stats,result:{
    winner:timeout?null:Math.max(0,seat),rounds:2,reason:timeout?'timeout':'expedition',
    losses:config.races.map(()=>0)}}
}
const rows=jobs.map(synthetic)
const summary=summarize(rows,settings)
assert.equal(summary.simulations,288)
assert.equal(summary.all.games,216)
assert.equal(summary.all.maps,36)
for(const sides of [2,3,4]){
  const {maps,games,candidate,base}=summary.bySides[sides]
  assert.equal(maps,12)
  assert.equal(games,24*sides)
  assert.equal(base.winRate,1/sides)
  assert.equal(candidate.winRate,.5)
  assert.equal(candidate.timeoutRate,.5)
  assert.equal(candidate.attacksPerTurn,2)
  assert.ok(candidate.winCI[0]<.3&&candidate.winCI[1]>.7)
  // Repeating the same stream doubles the raw game count and must not
  // shrink the observed map-level uncertainty.
  const one=summarize(rows.filter(r=>!r.job.stream),{...settings,streams:1})
  assert.deepEqual(one.bySides[sides].candidate.winCI,candidate.winCI)
  assert.deepEqual(one.bySides[sides].delta.winCI,summary.bySides[sides].delta.winCI)
}
assert.throws(()=>summarize(rows.slice(1),settings),/Incomplete/)
assert.throws(()=>summarize(rows.with(1,rows[2]),settings),/schedule/)
assert.throws(()=>summarize(rows.with(1,{...rows[1],combat:76}),settings))
assert.throws(()=>summarize(rows.with(6,{...rows[6],terrain:rows[0].terrain}),settings),/Repeated board/)

// Use a short actual FFA game to verify policy parity, seed redaction and
// the unmodified native first stream against the existing V13 simulator.
const job=structuredClone(jobs[1])
job.config.limit=2
const pool={candidate:empty(),baseline:'v1312'}
const game=battle(job,pool)
const ref=battle({...job,seat:-1},pool)
const second=battle({...job,stream:1},pool)
assert.equal(game.terrain,second.terrain)
assert.notEqual(game.combat,second.combat)
assert.deepEqual(game.orders,ref.orders)
const native=arena({...job,rival:'v1312'},{candidate:empty(),champion:empty()})
assert.equal(native.terrain,game.terrain)
assert.equal(native.base.hash,digest(game.orders.map(a=>JSON.stringify(a)+'\n').join('')))

// A nonempty evolved program must actually control the selected seat.
const program={mentor:0,hires:16,hall:3,industry:2,speed:5,draft:0,sale:16,limit:26}
const trial=schedule({maps:1,streams:1})[1]
trial.config.limit=3
const evolved={...empty(),stage:1,program}
const challenger=battle(trial,{candidate:evolved,baseline:empty()})
assert.notDeepEqual(challenger.orders,battle(trial,pool).orders)
const swapped=battle({...trial,seat:1},{candidate:empty(),baseline:evolved})
assert.deepEqual(challenger.orders,swapped.orders)

// Optional end-to-end run. Use a single worker, one development board per
// player count, ordinary round limits, and a real interruption boundary.
if(process.argv.includes('--smoke')){
  const parent=realpathSync(tmpdir()),dir=mkdtempSync(join(parent,'mistvale-arena-'))
  try{
    const partial=await runArena({dir,threads:1,maps:1,streams:1,jobs:1,candidate:empty()})
    assert.deepEqual(partial,{complete:false,done:1,total:12})
    await assert.rejects(runArena({dir,seed:4}),/changed/)
    await assert.rejects(runArena({dir,baseline:'v1311'}),/changed/)
    const complete=await runArena({dir,threads:1})
    assert.equal(complete.complete,true)
    assert.equal(complete.all.games,9)
    assert.equal(complete.all.candidate.winCI,null)
    assert.equal(complete.all.delta.gained+complete.all.delta.lost,0)
    assert.deepEqual(await runArena({dir,verify:true}),complete)
    const path=join(dir,'games','0000000.json.gz')
    const saved=JSON.parse(gunzipSync(readFileSync(path)))
    saved.row.orders.pop()
    writeFileSync(path,gzipSync(JSON.stringify(saved)))
    await assert.rejects(runArena({dir,verify:true}),/Changed game/)
  }finally{
    assert.equal(dirname(realpathSync(dir)),parent)
    rmSync(dir,{recursive:true})
  }
}
console.log('Mistvale evaluation arena checks passed.')
