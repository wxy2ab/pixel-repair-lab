import test from 'node:test'
import assert from 'node:assert/strict'
import {fit,probability} from '../scripts/mistvale-evolution-cairn-fit.mjs'
import {urgent,responses} from '../scripts/mistvale-evolution-cairn-shelter.mjs'
import {arms,policy,improves,fixed,retry,evaluate} from '../scripts/mistvale-evolution-cairn-rank.mjs'
import {analysis,validate} from '../scripts/mistvale-evolution-cairn-roll.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

const lose={hash:'base',win:false,timeout:false,rounds:8,losses:3}
const win={...lose,hash:'won',win:true}
const context={players:2,fog:'all',richness:3}
const row=(i,overrides={},seat=0)=>({i,index:i,seat,...context,
  results:{...Object.fromEntries(['base',...arms].map(k=>[k,lose])),...overrides}})
const training=Array.from({length:30},(_,i)=>row(i,i<20?{watch:win,raider:win}:{keep:win}))

test('risk learns both signs, is reproducible, and ignores post-turn labels as features',()=>{
  const rows=Array.from({length:120},(_,i)=>({x:{range:i%6},hit:i%6<3,dead:i%6>=4}))
  const m=fit(rows),d=fit(rows,'dead')
  assert.deepEqual(m,fit(rows.map(r=>({...r,dead:!r.dead}))))
  assert.ok(probability(m,{range:1})>.7&&probability(m,{range:5})<.3)
  assert.ok(probability(d,{range:1})<.3&&probability(d,{range:5})>.7)
  assert.throws(()=>fit([{x:{range:NaN},hit:true}]))
})
test('a possible barrage alone cannot force reinforcement from a weak signal',()=>{
  const guard=(hit,dead,risk)=>urgent(responses.brace,{hit,dead,risk})
  assert.equal(guard(.09,.05,1),false)
  assert.equal(guard(.1,.05,.62),true)
  assert.equal(guard(.28,0,0),true)
  assert.equal(guard(0,.24,0),true)
})
test('winning records require a strict improvement without increasing the other cost',()=>{
  assert.ok(improves(lose,win))
  assert.ok(!improves(win,win))
  assert.ok(!improves(win,{...win,rounds:7,losses:4}))
  assert.ok(!improves(win,{...win,rounds:9,losses:1}))
  assert.ok(improves(win,{...win,rounds:7}))
  assert.ok(improves(win,{...win,losses:2}))
  assert.ok(!improves(win,{...lose,rounds:4,losses:0}))
})
test('a repeated trajectory spends budget, then retries a historically complementary execution',()=>{
  const played=[]
  const s=retry(training,context,lose,k=>{played.push(k);return k==='keep'?win:lose})
  assert.deepEqual(played,['raider','keep'])
  assert.equal(s.distinct,1)
  assert.equal(s.improved,true)
  assert.deepEqual(s.log.map(t=>t.feedback),['repeat','better'])
  assert.deepEqual(fixed(training,false),['raider','keep'])
  assert.equal(retry(training,context,lose,()=>win).log.length,1)
  assert.throws(()=>retry(training,context,lose,()=>lose,2,['brace','brace']))
})
test('routing always has an incumbent and cannot use this seat’s saved outcomes',()=>{
  assert.ok(Object.values(policy([row(0)])).every(t=>t.best==='base'))
  const a=evaluate(training,[row(31,{hold:win})])[0],b=evaluate(training,[row(31,{keep:win})])[0]
  assert.equal(a.pick,b.pick)
  assert.deepEqual(a.ordered.log.map(t=>t.next),b.ordered.log.map(t=>t.next))
  assert.equal(a.ordered.improved,false)
  assert.equal(b.ordered.improved,true)
  assert.throws(()=>evaluate(training,[row(12)]))
  assert.throws(()=>evaluate(training,[{...row(31),i:0}]))
})
test('seat rotation is mandatory for pooled paired comparisons',()=>{
  const a=evaluate(training,[row(31,{keep:win})])
  assert.throws(()=>analysis(a))
  const b=evaluate(training,[row(31,{keep:win},1)])
  const r=analysis([...a,...b])
  assert.equal(r.rescue.ordered.improved,2)
  assert.equal(r.all.arms.ranked.wins,2)
})
test('reject development outcomes, altered seats, duplicate terrain and command hash conflicts',()=>{
  const make=()=>{
    const rows=[row(0),row(0,{},1)]
    const plan={split:'search',maps:[{i:0,index:0,seats:[0,1],terrain:'tile',players:2,config:{...context,seed:1}}]}
    const games=[{i:0,seat:null,arm:'base',link:'base',result:[lose,lose]}]
    for(const t of rows){
      t.links={base:'base'}
      for(const a of arms){
        t.links[a]=a+t.seat
        games.push({i:0,seat:t.seat,arm:a,link:t.links[a],result:lose})
      }
    }
    return {plan,rows,games}
  }
  const seal=b=>{b.key=digest(b.plan);b.summary={key:b.key,hash:digest(b.rows),links:digest(b.games),repairs:0};return b}
  const seen=new Set(),b=seal(make())
  validate(b,seen)
  assert.throws(()=>validate(b,seen))
  const bad=make()
  bad.plan.split='dev'
  assert.throws(()=>validate(seal(bad),new Set()))
  const changed=make()
  changed.rows[0].seat=1
  assert.throws(()=>validate(seal(changed),new Set()))
  const fake=make()
  fake.rows[0].results.raider=fake.games[1].result={...lose,win:true}
  assert.throws(()=>validate(seal(fake),new Set()))
})
