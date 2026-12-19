import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {extend} from '../scripts/mistvale-evolution-beacon-cover-early.mjs'
import {totals} from '../scripts/mistvale-evolution-beacon-cover-timing.mjs'

const afterShot={round:8,side:0,units:[{id:3,side:0,hp:12,mp:4}]}
const order={kind:'move',id:3,x:3,y:4,z:0}
const shot={kind:'attack',id:1,target:2,attack:0}
function fixture(mode,next){
  const notes=[],events=[],memory={calls:0},seen=[]
  const driver={next(v){
    seen.push(v.units[0].mp)
    return [shot,next,{kind:'end'}][memory.calls++]
  }}
  const ctx={notify:e=>events.push(e)}
  const agent=extend({},ctx,driver,afterShot,mode,notes,(M,v,list)=>{
    assert.deepEqual(list,[shot])
    return {action:order}
  })
  return {agent,events,notes,seen,memory}
}
test('Early insertion preserves the original queue, and hold only masks movement in the planner',()=>{
  for(const mode of ['free','hold']){
    const next={kind:'move',id:9,x:5,y:2,z:0}
    const {agent,events,notes,seen,memory}=fixture(mode,next)
    assert.equal(agent.next(),shot)
    assert.equal(agent.next(),order)
    assert.equal(memory.calls,1)
    assert.equal(agent.next(),next)
    assert.equal(agent.next().kind,'end')
    assert.equal(notes.length,1)
    assert.equal(events.length,1)
    assert.deepEqual(seen,mode==='hold'?[4,0,0]:[4,4,4])
    assert.equal(afterShot.units[0].mp,4)
  }
})
test('A conflicting held-guard move is rejected before execution',()=>{
  const {agent}=fixture('hold',order)
  agent.next();agent.next()
  assert.throws(()=>agent.next(),/Incompatible held command/)
})
const home='training/mistvale/evolution/beacon-cover/'
const scan='scan/ab4b422cccdc6f1314dc493fe499c067600099b5756e7bb7288646ae603418e3/'
const games='games/b3a48d7fb19a349743bded8d12332ce4fd602d0157f11badf3bb90994894bb7d/'
const report='report/f207b6458a0a127e1ddbb368745f900910779be4f8c9c0f7e50b2cb2dd38d04d/'
const timing='timing/0677e7b72a32c2d7a610b7bd1a5968426f07586aa779356a5ac2f130324496e3/'
const early='early/7ca0bcccf8e5a51fa9598f3ec1bc5336ccd69511ddfd4cff79065265b9184958/'
const read=f=>JSON.parse(readFileSync(home+f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(home+f+'.json.gz')))
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const sealed=x=>existsSync(home+x+'summary.json')
test('324 decisions link to 30 legal end-of-turn interventions and all reversal receipts',
  {skip:!sealed(report)},()=>{
    const source=read(scan+'rows'),scores=read(games+'summary'),data=read(report+'rows')
    assert.equal(source.length,324)
    assert.equal(hash(source),scores.reference)
    assert.equal(data.length,30)
    assert.equal(hash(data),read(report+'summary').hash)
    assert.equal('report/'+hash(read(report+'summary'))+'/',report)
    for(const t of data){
      const {link,data:d,observed}=pack(games+'games/'+t.id)
      assert.equal(link,t.link)
      assert.equal(link,hash([t.key,d,observed]))
      assert.deepEqual(observed[0].offer,source[t.j].decision.offer)
      assert.deepEqual(d.trace[t.offset],[t.seat,t.round,t.offer.action])
      assert.deepEqual(d.trace[t.offset+1],[t.seat,t.round,{kind:'end'}])
      assert.ok(t.offer.cost>0&&t.offer.cost<=t.offer.mp)
      assert.deepEqual(t.beforeReply.initial,t.afterReply.initial)
      if(t.offer.type==='screen')assert.ok(t.offer.physical&&!t.offer.magic)
    }
    const flips=data.filter(t=>t.before.win!==t.after.win)
    assert.equal(flips.length,6)
    assert.deepEqual(read(games+'repeated'),{source:hash(scores),ids:flips.map(t=>t.id),links:flips.map(t=>t.link)})
  })
test('Early versus late feasible windows are measured on the same cases',{skip:!sealed(timing)},()=>{
    const r=read(timing+'rows'),s=read(timing+'summary')
    assert.equal(hash(r),s.hash)
    assert.equal('timing/'+hash(s)+'/',timing)
    const {earlyReady,endReady,lost,gained}=totals(r)
    assert.deepEqual([earlyReady,endReady,lost,gained],[8,1,8,1])
  })
test('Both early continuations are archived without merging duplicates or ignoring failures',
  {skip:!sealed(early)},()=>{
    const plan=read(early+'plan'),rows=read(early+'rows'),s=read(early+'summary')
    assert.equal('early/'+hash(plan)+'/',early)
    assert.equal(hash(rows),s.hash)
    assert.equal(rows.length,16)
    for(const t of rows){
      const {link,log,data,error}=pack(early+t.mode+'/'+t.id)
      assert.equal(t.link,link)
      assert.equal(link,hash([t.key,data,log,error]))
      if(error){assert.equal(t.after,null);continue}
      assert.deepEqual(data.trace[t.offset],[t.seat,t.round,t.offer.action])
      assert.equal(t.offer.shot,true)
      assert.equal(data.trace[t.offset-1][2].id,t.offer.target)
      if(t.mode==='hold')assert.equal(t.left,false)
    }
    assert.deepEqual(read(early+'repeated'),{summary:hash(s),
      links:rows.filter(t=>t.after&&t.after.win!==t.before.win).map(t=>t.link)})
  })
