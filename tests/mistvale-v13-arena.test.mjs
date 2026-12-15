import assert from 'node:assert/strict'
import {test} from 'node:test'
import {maps,pools,schedule} from '../scripts/mistvale-v13-maps.mjs'
import {checkGames,evaluate} from '../scripts/mistvale-v13-arena-metrics.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {M} from '../scripts/mistvale-v12d-runtime.mjs'
import {playFFA,createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {sha} from '../scripts/mistvale-parallel.mjs'

test('each six-map block rotates six races over every physical seat, with disjoint, slice-stable seeds',()=>{
  const seeds=new Set()
  for(const split of ['train','dev','test'])for(const [name,n] of Object.entries(pools)){
    const series=maps(split,name,120)
    assert.deepEqual(series.slice(4,19),maps(split,n,15,4))
    assert.deepEqual(series.slice(0,6),maps(split,n,6))
    assert.equal(schedule(split,name,12).length,12*n)
    for(let i=0;i<series.length;i+=6){
      const block=series.slice(i,i+6)
      for(const c of block){
        assert.ok(!seeds.has(c.seed))
        seeds.add(c.seed)
        assert.equal(new Set(c.races).size,n)
      }
      const one=block.filter(c=>c.townLimits?.actions===1)
      assert.equal(one.length,3)
      assert.ok(one.every(c=>c.fog==='all'&&c.townLimits.trade===1))
      assert.equal(new Set(one.flatMap(c=>c.races)).size,6)
      assert.ok(one.some(c=>c.mode==='city'&&c.victory==='eliminate'))
      assert.ok(one.some(c=>c.mode==='war'&&c.victory==='leaders'))
      assert.equal(block.some(c=>c.buildings===6),split==='test')
      assert.equal(block.some(c=>c.townLimits?.build===1),split==='test')
      assert.equal(new Set(block.map(c=>c.mode+'/'+c.victory)).size,4)
      for(let j=0;j<n;j++)assert.equal(new Set(block.map(c=>c.races[j])).size,6)
    }
  }
  assert.throws(()=>maps('test','five',12))
  assert.throws(()=>maps('test','duel',6,-1))
})

test('independent maps yield fresh terrain and the precise city, elimination and purchase rules',()=>{
  const seen=new Set()
  for(const split of ['train','dev','test'])for(const pool of Object.keys(pools)){
    for(const config of maps(split,pool,6)){
      const game=createFFA(config)
      try{
        const v=game.view(),m=M.mapOf(v),terrain=sha(JSON.stringify(m.tiles))
        assert.ok(!seen.has(terrain))
        seen.add(terrain)
        assert.ok(M.v7Supported(v))
        assert.equal(m.rules.victory,config.victory)
        assert.equal(m.rules.city,config.mode==='city')
        assert.equal(m.rules.project,config.project??'off')
        assert.deepEqual(m.rules.townLimits,config.townLimits)
        assert.equal(m.w,config.size===3?33:41)
        if(config.fog==='all')assert.ok(v.units.every(u=>!u.side))
      }finally{game.dispose()}
    }
  }
})

test('fixed first-seat advantage produces exactly zero gap in every race and on each physical seat',()=>{
  const records=[]
  for(const n of [2,3,4]){
    for(const job of schedule('dev',n,6))records.push({...job,
      result:{winner:0,rounds:10,lordHP:Array(n).fill(1)},terrainHash:String(job.config.seed)})
  }
  const report=evaluate(records)
  assert.equal(report.all.games,54)
  assert.equal(report.all.wins,18)
  assert.equal(report.all.v124Wins,36)
  assert.equal(report.all.v124Seats,120)
  assert.equal(report.all.matchedRate,report.all.rate)
  assert.equal(report.seat1.rate,100)
  assert.equal(report.seat2.rate,0)
  for(const t of Object.values(report))assert.equal(t.gapPP,0)
  assert.throws(()=>evaluate(records.slice(1)))
})

test('cluster intervals are deterministic and draws never become wins for either controller',()=>{
  const data=schedule('dev','four',12).map(job=>({...job,terrainHash:String(job.config.seed),
    result:{rounds:24,lordHP:[1,1,1,1],winner:job.i<6?job.seat:job.i<9?(job.seat+1)%4:null,
      reason:job.i<9?'expedition':'timeout'}}))
  const r=evaluate(data).all
  assert.deepEqual(r,evaluate(data).all)
  assert.equal(r.maps,12)
  assert.equal(r.wins,24)
  assert.equal(r.losses,12)
  assert.equal(r.draws,12)
  assert.equal(r.timeouts,12)
  assert.equal(r.v124Wins,12)
  assert.equal(r.v124Seats,144)
  assert.equal(r.gapPP,41.7)
  assert.ok(r.rateCI[0]<30&&r.rateCI[1]>70)
})

test('a short identical-policy control replays the exact same commands after every seat swap',()=>{
  // The control deliberately uses the frozen opponent on both sides. No
  // challenger weights, league data or held-out wins enter this test.
  for(const n of [2,3,4]){
    const counts=[0,0]
    const runtime={playFFA:(config,...args)=>playFFA({...config,limit:1},...args),M:{...M,
      v13Turn(s){counts[0]++;return M.v12dTurn(s)},
      v12dTurn(s){counts[1]++;return M.v12dTurn(s)}}}
    const records=schedule('train',n,1).map(job=>match(job,runtime))
    assert.deepEqual(counts,[n,n*(n-1)])
    assert.equal(new Set(records.map(t=>t.actionsSHA256)).size,1)
    checkGames(records,'train',n,1)
    assert.ok(records.every(r=>r.result.reason==='timeout'))
    records[1].openingHash=sha('wrong')
    assert.throws(()=>checkGames(records,'train',n,1),/Opening changed/)
  }
})
