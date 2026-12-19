import assert from 'node:assert/strict'
import {test} from 'node:test'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {context} from '../scripts/mistvale-evolution-inlet-ford-native.mjs'
import {charges,search,root,report} from '../scripts/mistvale-evolution-inlet-crown-shared.mjs'
import {prepareMany} from '../scripts/mistvale-evolution-inlet-crown-shared-fork.mjs'
import {replay,audit} from '../scripts/mistvale-evolution-inlet-crown-shared-native.mjs'

test('charge the real common prefix once even when seats are not in offset order',()=>{
  const base={i:10,terrain:'A',base:'proof',b:{hash:'h',actions:100},order:['paired']}
  const a={...base,offset:45,seat:1},b={...base,offset:27,seat:0}
  const c={...base,offset:null,seat:2,order:[]}
  assert.deepEqual([...charges([a,b,c])],[[2,0],[0,27],[1,18]])
  for(const change of [{base:'other'},{terrain:'B'},{seat:1},{offset:45},{offset:null}])
    assert.throws(()=>charges([a,{...b,...change}]))
})
test('truncation pays the remaining allowance and cannot become a hit',()=>{
  const t={offset:45,b:{actions:100,win:false},order:['paired','focus','early']}
  const call=search(t,18,(a,n)=>{
    if(a==='paired')return {paid:165,y:{actions:210,win:false}}
    assert.deepEqual([a,n],['focus',17])
    return {paid:17}
  })
  assert.deepEqual([call.spent,call.hit,call.log.at(-1).status],[200,null,'cap'])
  assert.throws(()=>search(t,18,()=>({paid:15})))
})
test('all previous improvements are retained and no individual or total cost increases',()=>{
  const rows=get(root,'rows'),summary=get(root,'summary')
  assert.equal(summary.rows,digest(rows))
  const r=report(rows)
  assert.deepEqual(r,summary.all)
  assert.deepEqual([r.old.hits,r.shared.hits,r.saved,r.reinvested],[193,199,161001,75691])
  for(const t of rows){
    assert.ok(t.shared.spent<=t.old.spent&&t.old.spent<=2*t.b.actions)
    assert.deepEqual(t.shared.best.slice(0,t.old.best.length),t.old.best)
  }
})
test('real two-seat replay from one run matches finished and truncated branches',()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const rows=get(root,'rows').filter(t=>t.i===7107)
    const check=audit(replay(M,mask,rows),rows)
    assert.deepEqual([check.cost.prefix,check.cost.suffix,check.gains[0].seat],[157,1415,0])
    const {map,base}=context(7107,0)
    const session=prepareMany(M,mask,map,rows)
    try{
      for(const k of [1,0,0,1]){
        const {offset}=rows[k]
        assert.deepEqual(session.run(k,'base',5).trace,base.trace.slice(offset,offset+5))
      }
      assert.throws(()=>prepareMany(M,mask,map,[rows[0],rows[0]]))
      assert.throws(()=>prepareMany(M,mask,map,[{seat:0,offset:rows[0].offset+1}]))
    }finally{session.close()}
    assert.throws(()=>session.run(1,'base',1))
  }finally{mask.close();undo()}
})
