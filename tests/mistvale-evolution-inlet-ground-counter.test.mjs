import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {menu,root as lines} from '../scripts/mistvale-evolution-inlet-ground-line.mjs'
import {root as timings} from '../scripts/mistvale-evolution-inlet-ground-retime.mjs'
import {root as ground} from '../scripts/mistvale-evolution-inlet-ground-play.mjs'
import {proposals,root as counters} from '../scripts/mistvale-evolution-inlet-ground-counter.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
test('Counterattacks are proposed around own contact with enemy leader, preserving the full defence',()=>{
  const q=menu(5)[6]
  const attack=target=>({kind:'attack',target})
  const trace=[[0,4,attack(1)],[1,4,attack(1)],[1,5,attack(2)],[1,7,attack(1)]]
  const p=proposals(q,trace,1,new Set([1]))
  assert.equal(p.length,6)
  assert.ok(p.every(t=>t.q===q))
  assert.deepEqual([...new Set(p.map(t=>t.at))],[7,6])
  assert.deepEqual(proposals(q,trace,1,new Set([9])),[])
})
test('Selected paired layouts have verified unique command counts, including all repeated losses',()=>{
  const first=get(timings,'summary'),line=get(lines,'summary'),counter=get(counters,'summary')
  assert.equal(first.key,digest(get(timings,'plan')))
  assert.equal(line.key,digest(get(lines,'plan')))
  assert.equal(counter.stamp,digest(get(counters,'plan')))
  const maps=[1,2,3,4].map(n=>get(ground,'map-'+n).index)
  const distinct=new Map(maps.map(t=>[t.i,new Set(t.record.traces.map(y=>y.hash))]))
  for(const t of first.rows)distinct.set(t.i,new Set([...get(timings,'plan').jobs.find(j=>j.map.i===t.i).existing,
    ...t.entries.map(e=>e.y)].map(y=>y.hash)))
  for(const t of [...line.pages[0].trials,...counter.results]){
    const hashes=distinct.get(t.i)
    assert.equal(t.novel,!hashes.has(t.y.hash))
    hashes.add(t.y.hash)
  }
  assert.deepEqual([...distinct.values()].map(h=>h.size),[13,13,30,3])
  assert.equal(first.rows[1].entries.find(t=>t.effect==='rescue').q.at,5)
  assert.equal(get(join(ground,'pair-2'),'closed').stats.strict,1)
  assert.equal(counter.results.some(t=>t.y.win),false)
})
