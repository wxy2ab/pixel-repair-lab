import test from 'node:test'
import assert from 'node:assert/strict'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {campaignPanel} from '../scripts/mistvale-evolution-campaign-panel.mjs'
import {boards} from '../scripts/mistvale-evolution-rank-boards.mjs'

// Reverse the development permutation without opening any arena or results.
function preimage(seed){
  assert.ok(seed>=0x80000000&&seed<0xc0000000)
  function divide(x,m){
    let inv=1n
    for(let k=0;k<5;k++)inv=BigInt.asUintN(30,inv*(2n-m*inv))
    return Number(BigInt.asUintN(30,BigInt(x)*inv))
  }
  let x=seed-0x80000000
  x=divide(x^(x>>>15),0x735a2d97n)
  x=divide(x^(x>>>13)^(x>>>26),0x21f0aaadn)
  return x^(x>>>15)
}

function counts(rows,...columns){
  const labels=Map.groupBy(rows,r=>columns.map(k=>r[k]).join('/'))
  return [...labels.values()].map(a=>a.length).sort((a,b)=>a-b)
}

function economy(c){
  if(!c.townLimits)return 'open'
  return ['actions','build','trade','train','craft','project'].every(k=>c.townLimits[k]===1)?'strict':'mixed'
}
function forbidGames(t){
  for(const name of ['v1312Turn','v1313Turn'])t.mock.method(M,name,()=>assert.fail('Unexpected play'))
}

test('Independent development ranges, all seats and consistent worker assignments',t=>{
  forbidGames(t)
  const old=campaignPanel(),maps=new Set(),terrain=new Set(),seeds=new Set(),digests=new Set()
  for(const task of old.tasks.filter(t=>!t.seat)){
    const {row}=old.load(task)
    assert.equal(preimage(row.config.seed),49152+task.i)
    terrain.add(row.terrain)
    seeds.add(row.config.seed)
  }
  for(const batch of [0,1,19,16383]){
    const panel=boards(batch),worker=boards(batch,{worker:true})
    assert.equal(panel.hash,worker.hash)
    assert.deepEqual(panel.tasks,worker.tasks)
    assert.equal(panel.tasks.length,108)
    digests.add(panel.hash)
    for(const [i,tasks] of Map.groupBy(panel.tasks,t=>t.i)){
      const {row}=panel.load(tasks[0]),c=row.config,players=c.sides
      assert.ok(i>=36*batch&&i<36*(batch+1))
      assert.equal(i%3,players-2)
      assert.equal(row.i,i)
      assert.equal(row.split,'dev')
      assert.equal(row.rival,'v1312')
      assert.equal(preimage(c.seed),batch*65536+49216+i%36)
      assert.equal(c.race,c.races[0])
      assert.equal(new Set(c.races).size,players)
      assert.deepEqual(tasks,Array.from({length:players},(_,seat)=>({i,players,seat})))
      for(const task of tasks){
        const expected={row:{...row,seat:task.seat},pool:{champion:empty()}}
        assert.deepEqual(panel.load(task),expected)
        assert.deepEqual(worker.load(task),expected)
      }
      maps.add(i)
      seeds.add(c.seed)
      terrain.add(row.terrain)
    }
  }
  assert.equal(maps.size,144)
  assert.equal(digests.size,4)
  assert.equal(seeds.size,168)
  assert.equal(terrain.size,168)
})

test('Each batch balances faction, map rules, fog, economy and resource supply',t=>{
  forbidGames(t)
  const binary=['mode','size','victory'],thirds=['economy','fog','richness']
  for(const batch of [0,1,2,16383]){
    const panel=boards(batch)
    const rows=panel.tasks.filter(t=>!t.seat).map(task=>{
      const {row:{config:c}}=panel.load(task)
      return {...c,economy:economy(c)}
    })
    for(const [n,maps] of Map.groupBy(rows,r=>r.sides)){
      assert.equal(maps.length,12)
      assert.equal(new Set(maps.map(c=>c.races.toSorted().join())).size,12)
      for(let seat=0;seat<n;seat++){
        const factions=maps.map(c=>c.races[seat]).sort()
        assert.deepEqual(factions,[0,0,1,1,2,2,3,3,4,4,5,5])
      }
      assert.deepEqual(counts(maps,...binary),[1,1,1,1,2,2,2,2])
      for(const x of binary)for(const y of binary)if(x!==y)assert.deepEqual(counts(maps,x,y),[3,3,3,3])
      for(const x of thirds){
        assert.deepEqual(counts(maps,x),[4,4,4])
        for(const y of binary)assert.deepEqual(counts(maps,x,y),Array(6).fill(2))
        for(const y of thirds)if(x!==y)assert.deepEqual(counts(maps,x,y),[1,1,1,1,1,1,2,2,2])
      }
      assert.equal(maps.filter(r=>r.economy==='strict'&&r.fog==='all'&&r.victory==='eliminate').length,1)
      assert.deepEqual(maps.filter(r=>r.economy==='mixed').map(r=>r.townLimits.actions).sort(),[1,2,3,4])
    }
    assert.deepEqual(counts(rows,...binary),[4,4,4,4,5,5,5,5])
    for(const x of thirds)for(const y of thirds)if(x!==y)assert.deepEqual(counts(rows,x,y),Array(9).fill(4))
    const cities=rows.filter(r=>r.mode==='city')
    assert.deepEqual(counts(cities,'project'),[4,4,5,5])
    assert.deepEqual(counts(cities,'buildings'),[3,3,4,4,4])
  }
})

test('An assignment cannot mutate its source or access another batch',t=>{
  forbidGames(t)
  for(const batch of [-1,1.5,16384,'0',null,NaN])assert.throws(()=>boards(batch),/Invalid development batch/)
  const panel=boards(0,{worker:true}),first={...panel.tasks[0]}
  const result=panel.load(first),saved=structuredClone(result)
  result.row.config.races.reverse()
  result.pool.champion.stage=3
  panel.tasks[0].seat=1
  assert.deepEqual(panel.load(first),saved)
  assert.equal(panel.hash,boards(undefined,{worker:true}).hash)
  for(const patch of [{i:-1},{i:36},{i:'0'},{seat:2},{seat:0.5},{players:4}]){
    assert.throws(()=>panel.load({...first,...patch}),/outside ranking/)
  }
  assert.throws(()=>boards(1,{worker:true}).load(first),/outside ranking/)
})
