import assert from 'node:assert/strict'
import test from 'node:test'
import {history,status,inspect} from '../scripts/mistvale-evolution-beacon-cover-policy.mjs'
import {confirm} from '../scripts/mistvale-evolution-beacon-cover-games.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
const unit=(id,x,type,side=0)=>({id,x,y:0,z:0,type,hp:32,mp:3,side,acted:false})
const distance=(p,q)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y)
const t=unit(1,4,'bow'),a=unit(2,0,'enemy',1),u=unit(3,6,'line')
const shot={kind:'attack',id:1,target:2,attack:0}
function arena({magic=false,origin=1,landing=3,guard=u,seen=true}={}){
  const s={units:[t,a,guard],phase:'playing',round:4,seat:0,side:0,config:{},gold:[0,0]}
  const M={distance,formation:p=>p.type,v4Visible:v=>v,skillTurn(){},
    stats:()=>({mp:3,hp:32,reach:3,attacks:[{magic}]}),groundPower:()=>1,evasion:()=>40,
    moves:()=>[{x:landing,y:0,z:0,cost:2,path:[]}],mapOf:()=>({tiles:['........']}),
    canScreen:(att,victim,g)=>g.side===victim.side&&g.type==='line'&&distance(g,victim)===1&&
      distance(att,g)===distance(att,victim)-1,
    preview:b=>{
      assert.equal(b.units.find(p=>p.id===2).x,origin)
      assert.equal(b.units.find(p=>p.id===3).x,landing)
      return {attacker:{tactics:seen?[{label:{en:'Screen'}}]:[]},distance:3}
    }}
  return {M,s,pairs:[{id:a.id,target:t.id,actor:1,x:origin,y:0,attack:0}]}
}
function offer(options,list=[shot]){
  const {M,s,pairs}=arena(options)
  return inspect(M,s,pairs,list)
}
test('A guard nearer the forecast shot than its firing ally can screen a physical arrow',()=>{
  const trial=offer()
  assert.equal(trial.reason,'screen')
  assert.equal(trial.offer.shot,true)
  assert.equal(trial.offer.target,1)
  assert.equal(trial.offer.action.id,3)
  assert.equal(offer({landing:5}).offer,null)
  assert.notEqual(offer({seen:false}).reason,'screen')
  assert.notEqual(offer({magic:true}).reason,'screen')
  assert.equal(offer({origin:3}).reason,'block')
})
test('An attacker stays put even if it regains MP, and no leader is drafted as a guard',()=>{
  const trial=offer({},[shot,{kind:'attack',id:3,target:2}])
  assert.equal(trial.reason,'spent')
  assert.equal(offer({guard:{...u,mp:0}}).reason,'no-mp')
  assert.equal(offer({guard:{...u,acted:true}}).reason,'spent')
  const {M}=arena()
  M.skills={cast:{kind:'attack'}}
  const used=history(M,[{kind:'skill',skill:'cast',id:3}])
  assert.ok(used.fired.has(3))
  assert.deepEqual(status(M,[u,unit(4,5,'leader'),unit(5,3,'bow')],used).ready,[])
})
test('Exactly one movement precedes end, with no attacked-guard or earlier divergence',()=>{
  const action=offer().offer.action
  const decision={offset:1,round:4,offer:{action}}
  const reference={trace:[[0,4,shot],[0,4,{kind:'end'}]]}
  const data={events:[{offset:1,round:4,action,stage:'cover'}],
    trace:[reference.trace[0],[0,4,action],reference.trace[1]]}
  const check=()=>{data.hash=traceHash(data.trace);confirm(decision,0,reference,data,[{round:4,offer:{action}}])}
  check()
  data.trace[0]=[0,4,{kind:'end'}]
  assert.throws(check)
  data.trace[0]=reference.trace[0]
  data.trace[2]=[0,4,action]
  assert.throws(check)
  data.trace[2]=reference.trace[1]
  data.trace[0]=reference.trace[0]=[0,4,{...shot,id:3}]
  assert.throws(check)
})
