import assert from 'node:assert/strict'
import test from 'node:test'
import {boundary,samePrefix,sample,summary,read,frozen} from '../scripts/mistvale-evolution-inlet-lance-pivot-audit.mjs'

const eq=assert.deepEqual
function game(){
  return {terrain:'t',combat:23,trace:[[0,1,{kind:'move'}],[1,1,{kind:'end'}],
    [0,5,{kind:'end'}],[1,5,{kind:'wait'}],[1,5,{kind:'end'}]]}
}
test('use the actual seat decision boundary, including opponents already active that round',()=>{
  const a=game(),b=game()
  eq(boundary(a,1).cut,3)
  eq(boundary(a,2),{cut:-1,prefix:null})
  b.trace[3][2]={kind:'buy'}
  samePrefix(a,b,1,3,{kind:'buy'})
  eq(boundary(a,1),boundary(b,1))
  assert.throws(()=>samePrefix(a,b,1,3,{kind:'move'}))
  assert.throws(()=>samePrefix(a,b,1,4))
  assert.throws(()=>samePrefix(a,{...b,combat:24},1,3))
  assert.throws(()=>samePrefix(a,{...b,terrain:'x'},1,3))
  b.trace[2][2]={kind:'recruit'}
  assert.throws(()=>samePrefix(a,b,1,3))
  assert.notEqual(boundary(a,1).prefix,boundary(b,1).prefix)
})
const t={i:1,index:184,seat:0,terrain:'board',rule:'leaders',race:1,invest:{round:1,players:2},
  mode:'rescue',results:{base:{win:true}}}
const snap={x:{round:5},stats:{cash:1},preview:{guild:null,line:null},order:['line','base','guild']}
const y=(win,hash,timeout=false)=>({win,hash,timeout})
const outcomes={line:y(true,'a'),guild:y(true,'b'),base:y(false,'c'),continue:y(false,'c')}
test('only decision-time features enter input and labels use a fixed order',()=>{
  const row=sample(t,'foundry',snap,'prefix',3,outcomes)
  eq(row.input,{opening:'foundry',rule:'leaders',race:1,invest:t.invest,
    enlist:{x:snap.x,stats:snap.stats,preview:snap.preview}})
  eq(Object.keys(row.results),['continue','base','guild','line'])
  assert.throws(()=>sample(t,'foundry',snap,'prefix',3,{...outcomes,order:0}))
  assert.throws(()=>sample(t,'foundry',snap,'prefix',3,{base:outcomes.base}))
  assert.throws(()=>sample(t,'base',snap,'prefix',3,outcomes))
  assert.throws(()=>sample(t,'caravan',{...snap,x:{round:4}},'prefix',3,outcomes))
})
test('a seat rescued by two tails counts once, and timeouts are losses',()=>{
  const a=sample(t,'caravan',snap,'prefix',3,outcomes)
  const b=sample({...t,seat:1},'foundry',snap,'second',3,{...outcomes,
    continue:y(true,'a'),guild:y(false,'d',true)})
  const s=summary([a,b])
  eq([s.seats,s.fullSeatMaps,s.rescuable,s.atRisk],[2,1,1,1])
  eq([s.guild.gained,s.guild.lost,s.guild.net,s.guild.newTimeouts],[1,1,0,1])
  eq([s.line.identical,s.base.identical],[1,1])
  eq(summary([a,a]).fullSeatMaps,0)
})
test('reader rejects unbounded or unpinned visits before reading archives',()=>{
  for(const through of [-1,0,1.2,3889])assert.throws(()=>read({...frozen,through}))
  assert.throws(()=>read({through:1}))
})
