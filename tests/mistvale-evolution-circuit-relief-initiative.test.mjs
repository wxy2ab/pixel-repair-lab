import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {period} from '../scripts/mistvale-evolution-circuit-relief-review.mjs'
import {window} from '../scripts/mistvale-evolution-circuit-relief-initiative-games.mjs'
import {selectVolley} from '../scripts/mistvale-evolution-circuit-relief-initiative.mjs'
import {compare,statistics} from '../scripts/mistvale-evolution-circuit-relief-first.mjs'

const response=(round,dead,own=0,complete=true)=>({round,dead,own,hp:8*dead,complete,chief:10})
const before=[response(1,2),response(2,3),response(3,6),response(4,2,false,false)]

test('Switch on the first sizeable response after retaining a previous improvement',()=>{
  assert.equal(window(before).round,2)
  assert.equal(window(before,3).round,3)
  assert.equal(window(before,4),undefined)
  assert.equal(window([before[0],before[3]]).round,1)
})
test('Shorter trials do not earn fictitious zero-loss cycles',()=>{
  const t={history:before,id:'a',actual:{rank:2}},r={start:1,actual:{rank:3},id:'a',rank:-1,turns:-5}
  const next=[response(1,1),response(2,2),response(3,4,6)]
  assert.equal(period(next,1,3).full,true)
  assert.equal(period(next,2,3).full,false)
  const complete=compare(t,r,next),censored=compare(t,r,next.slice(0,2))
  assert.equal(complete.difference,-4)
  assert.equal(complete.combined,2)
  assert.equal(censored.difference,null)
  const s=statistics([complete,censored])
  assert.equal(s.pairs,1)
  assert.equal(s.fewer,1)
  assert.deepEqual(s.discordant,['a'])
  assert.equal(s.combinedMore,1)
})
test('An attack proposal may not spend the same actor or hex twice',()=>{
  const hit=(id,cell,dealt)=>({id,cell,dealt,kill:0,taken:0,safety:0,loss:0,hold:false})
  const pick=selectVolley([hit(1,'a',10),hit(2,'a',13),hit(2,'b',12),hit(1,'c',9)],35,30)
  assert.deepEqual(pick.team,[2,1])
  assert.equal(pick.expected,22)
  assert.equal(pick.first.cell,'a')
  assert.equal(selectVolley([{...hit(2,'a',5),loss:.9}],15,45),undefined)
})

const dir='training/mistvale/evolution/circuit-relief/7fe85cff9bba8bddf17bcc63f1df4089328070458b46ffa905f9869fce47e795/'
const read=k=>JSON.parse(readFileSync(dir+k+'.json'))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')

test('All archived follow-ups reproduce their selected branch up to the takeover',
  {skip:!existsSync(dir+'summary.json')},()=>{
    const plan=read('plan'),targets=read('targets'),rows=read('rows'),summary=read('summary')
    assert.equal(digest(plan),summary.key)
    assert.equal(digest(rows),summary.hash)
    assert.equal(digest(targets),plan.selection)
    assert.equal(rows.length,18)
    assert.equal(targets.filter(t=>t.opener).length,4)
    for(const [i,t] of targets.entries()){
      const r=rows[i]
      assert.equal(t.id,r.id)
      assert.equal(t.link,r.parent)
      assert.equal(r.start,t.pivot.round)
      assert.deepEqual(window(t.history,t.opener?t.opener.start+1:1),t.pivot)
      const {data,log,link}=JSON.parse(gunzipSync(readFileSync(dir+r.arm+'/'+r.id+'.json.gz')))
      assert.equal(r.link,link)
      assert.equal(link,digest([r.key,data,log]))
      assert.equal(digest(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
      assert.ok(log.every(e=>e.round>=r.start&&e.round<r.start+r.span))
      for(const e of log.filter(t=>t.team))assert.equal(e.team.length,new Set(e.team).size)
      if(r.actual.result.win){
        assert.equal(data.result.winner,t.seat)
        assert.deepEqual(read('proof-'+r.arm+'-'+r.id),{key:r.key,link:r.link})
      }
    }
  })
