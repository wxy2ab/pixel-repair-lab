import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {coverage,difference,run,summarize,validateMaps} from '../scripts/mistvale-evolution-cairn-effects.mjs'

const lose={hash:'original',win:false,timeout:true},win={hash:'one',win:true,timeout:false}
function record(results){
  return {i:5,results,early:false,events:{gather:{},brace:{},keep:{}},...coverage(results)}
}
test('three labels do not imply three trials or multiple rescues',()=>{
  const same=record({base:lose,gather:win,brace:win,keep:lose})
  const exclusive=record({base:lose,gather:lose,brace:lose,keep:win})
  const two=record({base:lose,gather:win,brace:{...win,hash:'two'},keep:lose})
  const identical=record({base:win,gather:win,brace:win,keep:win})
  const x=summarize([same,exclusive,two,identical])
  assert.equal(same.exclusive,null)
  assert.equal(exclusive.exclusive,'keep')
  assert.equal(x.sharedSame,1)
  assert.equal(x.sharedRescue,2)
  assert.deepEqual([x.one,x.two,x.three,x.distinct,x.newPaths,x.unchanged],[1,2,1,8,4,1])
  assert.deepEqual([x.rescued,x.newWins,x.distinctRescueWins],[3,4,4])
  assert.throws(()=>record({base:lose,gather:{...win,hash:lose.hash},brace:win,keep:win}))
})
test('preserve old losses, including timeouts; only count original non-wins as rescues',()=>{
  const x=summarize([record({base:win,gather:lose,brace:lose,keep:lose}),
    record({base:win,gather:lose,brace:lose,keep:{...win,hash:'new'}})])
  assert.equal(x.rescued,0)
  assert.equal(x.allLost,1)
  assert.equal(x.versions.keep.exclusive,0)
  assert.equal(x.versions.keep.loss,1)
  assert.equal(x.versions.brace.timeout,2)
  assert.equal(x.newWins,1)
})
test('first changed action uses global command offset, not a policy label',()=>{
  const move={kind:'move',id:8},rally={kind:'skill',skill:'rally',id:1}
  const path=(t,r=7,s=0)=>({d:{trace:[[1,6,move],[0,7,move],[s,r,t]]},reasons:new Map([[2,'rally']])})
  const a=path(move)
  a.reasons.clear()
  assert.equal(difference(a,path({id:8,kind:'move'}),0),null)
  const d=difference(a,path(rally),0)
  assert.deepEqual([d.offset,d.round,d.before.reason,d.after.reason,d.after.action],[2,7,null,'rally',rally])
  assert.throws(()=>difference(a,path(rally,7,1),0))
  assert.throws(()=>difference(a,path(rally,8),0))
  assert.throws(()=>difference(a,{d:{trace:a.d.trace.slice(0,2)}},0))
})
test('reject partial rotations, duplicate terrain, or a different development block',()=>{
  const maps=[2,3,4,2,3,4].map((players,k)=>{
    const seats=Array.from({length:players},(_,j)=>j)
    return {index:14801,i:14801*36+k,players,seats,terrain:String(k),
      config:{races:seats,sides:players,seed:0x80000000+k,victory:'leaders'}}
  })
  validateMaps(maps,14801,14801,true)
  assert.throws(()=>validateMaps(maps,14801,14801,false))
  assert.throws(()=>validateMaps(maps,14802,14802,true))
  assert.throws(()=>validateMaps(maps.slice(1),14801,14801,true))
  assert.throws(()=>run('later'))
  maps[1].terrain=maps[0].terrain
  assert.throws(()=>validateMaps(maps,14801,14801,true))
})
test('the two complete training series recompute one non-duplicated report',()=>{
  const {all,pairs}=run('study',true)
  assert.deepEqual([all.seats,all.maps,all.base,all.newPaths,all.rescued],[216,72,71,374,33])
  assert.deepEqual([all.one,all.two,all.three,all.distinctRescueWins],[49,112,55,47])
  assert.deepEqual(Object.values(all.versions).map(t=>t.exclusive),[0,3,11])
  assert.deepEqual(pairs.keepVsBrace,{same:70,changed:146,gain:15,loss:15})
  const csv=file=>readFileSync(new URL('../training/mistvale/evolution/cairn-effects/study/'+file+'.csv',import.meta.url),'utf8')
  assert.equal(csv('首次分歧').trimEnd().split('\r\n').length,1+6*216)
  assert.equal(csv('逐席走法').trimEnd().split('\r\n').length,217)
  assert.match(csv('场景汇总'),/独有救回席/)
})
