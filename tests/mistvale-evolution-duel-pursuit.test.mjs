import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {dir,readPursuit,roots,tally} from '../scripts/mistvale-evolution-duel-pursuit.mjs'

const branch=(arm,link,win)=>({source:arm==='matrix'?'duel':'opening',chain:[{arm}],
  link,result:{win,actions:7}})
const ids=['1-1','2-1','3-1','4-1']
const rows=[
  {id:ids[0],j:0,history:[branch('matrix','a',true)]},
  {id:ids[1],j:1,history:[branch('early','b',false),branch('early','c',true),branch('rush','d',true)]},
  {id:ids[2],j:2,history:[branch('matrix','e',false)]},
  {id:ids[3],j:3,history:[]}
]

test('preserve old wins, retain all successes, count a recovered seat only once',()=>{
  const originals=structuredClone(rows)
  const result=tally(ids,rows,['c','d','a'],200)
  assert.deepEqual(rows,originals)
  assert.deepEqual(result.newWins,ids.slice(0,2))
  assert.deepEqual(result.remaining,ids.slice(2))
  assert.deepEqual(result.library.map(t=>t.link),['a','c'])
  assert.deepEqual(result.confirmed,['a','c','d'])
  const {stats:s}=result
  assert.deepEqual([s.won,s.first,s.wins,s.attempts,s.actions],[202,2,3,5,35])
  assert.deepEqual(s.bySource.opening,{attempts:3,wins:2,first:1,actions:21})
  assert.equal(s.byArm.rush.first,0)
  assert.equal(s.byArm.rush.wins,1)
})

test('reject missing replays, extra victories, reused links and shuffled seat identities',()=>{
  for(const links of [[],['a','c'],['a','c','d','e'],['a','d','d']])
    assert.throws(()=>tally(ids,rows,links))
  assert.throws(()=>tally(ids,[...rows].reverse(),['a','c','d']))
  const same=structuredClone(rows)
  same[1].history[2].link='a'
  assert.throws(()=>tally(ids,same,['a','c','a']))
  assert.throws(()=>tally([...ids,ids[0]],[...rows,rows[0]],['a','c','d','a']))
})

const skip=!existsSync(join(dir,'summary.json'))&&'Optional sealed first-round archive'
test('first-round controls and every parent chain are bound to a frozen training seat',{skip},()=>{
  const db=roots(),{rows,plan,summary,library,remaining}=readPursuit()
  assert.equal(db.rows.length,78)
  assert.equal(digest(db),'56cda22279537847c75987ee81906437365c70bace89e6e7a9fede41835b8fd0')
  assert.equal(digest(summary),'5cb662eff02a4180d86b422fdaad9b7686c7d443ab2abd09803acdfb5c107d0d')
  assert.equal(digest(plan),summary.plan)
  assert.deepEqual(summary.newWins,['1-64','6-117','8-43','8-113','8-114'])
  assert.equal(summary.stats.won,951)
  assert.deepEqual([remaining.length,library.length,summary.confirmed.length],[73,5,7])
  const seen=new Set()
  for(const [i,{id,j,history}] of rows.entries()){
    const r=db.rows[i]
    assert.equal(i,j)
    assert.equal(r.id,id)
    assert.equal(remaining.includes(id),!history.some(t=>t.result.win))
    for(const h of history){
      assert.equal(h.input,digest([r.base.hash,r.proof,h.chain]))
      assert.ok(!seen.has(h.input))
      seen.add(h.input)
      const [{point,arm}]=h.chain
      assert.deepEqual(r.base.trace[point.offset],[r.proof.row.seat,point.round,point.original])
      assert.equal(h.result.issued,point.options[arm].length)
      assert.equal(summary.confirmed.includes(h.link),h.result.win)
    }
  }
  assert.equal(seen.size,174)
})
