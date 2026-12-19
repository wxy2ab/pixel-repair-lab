import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {source} from '../scripts/mistvale-evolution-fork-source.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {home} from '../scripts/mistvale-evolution-duel-book.mjs'
import {path} from '../scripts/mistvale-evolution-duel-games.mjs'
import {duration} from '../scripts/mistvale-evolution-duel-duration.mjs'

const M=runtime()
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)
const train=existsSync(join(home,'train','offers.json.gz'))?path('train'):null
let db
function archive(label,j,arm,check){
  const file=train&&join(train.dir,'traces',j+'-'+arm+'.json.gz')
  const skip=(!file||!existsSync(file))&&'Optional training trace'
  test(label,{skip},()=>{
    const {data,input,link}=packed(file)
    const {point}=train.b.rows[j].events[0]
    db??=source('search-0',{worker:true})
    const record=db.load(db.tasks[j])
    assert.equal(input,digest([record.base.hash,record.proof,[{point,arm}]]))
    assert.equal(link,digest([input,data]))
    const before=digest([record,data,point])
    const odds=[]
    const instrumented={...M,exchangeOdds(a,b,forecast){
      const hit=M.exchangeOdds(a,b,forecast)
      odds.push({a:a.id,b:b.id,hit})
      return hit
    }}
    const t=duration(instrumented,record,data,point,arm)
    assert.equal(digest([record,data,point]),before)
    assert.equal(odds.length,t.total.count*2)
    assert.equal(t.total.count,t.events.length)
    for(const field of Object.keys(t.total))close(t.total[field],t.immediate[field]+t.later[field])
    for(const [i,e] of t.events.entries()){
      assert.deepEqual(data.trace[e.offset].slice(0,2),[e.actor,e.round])
      assert.equal(data.trace[e.offset][2].kind,'attack')
      assert.ok(e.ownAttack?e.actor===record.proof.row.seat:e.defender===record.proof.row.seat)
      const a=odds[2*i],b=odds[2*i+1]
      assert.deepEqual([a.a,a.b,b.a,b.b],[e.id,e.target,e.id,e.target])
      const sign=e.ownAttack?1:-1
      close(e.net,sign*((a.hit.dealt-a.hit.taken)-(b.hit.dealt-b.hit.taken)))
      close(e.lethal,sign*((a.hit.kill-a.hit.loss)-(b.hit.kill-b.hit.loss)))
      close(e.net,e.withStatus.net-e.withoutStatus.net)
      close(e.lethal,e.withStatus.lethal-e.withoutStatus.lethal)
    }
    check(t,data,record,point)
  })
}

test('ordinary attacks and unrelated skills do not use a retrospective label',()=>{
  for(const a of [{kind:'attack',id:1,target:7},{kind:'skill',skill:'channel'}]){
    assert.equal(duration(M,null,null,{options:{matrix:[a]}},'matrix'),null)
  }
})

archive('the same recipient attacks after expiry, but only two actual exchanges count',0,'reset',
  (t,data,record,point)=>{
    assert.deepEqual([t.skill,t.round,t.caster,t.target],['aim',13,4,5])
    assert.deepEqual(t.events.map(e=>e.offset),[166,201])
    assert.deepEqual([t.immediate.count,t.later.count],[1,1])
    assert.ok(data.trace.some(([,n,a])=>n===15&&a.kind==='attack'&&a.id===5))
    assert.deepEqual(t.ends,[{id:5,reason:'expired',offset:259,round:15,seat:0}])
    close(t.total.net,3.685820878992029)
    assert.throws(()=>duration(M,record,{...data,hash:'changed'},point,'reset'))
  })
archive('the recipient can counter on a later turn and is then removed',11,'matrix',t=>{
  assert.equal(t.immediate.count,0)
  assert.deepEqual(t.events.map(e=>[e.round,e.ownAttack,e.counter]),[[10,true,true],[10,false,true]])
  assert.equal(t.events[1].target,t.target)
  assert.ok(t.events[1].dealt>0)
  assert.equal(t.ends[0].reason,'gone')
  assert.equal(t.ends[0].offset,t.events.at(-1).offset)
  close(t.total.net,7.983653765087162)
})
archive('round equality still covers an earlier physical seat before the recipient turn',47,'matrix',t=>{
  assert.deepEqual(t.events.map(e=>[e.offset,e.round,e.actor]),[[521,18,1],[637,19,0]])
  assert.deepEqual(t.ends,[{id:64,reason:'expired',offset:645,round:19,seat:1}])
  close(t.total.net,1.383567845540905)
})
archive('rotating past the caster keeps the status until the next recipient turn, excluding rival fights',
  102,'matrix',t=>{
    assert.equal(t.round,10)
    assert.equal(t.skipped,3)
    assert.deepEqual(t.events.map(e=>[e.offset,e.round,e.actor,e.defender]),[[808,11,0,1]])
    assert.deepEqual(t.ends,[{id:23,reason:'expired',offset:963,round:12,seat:0}])
    close(t.total.net,.06812)
  })
