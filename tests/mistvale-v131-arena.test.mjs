import test from 'node:test'
import assert from 'node:assert/strict'
import {maps,pools,schedule} from '../scripts/mistvale-v131-maps.mjs'
import {checkGames,match} from '../scripts/arena-mistvale-v131.mjs'
import {paired} from '../scripts/mistvale-v131-paired.mjs'
import {page} from '../scripts/report-mistvale-v131.mjs'
import {evaluate} from '../scripts/mistvale-v13-arena-metrics.mjs'
import {sha} from '../scripts/mistvale-parallel.mjs'
import {M} from '../scripts/mistvale-v13-runtime.mjs'
import {createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'

test('V13.1 reserves distinct panels with full rotations and balanced 1/1 factions',()=>{
  const seen=new Set()
  for(const split of ['dev','test'])for(const [name,n] of Object.entries(pools)){
    const series=maps(split,name,72)
    assert.deepEqual(maps(split,n,13,5),series.slice(5,18))
    assert.equal(schedule(split,name,72).length,n*72)
    for(const m of series){
      assert.ok(!seen.has(m.seed))
      seen.add(m.seed)
      assert.ok(split==='dev'?m.seed>=640000000&&m.seed<670000000:m.seed>=710000000&&m.seed<740000000)
      assert.equal(new Set(m.races).size,n)
    }
    for(let i=0;i<series.length;i+=6){
      const block=series.slice(i,i+6)
      assert.deepEqual(block.map(c=>c.townLimits?.actions??0).sort(),[0,1,1,1,2,3])
      assert.equal(block.filter(c=>c.fog==='all').length,4)
      assert.equal(block.filter(c=>c.size===4).length,3)
      assert.equal(new Set(block.map(c=>c.mode+'/'+c.victory)).size,4)
      const strict=block.filter(c=>c.townLimits?.actions===1)
      assert.ok(strict.every(c=>c.fog==='all'&&c.townLimits.trade===1))
      assert.ok(strict.some(c=>c.buildings===6&&c.victory==='eliminate'))
      for(let seat=0;seat<n;seat++)assert.equal(new Set(block.map(c=>c.races[seat])).size,6)
    }
    for(let seat=0;seat<n;seat++)for(let race=0;race<6;race++)
      assert.equal(series.filter(c=>c.townLimits?.actions===1&&c.races[seat]===race).length,6)
    assert.equal(series.filter(c=>c.townLimits?.project===1).length,6)
  }
})
test('Independent arena uses native caps, legal first turns and does not replace V13.0',()=>{
  const older=M.v13Turn
  const config={...maps('dev',3,12).find(m=>m.townLimits?.project===1),seed:13152,limit:2}
  const g=createFFA(config)
  try{assert.deepEqual(M.mapOf(g.view()).rules.townLimits,config.townLimits)}
  finally{g.dispose()}
  let count=0
  const alias=Object.assign(Object.create(M),{v131Turn(s){count++;return older(s)}})
  const job={config,seat:1,i:0}
  const current=match(job,{M:alias,playFFA})
  assert.ok(count>0)
  const prior=match(job,{M,playFFA,ref:true})
  assert.deepEqual(current,prior)
  assert.equal(M.v13Turn,older)
})

const fake=pool=>schedule('test',pool,6).map(t=>{
  const n=t.config.sides,all=x=>Array(n).fill(x)
  return {...t,openingHash:sha(JSON.stringify(t.config)),terrainHash:sha(String(t.config.seed)),
    actionsSHA256:sha(String(t.i)),turns:all(1),result:{winner:0,reason:'expedition',commands:all(1),
      city:all({complete:true}),outAt:all(1).map((_,i)=>i?1:null),rounds:1,lordHP:all(1)}}
})

test('Paired report keeps changes, omissions, ties and correlated seat rotations separate',()=>{
  const data=fake('duel')
  checkGames(data,'test','duel',6)
  const unchanged=paired(data,data)
  assert.equal(unchanged.all.gapPP,0)
  assert.equal(unchanged.all.gapCI,null)
  const copy=structuredClone(data)
  for(const row of copy)if(!row.seat&&row.i%2)row.result.winner=null
  assert.deepEqual(paired(data,copy).all,{games:12,maps:6,wins:6,previousWins:3,rate:50,previousRate:25,
    kept:3,gained:3,lost:0,neither:6,gapPP:25,gapCI:[8.3,41.7]})
  assert.equal(paired(copy,data).all.lost,3)
  assert.throws(()=>paired(data,copy.slice(1)))
  assert.throws(()=>paired(data,[...copy].reverse()))
  copy[1].openingHash=sha('different')
  assert.throws(()=>paired(data,copy))
  assert.throws(()=>checkGames(copy,'test','duel',6))
})

test('V13.1 offline report separates V12.4 opponent rates from prior-version gains',()=>{
  const fakePanel=rows=>({controller:'V13.1',split:'test',digest:sha('v131'),sha256:sha(JSON.stringify(rows)),report:evaluate(rows)})
  const panels={},all=[]
  for(const pool of Object.keys(pools)){
    const data=fake(pool)
    panels[pool]={...fakePanel(data),pool,count:6}
    all.push(...data)
  }
  panels.summary=fakePanel(all)
  const info={split:'test',current:panels.summary.sha256,report:paired(all,all)}
  const html=page(panels,info)
  assert.match(html,/V13\.1 × V12\.4/)
  assert.match(html,/同图换用 V13\.0/)
  assert.ok(!html.includes('V13 × V12.4'))
  assert.ok(!html.includes('<script src='))
  const previous=Object.fromEntries(Object.entries(panels).map(([k,v])=>[k,v.report]))
  const detailed=page(panels,{...info,previous})
  assert.match(detailed,/v\.before\[1\]/)
  assert.match(detailed,/"before":\[\d+,\d+\]/)
  assert.equal(panels.duel.report.all.before,undefined)
  assert.ok(!page(panels).includes('同图换用 V13.0'))
  assert.throws(()=>page(panels,{...info,current:sha('a mismatched set')}))
})
