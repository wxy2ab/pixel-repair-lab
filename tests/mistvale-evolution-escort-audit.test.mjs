import test from 'node:test'
import assert from 'node:assert/strict'
import {ownRound,inside,planned,incoming,shotRole,settle,summarize,aggregate}
  from '../scripts/mistvale-evolution-escort-audit.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'

const M=runtime()
const unit=(id,type,x,y,side=0)=>({id,type,x,y,z:0,hp:30,side})
const mark=(stage,id,offset,mode='hold')=>({stage,offset,escort:true,round:7,mode,
  action:{kind:stage==='fire'?'attack':'move',id},forecast:{foe:{x:0,y:0}}})
const rear=unit(2,'archer',1,3,2),front=unit(3,'infantry',1,2,2)
const shooter=unit(1,'archer',1,0)
const pair={rear:2,guard:3,front:[1,2,0],back:[1,3,0],adjacent:true}
const s={gold:[1,1,1,1],units:[shooter,rear,front]}
const action={kind:'attack',id:1,target:2,attack:0}
function engine(yes=true,magic=false){
  return {distance:M.distance,canScreen:M.canScreen,preview:()=>({attacker:{
    magic,tactics:yes?[{label:{en:'Screen'},percent:-25}]:[]}})}
}
test('response window follows physical seats across a round boundary',()=>{
  assert.equal(ownRound(1,8,2),7)
  assert.equal(inside(0,7,2,7),false)
  assert.equal(inside(3,7,2,7),true)
  assert.equal(inside(1,12,2,7),true)
  assert.equal(inside(2,12,2,7),false)
  assert.equal(inside(2,7,2,null),false)
})
test('only immediate rear then guard or explicit rear fire can identify a tandem',()=>{
  const [p]=planned([mark('rear',2,9),mark('guard',3,10)])
  assert.deepEqual([p.moved,p.rear,p.guard],[9,2,3])
  const [q]=planned([mark('guard',3,10),mark('fire',2,11)])
  assert.deepEqual([q.moved,q.rear],[null,2])
  const [unknown]=planned([mark('wallGuard',3,10,'wall'),mark('wallStrike',2,11,'wall')])
  assert.equal(unknown.rear,null)
  const [shelter]=planned([mark('screen',3,10,'shelter')])
  assert.ok(shelter.shelter)
  assert.equal(shelter.moved,null)
  assert.equal(planned([mark('rear',2,9)]).length,0)
  assert.equal(planned([mark('rear',2,7),mark('guard',3,10)])[0].rear,null)
})
test('real engine ray must agree with the -25 Screen tactical effect',()=>{
  const hit=incoming(engine(),s,3,1,action)
  assert.deepEqual(hit.guards,[3])
  assert.ok(hit.screened)
  assert.equal(shotRole(M,s,pair,hit).rearReason,'screened')
  assert.throws(()=>incoming(engine(false),s,3,1,action))
  assert.equal(incoming(engine(true,true),s,3,1,action),undefined)
  assert.equal(incoming(engine(),s,1,1,action),undefined)
  assert.equal(incoming(engine(),s,2,1,action),undefined)
  assert.equal(incoming(engine(),s,3,1,{...action,kind:'skill'}),undefined)
  assert.equal(incoming(engine(),{...s,units:[{...shooter,y:2},rear]},3,1,action),undefined)
})
test('distinct reasons for no modifier on the recorded rear including the wrong ray',()=>{
  const options=[['apart',{...front,y:5}],['direction',{...front,y:4}],
    ['ineligible',{...front,type:'gryphon'}],['absent',{...front,hp:0}]]
  for(const [label,other] of options){
    const board={...s,units:[shooter,rear,other]}
    const hit=incoming(engine(false),board,3,1,action)
    const reason=shotRole(M,board,pair,hit)
    assert.equal(reason.rearReason,label)
    assert.equal(reason.paired,false)
  }
  const screened=shotRole(M,s,pair,{target:9,guards:[3]})
  assert.equal(screened.defended,true)
  assert.equal(screened.paired,false)
  assert.equal(screened.rearReason,null)
  assert.equal(shotRole(M,s,pair,{target:3,guards:[]}).atGuard,true)
})
test('staying in formation requires both members to retain their cells',()=>{
  const p={...pair}
  settle(s,p)
  assert.equal(p.held,true)
  settle({units:[{...rear,x:2},front]},p)
  assert.equal(p.guardStayed,true)
  assert.equal(p.held,false)
  settle({units:[rear]},p)
  assert.equal(p.guardStayed,false)
})
test('one ranged order contributes once, regardless of strikes or eligible guards',()=>{
  const replay={turns:1,pairs:[],orders:[],units:[],hash:'p',
    shots:[{screened:true,guards:[2,3],strikes:4,landed:1}]}
  const one=summarize([replay])
  assert.deepEqual([one.shots,one.screened,one.strikes,one.coveredStrikes],[1,1,4,4])
  const rows=[{evidence:{start:7,mode:'wing'},trial:replay,control:{...replay,shots:[],hash:'q'}},
    {evidence:{start:null,mode:'wing'},trial:replay,control:replay}]
  const {all}=aggregate(rows)
  assert.deepEqual([all.games,all.triggered,all.changed,all.extraScreen],[2,1,1,1])
})
