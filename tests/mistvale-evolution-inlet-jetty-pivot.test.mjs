import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,accept} from '../scripts/mistvale-evolution-inlet-jetty-pivot.mjs'

test('identical first actions at the same prefix are skipped even when two tactics disagree in name',()=>{
  const action={kind:'attack',target:5,id:7,attack:0}
  const a={round:12,offset:1,choices:[{method:'finish',action},{method:'rotate',action}],loss:3}
  const b={...a,round:14,offset:2,loss:1}
  const trace=[[1,11,{kind:'end'}],[0,12,{kind:'end'}]]
  const spec=choose([a,b],trace,[])
  assert.equal(spec.round,12)
  assert.equal(choose([a],trace,[{spec}]),undefined)
  assert.equal(choose([a,b],trace,[{spec}]).round,14)
  assert.ok(choose([a],[[1,11,{kind:'move'}]],[{spec}]))
})
test('the next intervention preserves the strongest accepted win',()=>{
  const parent={rounds:30,losses:45,actions:1502,win:true}
  const child={...parent,rounds:25,actions:1250}
  assert.ok(accept(parent,child))
  for(const row of [parent,{...child,win:false},{...child,losses:46},{...child,actions:1510}]){
    assert.equal(accept(parent,row),false)
  }
  assert.equal(accept(child,parent),false)
})
