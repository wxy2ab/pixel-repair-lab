import assert from 'node:assert/strict'
import test from 'node:test'
import {campaignPanel} from '../scripts/mistvale-evolution-campaign-panel.mjs'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {boardSeed} from '../scripts/mistvale-evolution-arena.mjs'

// Invert the development permutation to test separation from *all* old
// panel indices, without generating or looking at any archived games.
function index(seed){
  function divide(x,odd){
    let inv=1n
    for(let i=0;i<5;i++)inv=BigInt.asUintN(30,inv*(2n-odd*inv))
    return Number(BigInt.asUintN(30,BigInt(x)*inv))
  }
  assert.ok(seed>=0x80000000&&seed<0xc0000000)
  let x=seed-0x80000000
  x=divide(x^(x>>>15),0x735a2d97n)
  x=divide(x^(x>>>13)^(x>>>26),0x21f0aaadn)
  return x^(x>>>15)
}
const strict=c=>['actions','trade','build','train','craft','project'].every(k=>c.townLimits?.[k]===1)
const counts=(rows,k)=>Object.values(Object.groupBy(rows,c=>c[k])).map(a=>a.length).sort()

test('All development maps use a disjoint seed range and rotate every physical seat',t=>{
  for(const name of ['v1312Turn','v1313Turn'])t.mock.method(M,name,()=>assert.fail('No play in panel construction'))
  for(const n of [2,3,4])for(const id of [0,1,101,16383])for(const i of [0,57,16383]){
    assert.equal(index(boardSeed('dev',id,i,n)),id*65536+3*i+n-2)
  }
  const p=campaignPanel(),worker=campaignPanel({worker:true})
  assert.equal(p.hash,worker.hash)
  assert.deepEqual(p.tasks,worker.tasks)
  assert.equal(p.tasks.length,72)
  const maps=[]
  for(const [i,tasks] of Map.groupBy(p.tasks,t=>t.i)){
    const {players}=tasks[0],{row}=p.load(tasks[0])
    assert.equal(i,maps.length)
    assert.equal(row.i,i)
    assert.equal(row.split,'dev')
    assert.equal(row.rival,'v1312')
    assert.equal(row.config.sides,players)
    assert.equal(index(row.config.seed),49152+i)
    assert.equal(row.config.race,row.config.races[0])
    assert.equal(new Set(row.config.races).size,players)
    assert.deepEqual(tasks,Array.from({length:players},(_,seat)=>({i,players,seat})))
    for(const task of tasks){
      const actual=p.load(task)
      assert.deepEqual(actual,{row:{...row,seat:task.seat},pool:{champion:empty()}})
    }
    maps.push(row)
  }
  assert.equal(new Set(maps.map(m=>m.terrain)).size,24)
  assert.equal(new Set(maps.map(m=>m.config.seed)).size,24)
  assert.deepEqual(worker.load(p.tasks[71]),p.load(p.tasks[71]))
  const configs=maps.map(m=>m.config)
  assert.deepEqual(counts(configs,'fog'),[8,8,8])
  assert.deepEqual(counts(configs,'richness'),[8,8,8])
  assert.deepEqual(counts(configs.flatMap(c=>c.races.map(race=>({race}))),'race'),Array(6).fill(12))
  for(const n of [2,3,4]){
    const group=configs.filter(c=>c.sides===n)
    assert.equal(group.length,8)
    assert.equal(new Set(group.map(c=>[c.size,c.mode,c.victory].join('/'))).size,8)
    for(const k of ['fog','richness'])assert.deepEqual(counts(group,k),[2,3,3])
    for(const k of ['mode','victory'])for(const subset of Object.values(Object.groupBy(group,c=>c[k])))
      assert.deepEqual(counts(subset,'fog'),[1,1,2])
    assert.equal(group.filter(strict).length,2)
    assert.equal(group.filter(c=>!c.townLimits).length,2)
    assert.equal(group.filter(c=>strict(c)&&c.fog==='all'&&c.victory==='eliminate').length,1)
    for(let seat=0;seat<n;seat++)assert.equal(new Set(group.map(c=>c.races[seat])).size,6)
  }
})

test('Assignments cannot alter a later lookup or add an unscheduled seat',()=>{
  const p=campaignPanel({worker:true}),task={...p.tasks[0]}
  const a=p.load(task),b=structuredClone(a)
  a.row.config.races.reverse()
  a.pool.champion.stage=9
  p.tasks[0].players=4
  assert.deepEqual(p.load(task),b)
  for(const patch of [{i:-1},{i:24},{i:'0'},{players:4},{seat:-1},{seat:2},{seat:'0'}]){
    assert.throws(()=>p.load({...task,...patch}),/outside campaign/)
  }
})
