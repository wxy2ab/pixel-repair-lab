import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule} from '../scripts/mistvale-v12d-maps.mjs'
import {extract,compare,page} from '../scripts/report-mistvale-v12d.mjs'

const fixtures=schedule('test')
function sample(prev=false){
  return fixtures.map((g,i)=>{
    const {seed,sides=2}=g.config
    const winner=i%5===1?null:(g.seat+(prev?1:i%3))%sides
    return {...g,openingHash:String(seed).padStart(64,'1'),terrainHash:String(seed).padStart(64,'2'),
      plan:'internal-plan-not-published',x:[999],
      result:{winner,reason:winner===null?'timeout':'expedition',rounds:16,losses:Array(sides).fill(4)}}
  })
}
const encode=games=>games.map(g=>JSON.stringify(g)).join('\n')+'\n'
const current=encode(sample()),baseline=encode(sample(true).reverse())

test('Pair all seats by map and challenger, independent of file order',()=>{
  const games=extract(current,baseline)
  assert.equal(games.length,664)
  assert.equal(new Set(games.map(g=>g.seed)).size,224)
  for(const group of ['duel','tide3','tide4','dusk4','unchanged']){
    const set=games.filter(g=>g.group===group)
    assert.ok(set.length)
    const score=compare(games,set)
    const n=set[0].sides
    assert.equal(score.n,set.length)
    assert.equal(score.wins,score.gained)
    assert.equal(score.prior,0)
    assert.equal(score.lost,0)
    if(group!=='unchanged')assert.equal(score.entries,set.length*(n-1))
    assert.equal(score.wins+score.draws+score.losses,score.n)
    assert.equal(score.draws,score.timeouts)
  }
  for(const sides of [2,3,4]){
    const score=compare(games,games.filter(g=>g.sides===sides))
    assert.equal(score.losses,score.v11)
    assert.equal(score.entries,score.n*(sides-1))
  }
  const html=page(current,baseline)
  assert.doesNotMatch(html,/internal-plan-not-published|"x":\[999\]|<script src/)
  assert.match(html,/V12\.4/)
})

test('An opponent winning this game is distinct from V11 winning the selected faction in other rotations',()=>{
  const games=[0,1,2,3].map(seat=>({seed:1,seat,winner:[1,0,2,null][seat],prior:0,timeout:seat===3}))
  assert.deepEqual(compare(games,[games[0]]),{n:1,maps:1,wins:0,draws:0,timeouts:0,
    losses:1,prior:1,gained:0,lost:1,v11:1,entries:3})
  const won=compare(games,[games[2]])
  assert.equal(won.wins,1)
  assert.equal(won.gained,1)
  assert.equal(won.v11,0)
  assert.equal(won.entries,3)
  assert.equal(compare(games,[games[3]]).timeouts,1)
  assert.equal(compare(games,[]).entries,0)
})

test('Reject invalid or mismatched baseline games before producing a dashboard',()=>{
  function broken(edit){
    const g=sample(true)
    edit(g)
    assert.throws(()=>extract(current,encode(g)))
  }
  broken(g=>g.pop())
  broken(g=>g.push(g[0]))
  broken(g=>{g[0].config={...g[0].config,size:42}})
  broken(g=>{g[0].group='dusk4'})
  broken(g=>{g[0].openingHash='a'.repeat(64)})
  broken(g=>{g[0].terrainHash='b'.repeat(64)})
  broken(g=>{g[0].result.winner=100})
  broken(g=>{g[0].result.reason='timeout'})
  broken(g=>{g[0].result.losses=[-1,-1]})
})
