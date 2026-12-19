import assert from 'node:assert/strict'
import test from 'node:test'
import {M,empty,schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {trainingBoards} from '../scripts/mistvale-evolution-routing-boards.mjs'

const modulus=2147483646n,inverse=364355975n
function index(seed){
  assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000)
  const offset=BigInt(Math.imul(1313,48271)>>>0)
  return Number((BigInt(seed)-1n-offset+modulus)*inverse%modulus)
}
function noPlay(t){
  for(const k of ['v1312Turn','v1313Turn'])t.mock.method(M,k,()=>assert.fail('Unexpected play'))
}
function counts(rows,...keys){
  const groups=Map.groupBy(rows,c=>keys.map(k=>c[k]).join('/'))
  return [...groups.values()].map(a=>a.length).sort((a,b)=>a-b)
}

test('Low training seeds use separate positions before the first River block',t=>{
  noPlay(t)
  assert.equal(104729n*inverse%modulus,1n)
  const settings={seed:1313,maps:1,evalMaps:1}
  const first=stage=>index(schedule(settings,stage,'search')[0].config.seed)
  assert.equal(first(1),0)
  assert.equal(first(8193),8192*32768)
  assert.equal(index(schedule(settings,1,'arena')[0].config.seed),16384)
  const seeds=new Set(),terrains=new Set(),hashes=new Set()
  for(const batch of [0,1,2,16383]){
    const panel=trainingBoards(batch)
    hashes.add(panel.hash)
    assert.equal(panel.tasks.length,108)
    for(const [i,tasks] of Map.groupBy(panel.tasks,t=>t.i)){
      const {row,pool}=panel.load(tasks[0])
      const {sides:players,seed}=row.config,j=i-36*batch
      assert.ok(j>=0&&j<36)
      assert.equal(row.i,i)
      assert.equal(row.split,'search')
      assert.equal(row.rival,'v1312')
      assert.deepEqual(pool,{champion:empty()})
      assert.equal(index(seed),Math.floor(batch/2)*32768+8192+36*(batch%2)+j)
      assert.ok(index(seed)<8192*32768)
      assert.ok(index(seed)%32768>=8192&&index(seed)%32768<16384)
      assert.deepEqual(tasks,Array.from({length:players},(_,seat)=>({i,players,seat})))
      for(const task of tasks)assert.deepEqual(panel.load(task),{row:{...row,seat:task.seat},pool})
      seeds.add(seed)
      terrains.add(row.terrain)
    }
  }
  assert.equal(seeds.size,144)
  assert.equal(terrains.size,144)
  assert.equal(hashes.size,4)
})

test('Each physical seat and each rule stratum is balanced without loading development maps',t=>{
  noPlay(t)
  const panel=trainingBoards(0,{worker:true})
  const rows=panel.tasks.filter(t=>!t.seat).map(task=>{
    const {config:c}=panel.load(task).row
    const strict=['actions','build','trade','train','craft','project'].every(k=>c.townLimits?.[k]===1)
    assert.equal(c.race,c.races[0])
    assert.equal(new Set(c.races).size,c.sides)
    return {...c,economy:strict?'strict':c.townLimits?'mixed':'open'}
  })
  const binary=['mode','size','victory'],thirds=['fog','richness','economy']
  for(const players of [2,3,4]){
    const maps=rows.filter(c=>c.sides===players)
    assert.equal(maps.length,12)
    assert.equal(new Set(maps.map(c=>c.races.toSorted().join('/'))).size,12)
    for(let seat=0;seat<players;seat++)assert.deepEqual(maps.map(c=>c.races[seat]).sort(),[0,0,1,1,2,2,3,3,4,4,5,5])
    for(const k of thirds){
      assert.deepEqual(counts(maps,k),[4,4,4])
      for(const b of binary)assert.deepEqual(counts(maps,k,b),Array(6).fill(2))
    }
    assert.deepEqual(counts(maps,...binary),[1,1,1,1,2,2,2,2])
    assert.equal(maps.filter(c=>c.economy==='strict'&&c.fog==='all'&&c.victory==='eliminate').length,1)
  }
  assert.deepEqual(counts(rows,...binary),[4,4,4,4,5,5,5,5])
  for(const a of thirds)for(const b of thirds)if(a!==b)assert.deepEqual(counts(rows,a,b),Array(9).fill(4))
})

test('Worker loading preserves assignments, independent inputs and batch boundaries',t=>{
  noPlay(t)
  const source=trainingBoards(),worker=trainingBoards(0,{worker:true})
  assert.equal(source.hash,worker.hash)
  assert.deepEqual(source.tasks,worker.tasks)
  const task={...source.tasks[0]},expected=source.load(task),actual=worker.load(task)
  assert.deepEqual(actual,expected)
  actual.row.config.races.reverse()
  actual.pool.champion.stage=56
  worker.tasks[0].seat=1
  assert.deepEqual(worker.load(task),expected)
  for(const batch of [-1,16384,1.5,'0',null,NaN])assert.throws(()=>trainingBoards(batch),/Invalid routing/)
  for(const patch of [{i:-1},{i:36},{i:'0'},{seat:2},{seat:.5},{players:3}])
    assert.throws(()=>source.load({...task,...patch}),/outside routing/)
  assert.throws(()=>trainingBoards(1,{worker:true}).load(task),/outside routing/)
})
