import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {analyze,merge} from '../scripts/mistvale-evolution-rank-results.mjs'
import {winners} from '../scripts/mistvale-evolution-rank-confirm.mjs'
import {record} from '../scripts/mistvale-evolution-branch-search.mjs'
import {best} from '../scripts/mistvale-evolution-relay-learn.mjs'

const root={stage:7,i:5,id:'7-5',index:1,origin:'original',menu:'menu',count:3,players:2,rootActions:45}
const play=(link,win=true)=>({stage:7,i:5,seat:1,players:2,program:{base:link},stream:0,combat:12,
  rounds:9,losses:2,actions:40,edits:3,timeout:false,win,hash:'path-'+link,link,share:win?1:0,alive:win})
function panel(){
  const a=play('a'),b=play('b',false),c=play('c')
  const schedule=[{...root,draw:1,ranked:{program:a.program},random:{program:b.program}}]
  const plan={cohort:'7',key:'cut',schedule}
  const pair={key:digest(plan),rows:[{...root,draw:1,ranked:[a],random:[b]}]}
  const guide={group:'7',key:'cut',sources:{'45':'A','123':'B','8':'C','6':'D'},
    schedule:[{...root,choice:{index:2},program:c.program}]}
  const result={key:digest(guide),games:[c]}
  return ['7',plan,pair,guide,result]
}
test('retain all winning witnesses and count the same map exactly once',()=>{
  const rows=merge(...panel()),{stats,union}=analyze(rows)
  assert.deepEqual(union.won,['7-5'])
  assert.deepEqual(union.unique.guided,[])
  assert.equal(stats.guidedVsRanked.all.both,1)
  assert.equal(stats.guidedVsRandom.all.gained,1)
  assert.equal(union.actions,120)
  assert.deepEqual(winners(rows).map(t=>t.game.arm),['ranked','guided'])
  rows[0].guided=rows[0].ranked
  assert.deepEqual(winners(rows).map(t=>t.game.arm),['ranked'])
  assert.throws(()=>analyze(rows.concat(rows)))
})
test('reject same-sized plans with a different menu, origin, label or program',()=>{
  for(const patch of [{menu:'changed'},{origin:'other'},{i:6},{choice:{index:3}},{program:{base:'b'}}]){
    const input=panel()
    Object.assign(input[3].schedule[0],patch)
    input[4].key=digest(input[3])
    assert.throws(()=>merge(...input))
  }
  const input=panel()
  input[3].sources['7']='cut'
  input[4].key=digest(input[3])
  assert.throws(()=>merge(...input))
})
test('a losing child cannot evict a win and later improvements use the current best',()=>{
  const row=[play('start',false)]
  const save=t=>record(root,row,t,'base')
  assert.equal(save(play('a')).accepted,true)
  assert.equal(save(play('b',false)).accepted,false)
  const shorter=save({...play('c'),rounds:8,losses:10})
  assert.equal(shorter.prior,'a')
  assert.equal(shorter.improvement,true)
  const cheaper=save({...play('d'),rounds:8,losses:9})
  assert.equal(cheaper.prior,'c')
  assert.equal(cheaper.improvement,true)
  assert.equal(save({...play('d'),rounds:8,losses:9}).duplicate,true)
  assert.equal(best(row),4)
  assert.throws(()=>save({...play('e'),stream:1}))
  assert.throws(()=>save({...play('f'),combat:99}))
  assert.throws(()=>save({...play('g'),stage:4}))
})
