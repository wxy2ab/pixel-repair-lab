// Verify the two targeted search records without playing new games.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
function audit(folder,key,count,cut,wins){
  const dir=join(home,'../inlet-bridge-'+folder,key)
  const plan=get(dir,'plan'),{map,seat}=plan,rows=get(dir,'rows'),old=get(dir,'legacy'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),digest(rows),digest(old),rows.length,old.length],[key,summary.hash,summary.legacyHash,count,wins])
  assert.equal(new Set(rows.map(e=>e.result.hash)).size,count)
  const shared=new Set(),traces=[]
  for(const t of rows){
    const {one,link}=verified(dir,key,map,seat,t.arm)
    assert.deepEqual([link,one.data.combat,one.data.repairs,one.data.hash,one.data.trace.length],[t.link,plan.combat,[],t.result.hash,t.result.actions])
    const trace=one.data.trace
    shared.add(digest(trace.slice(0,cut)))
    assert.ok(t.common>=cut)
    traces.push(trace)
    if(t.result.win){
      const alt=old.find(row=>row.arm===t.arm+'-legacy')
      assert.ok(alt.same&&alt.result.win)
      const other=verified(dir,key,map,seat,alt.arm)
      assert.equal(other.link,alt.link)
      assert.equal(digest(other.one),digest(one))
    }
  }
  assert.equal(shared.size,1)
  assert.equal(rows.filter(t=>t.result.win).length,wins)
  return {rows,traces}
}
const first=audit('haven-run','174ee7606aec3158c8ad5a8bd2dac2062717e64cd98c41e9d322747a6327c3ee',12,491,0)
const second=audit('haven-press','3c5238036070aff28ded773f31aaf84b3402b95e1c29af99594982b9777a6c40',2,491,2)
assert.equal(first.rows.filter(t=>t.reached).length,8)
for(const t of first.rows){
  assert.equal(t.distance,t.q.radius)
  assert.equal(t.protections.includes('veilmist'),t.q.mist)
  assert.equal(t.reached,t.q.lane!=='first')
}
for(const trace of second.traces)assert.equal(prefix(first.traces[0],trace),591)
assert.deepEqual(second.rows.map(t=>t.after.map(k=>k.left)),[[46,21,0],[30,4,0]])
const third=audit('harrier','2346d1d5dc12dde661dbd330ba689c13f05a00ce30ba0f05e187bddfb9cf095b',8,527,0)
const fourth=audit('harrier-flank','611c1dc2c58c6dcc0c206890f04debfb1664923edb433afc01947a058e59066a',2,527,1)
for(const trace of [...third.traces,...fourth.traces]){
  assert.deepEqual(trace.slice(0,548),third.traces[0].slice(0,548))
  assert.ok(trace.some(([k,r,b])=>k===2&&r===9&&b.op==='craft'&&b.type==='skyhorn'))
}
for(const [i,t] of fourth.rows.entries()){
  const wave=t.actions.filter(e=>e.round===9)
  const doses=wave.filter(e=>e.action.kind==='use'&&e.action.item==='elixir')
  assert.deepEqual([13,15].map(id=>doses.filter(e=>e.action.id===id).length),[[2,2],[1,3]][i])
  assert.deepEqual([wave[0].funds,wave.at(-1).funds],[136,0])
}
assert.deepEqual(fourth.rows[0].report.own.slice(-3).map(t=>t.left),[31,6,0])
assert.deepEqual(fourth.rows[0].commands,[8,10,10])
assert.deepEqual(fourth.rows[1].report.incoming.map(t=>t.left),[2,0])
console.log('Verified 24 search traces, 3 matching legacy victories and both paired comparisons.')
