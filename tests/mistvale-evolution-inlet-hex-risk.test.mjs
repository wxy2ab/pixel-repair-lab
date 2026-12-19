import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {merge,pool,best,summarize,readRisk,root} from '../scripts/mistvale-evolution-inlet-hex-risk.mjs'
import {creditEnd} from '../scripts/mistvale-evolution-inlet-hex-late.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {vector,risk,families} from '../scripts/mistvale-evolution-inlet-hex-vector.mjs'
import {vector as old} from '../scripts/mistvale-evolution-inlet-corridor-view.mjs'
import {bank} from '../scripts/mistvale-evolution-inlet-corridor-fit.mjs'

const frame=(round,offset=round*3)=>({i:1,seat:0,id:12,round,offset,x:{base:{players:2,round}},damage:0,killed:0})
const group=points=>({i:1,players:2,terrain:'a',points})

test('append only the same board in order, keeping games finished before turn 15',()=>{
  const start=[group([frame(7),frame(14)])],after=[group([frame(15),frame(22)])]
  assert.deepEqual(merge(start,[group([])]),start)
  assert.deepEqual(merge(start,after)[0].points.map(t=>t.round),[7,14,15,22])
  assert.equal(start[0].points.length,2)
  for(const wrong of [{i:2},{terrain:'b'},{players:3},{points:[frame(14)]},{points:[frame(23)]},
    {points:[frame(16,3)]},{points:[frame(16),frame(16,90)]},{points:[{...frame(19),id:11}]}])
    assert.throws(()=>merge(start,[{...after[0],...wrong}]))
})
test('end retaliation applies to the issuer, misses and off-target events excluded',()=>{
  const p={id:6,orders:0,damage:0,strikes:0,skills:0,killed:0}
  creditEnd(p,{kind:'end'},[{kind:'strike',target:6,damage:3},{kind:'strike',target:7,damage:6},
    {kind:'skill',target:6,damage:2},{kind:'strike',target:6,damage:0}],false)
  assert.deepEqual(p,{id:6,orders:0,damage:5,strikes:1,skills:1,killed:1})
})
test('duel and multiplayer choose separately, ties break in declared order',()=>{
  assert.deepEqual([2,3,4].map(pool),['duel','multi','multi'])
  assert.throws(()=>pool(1))
  const scores=Object.fromEntries(['frozen',...families,'groupPath','groupSurge'].map(k=>[k,{logLoss:.3}]))
  assert.equal(best(scores),'frozen')
  scores.groupSurge.logLoss=.29
  assert.equal(best(scores),'groupSurge')
  scores.groupPath.logLoss=.29
  assert.equal(best(scores),'groupPath')
  scores.legacy={logLoss:.2}
  assert.equal(best(scores),'groupPath')
})
test('use the calibration quota with all ties, never recalculate it on holdout',()=>{
  const rows=[.95,.75,.75,.45,.42,.39,.32,.24,.15,.1,.05].map((p,j)=>({i:j,hits:+(j===2),scores:{m:p}}))
  const cal=summarize(rows,'m')
  assert.deepEqual([cal.threshold,cal.quota,cal.alerts,cal.caught],[.75,2,3,1])
  const tail=summarize(rows.slice(3),'m',cal.threshold)
  assert.deepEqual([tail.threshold,tail.alerts,tail.caught,tail.recall,tail.precision],[.75,0,0,null,null])
})
test('all 7–14 inputs unchanged and extension preserves the actual round',()=>{
  const db=bank()
  let count=0
  for(const g of [...db.train,...db.cal,...db.test])for(const {x} of g.points)for(const k of families){
    assert.deepEqual(vector(k,x),old(k,x))
    count++
  }
  assert.equal(count,29544)
  const x=structuredClone(db.train[0].points[0].x)
  for(let round=15;round<=22;round++){
    x.base.round=round
    for(const k of families)assert.equal(vector(k,x)[1],(round-10)/4)
  }
  x.base.round=23
  assert.throws(()=>vector('approach',x))
})
test('sealed export matches calibration selections and includes no private game data',
  {skip:!existsSync(join(root,'summary.json'))},()=>{
    const s=get(root,'summary'),ticket=get(root,'ticket'),release=get(root,'release')
    assert.deepEqual([s.ticket,s.release],[digest(ticket),digest(release)])
    assert.deepEqual(readRisk(3),readRisk(4))
    const x=bank().train[0].points[0].x
    for(const n of [2,3,4]){
      const m=readRisk(n)
      assert.deepEqual(Object.keys(m).sort(),['damage','hurt','killed','threshold'])
      for(const label of ['hurt','killed']){
        assert.deepEqual(Object.keys(m[label]).sort(),['kind','w'])
        const g=pool(n),selection=best(ticket.evaluation[label][g])
        assert.equal(selection,ticket.primary[label][g])
        const cut=m[label==='hurt'?'damage':'threshold']
        assert.equal(cut,ticket.evaluation[label][g][selection].threshold)
        for(const when of ['early','late']){
          const q=s.report[label][n][when]
          assert.equal(q.chosen.threshold,cut)
          assert.deepEqual(q.chosen,q[selection])
        }
        assert.ok(Number.isFinite(risk(m[label],x)))
      }
    }
  })
