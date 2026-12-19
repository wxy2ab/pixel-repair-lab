import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {verified,get} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {amend,improves} from '../scripts/mistvale-evolution-inlet-revisit-rank.mjs'
import {select,summarize} from '../scripts/mistvale-evolution-inlet-fastprefix-polish.mjs'
import {source,end,inputs} from '../scripts/mistvale-evolution-inlet-fastprefix-polish-input.mjs'

const parent={link:'a',edits:[{round:18,method:'cover'},{round:21,method:'cover'}]}
const point={round:19,offset:100,was:{kind:'end'},choices:['finish','advance','cover'].map(
  (method,i)=>({method,action:{kind:'move',id:i}}))}
const mock=attempts=>select({id:162,parent,attempts},[point])
test('same cut spawns three separate siblings and the parent retains both edits',()=>{
  const original=structuredClone(parent),children=mock([])
  assert.equal(new Set(children.map(t=>digest(t.action))).size,3)
  for(const c of children){
    assert.deepEqual(c.edits,[original.edits[0],{round:19,method:c.method},original.edits[1]])
    assert.equal(c.point.offset,point.offset)
  }
  assert.deepEqual(parent,original)
})
test('reject a repeated edit combination anywhere in history or a repeated first move on this parent',()=>{
  const t=mock([])[0]
  assert.throws(()=>mock([{...t,from:'other'}]),/Duplicate archived/)
  assert.throws(()=>mock([{...t,edits:[],from:parent.link}]),/Duplicate archived/)
  assert.equal(mock([{...t,edits:[],from:'other'}]).length,3)
})

const key='f6d475b82b4cccd41b4a32afdef176de8be896c03031ca36f949861428382e65'
const dir=join(root,'training/mistvale/evolution/inlet-fastprefix/polish',key)
test('sealed SEARCH ancestry, six distinct trajectories, action prefixes and independent confirmation',
  {skip:!existsSync(dir)},()=>{
    const plan=get(dir,'plan'),summary=get(dir,'summary'),jobs=inputs(),rows=[]
    assert.deepEqual([digest(plan),plan.end,plan.source,plan.split,plan.jobs.length],[key,end,source,'search',2])
    const unique=new Set()
    for(const [j,job] of jobs.entries()){
      const {map,seat,parent,baseline,latest}=job,v=plan.jobs[j]
      assert.deepEqual([v.i,v.seat,v.edits,v.parent,v.baseline,v.latest,v.latestLink,v.branches.length],
        [map.i,seat,parent.edits,parent.link,baseline,latest,job.latestLink,3])
      assert.ok(parent.edits.length>=2&&improves(baseline,latest))
      const cuts=new Map()
      for(const {point:{round,offset},label,edits,method,action} of v.branches){
        const r=get(dir,label),{link,one,receipt}=verified(dir,key,map,seat,label),{trace,hash}=one.data
        rows.push(r)
        assert.deepEqual(edits,amend(parent.edits,{round,method}))
        assert.ok(!job.attempts.some(t=>digest(t.edits)===digest(edits)))
        assert.deepEqual([r.link,r.from,r.key,r.duplicate],[link,parent.link,key,null])
        assert.deepEqual([traceHash(trace),receipt.hash,receipt.repairs,one.data.repairs],[hash,hash,0,[]])
        assert.deepEqual(trace.slice(0,offset),parent.one.data.trace.slice(0,offset))
        assert.deepEqual(trace[offset],[seat,round,action])
        assert.notDeepEqual(trace[offset],parent.one.data.trace[offset])
        assert.equal(one.data.combat,parent.one.data.combat)
        assert.equal(r.proof.cut.offset,offset)
        if(cuts.has(offset))assert.deepEqual(r.proof.cut,cuts.get(offset))
        cuts.set(offset,r.proof.cut)
        assert.ok(!unique.has(hash))
        unique.add(hash)
        const after=terminal(one.data,seat)
        assert.deepEqual(r.after,after)
        assert.deepEqual([r.improved,r.beatLatest],[improves(baseline,after),improves(latest,after)])
        assert.deepEqual(r.confirmed,r.improved?{one:digest(one),receipt:digest(receipt),hash}:null)
      }
    }
    const {setup}=summary
    assert.deepEqual(summary,{key,hash:digest(rows),setup,...summarize(setup,rows)})
    assert.deepEqual([summary.branches,summary.wins,summary.improved,summary.beatLatest],[6,6,1,1])
    assert.deepEqual(rows.filter(t=>t.beatLatest).map(t=>[t.label,t.after.rounds,t.after.losses]),
      [['g162s3',22,7]])
  })
