import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const home='training/mistvale/evolution/beacon-hard/'
const recovery='../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/'
const branch='9c8565960bf38db8224f6ff27ea26bd87ce95164668a8dcae4be9dfafd84ed37'
const final='24a022a0328adc03755c2801626f543f998a806177cfdb27d89a29fa214c411d'
const review='review/17347fc4a4cb519410102ecb3a2a3c7f066aa65018fc7ac8902589b06ec03de8'
const key='5314e1a084e328caaaf6249e54afcc74e27aa7f995e73dd7bdcc14ffc4593bf6'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=x=>JSON.parse(readFileSync(home+x+'.json'))
const sealed=existsSync(home+recovery+final+'/summary.json')
function ledger(id){
  const {key,...body}=read(recovery+id+'/summary')
  assert.equal(key,id)
  assert.equal(digest(body),id)
  return body
}
test('Both native solutions support one new assignment, the later transfer preserves its best file',
  {skip:!sealed},()=>{
    const first=ledger(branch),second=ledger(final)
    assert.equal(second.previous,branch)
    assert.equal(first.attempts.length,47)
    assert.equal(first.extra.length,2)
    assert.deepEqual(first.added,['2-26'])
    assert.equal(first.best.find(t=>t.id==='2-26').mode,'beacon-reserve-line-36')
    assert.deepEqual(second.best,first.best)
    assert.deepEqual(second.remaining,first.remaining)
    assert.deepEqual(second.training,{total:1024,before:1011,after:1011})
    assert.equal(second.remaining.length,13)
  })
test('Every transfer links the same observed starting prefix to its actual ledger outcome',
  {skip:!sealed},()=>{
    const next=ledger(final),plan=read(key+'/plan'),rows=read(key+'/rows'),summary=read(key+'/summary')
    assert.equal(digest(plan),key)
    assert.equal(digest(rows),summary.hash)
    assert.equal(rows.length,14)
    assert.equal(next.attempts.length,rows.length)
    assert.equal(new Set(rows.map(t=>t.id)).size,7)
    assert.equal(new Set(rows.map(t=>t.actual.result.hash)).size,13)
    for(const [i,r] of rows.entries()){
      const target=plan.targets.find(t=>t.id===r.id)
      const attempt=next.attempts[i]
      const {link,data,log}=JSON.parse(gunzipSync(readFileSync(attempt.file)))
      assert.equal(r.parent,target.parent)
      assert.equal(digest([r.key,data,log]),link)
      assert.equal(attempt.link,link)
      assert.equal(r.link,link)
      assert.deepEqual(attempt.result,r.actual.result)
      assert.deepEqual(r.prefix,target.prefix)
      assert.equal(digest(data.trace.slice(0,r.prefix.n)),r.prefix.hash)
      assert.equal(attempt.result.win,false)
    }
  })
test('Gold and recruits compare the same R36–50 window across all six replay records',
  {skip:!existsSync(home+review+'/summary.json')},()=>{
    const data=read(review+'/rows'),summary=read(review+'/summary')
    assert.equal(summary.hash,digest(data))
    assert.equal(review,'review/'+digest(summary))
    assert.equal(summary.receipt,branch)
    assert.equal(data.length,6)
    for(const row of data){
      const turns=row.rounds.filter(t=>t.r<=50)
      assert.deepEqual(turns.map(t=>t.r),Array.from({length:15},(_,i)=>i+36))
      const revenue=turns.flatMap(t=>t.sales).reduce((a,b)=>a+b.gold,0)
      assert.equal(row.common.earned,revenue)
      assert.equal(row.common.recruits,turns.flatMap(t=>t.muster).length)
    }
    const wins=data.filter(t=>t.result.winner===1)
    assert.deepEqual(wins.map(t=>[t.key,t.split.index,t.result.rounds,t.result.losses[1]]),
      [['line-36',3246,55,96],['sale-40',3663,59,124]])
  })
