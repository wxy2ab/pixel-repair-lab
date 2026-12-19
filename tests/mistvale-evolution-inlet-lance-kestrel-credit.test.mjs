import {test} from 'node:test'
import assert from 'node:assert/strict'
import {empty,allow,teach,decay,decide,priority} from '../scripts/mistvale-evolution-inlet-lance-kestrel-credit.mjs'

const c={n:4,goal:'leaders',slots:2}
const win={hash:'a',win:true,timeout:false},loss={hash:'b',win:false,timeout:false}

test('no unobserved label or identical game creates opening credit',()=>{
  const bank=empty()
  for(const paid of [{base:win},{guild:loss},{base:win,guild:win}])
    assert.equal(teach(bank,c,'early','base','guild',paid),false)
  assert.deepEqual(bank,empty())
  assert.equal(decide(bank,c,'base','guild','line'),'base')
})
test('the later decision cannot override a veto or replace an opening with production',()=>{
  const bank=empty()
  teach(bank,c,'late','base','guild',{base:loss,guild:win})
  assert.equal(decide(bank,c,'caravan','base','guild'),'caravan')
  teach(bank,c,'early','caravan','base',{caravan:loss,base:win})
  assert.equal(decide(bank,c,'caravan','base','guild'),'guild')
  // The shared size and goal prior can support other continuations. Give
  // this specific pair evidence in the other direction before rejecting it.
  teach(bank,c,'late','base','line',{base:win,line:loss})
  assert.equal(decide(bank,c,'caravan','base','line'),'base')
  assert.throws(()=>decide(bank,c,'base','base','foundry'),/continuation/)
})
test('losses suspend a route without preventing recovery through paid exploration',()=>{
  const bank=empty(),ok=()=>allow(bank,c,'early','base','guild')
  const add=won=>teach(bank,c,'early','base','guild',won?{base:loss,guild:win}:{base:win,guild:loss})
  for(let i=0;i<6;i++)add(true)
  assert.ok(ok())
  add(false);add(false)
  assert.ok(!ok())
  assert.ok(priority(bank,c,'base','guild')>1)
  const before=bank.early[4].mass
  decay(bank)
  assert.ok(bank.early[4].mass<before)
  add(true)
  assert.ok(ok())
  assert.equal(priority(bank,c,'base','base'),1)
})
