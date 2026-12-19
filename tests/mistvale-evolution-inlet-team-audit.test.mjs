import test from 'node:test'
import assert from 'node:assert/strict'
import {evidence,involvement,situation,summary} from '../scripts/mistvale-evolution-inlet-team-audit.mjs'

const move={kind:'move',id:4,x:6,y:8},end={kind:'end'},fire={kind:'attack',id:4,target:22,attack:0}
const base={combat:72,terrain:'A',trace:[[1,5,move],[1,5,end]],hash:'same',result:{winner:0},repairs:[]}
const order=(offset,action,why='advance')=>({offset,action,why,round:5})

test('an issued order, the first changed action and the fallback can be different',()=>{
  assert.deepEqual(evidence(base,base,1,[]),{first:null,diff:null,kind:'inactive'})
  assert.deepEqual(evidence(base,base,1,[order(0,move)]),{first:0,diff:null,kind:'unchanged'})
  const changed={...base,hash:'new',trace:[[1,5,move],[1,5,fire],[1,5,end]]}
  assert.deepEqual(evidence(base,changed,1,[order(0,move)]),{first:0,diff:1,kind:'fallback'})
  assert.deepEqual(evidence(base,changed,1,[order(0,move),order(1,fire)]),{first:0,diff:1,kind:'direct'})
  assert.throws(()=>evidence(base,changed,1,[]))
  assert.throws(()=>evidence(base,changed,1,[order(1,end)]))
  assert.throws(()=>evidence(base,{...base,combat:73},1,[]))
  assert.throws(()=>evidence(base,base,1,[order(0,move),order(0,move)]))
})

test('joint fire requires two distinct attackers at one target in the same round',()=>{
  const shot={round:5,offset:1,id:4,target:22,lord:true,by:'rush',killed:false}
  const other={...shot,offset:2,id:6,by:null,killed:true}
  const orders=[order(0,move),order(1,fire,'rush')]
  const mixed=involvement(orders,[shot,other])
  assert.deepEqual([mixed.moveFire,mixed.joint,mixed.directJoint,mixed.lordKills,mixed.combinedLordKills],[1,1,0,0,1])
  const both=involvement(orders,[shot,{...other,by:'rush'}])
  assert.deepEqual([both.joint,both.directJoint,both.lordKills,both.jointKills],[1,1,1,1])
  for(const delta of [{id:4},{target:23},{round:6}])assert.equal(involvement(orders,[shot,{...other,...delta}]).joint,0)
  assert.equal(involvement(orders,[{...shot,round:6}]).moveFire,0)
})

test('a hidden lord cannot contribute to the selector snapshot',()=>{
  const c={side:0,id:1,type:'leader',x:1,hp:42}
  const u={side:1,id:2,type:'leader',x:2,hp:39}
  const P={v4Visible:s=>s,explored:(s,v)=>v.side===0,distance:(v,w)=>Math.abs(v.x-w.x),
    stats:()=>({mp:3,reach:2})}
  const live={round:3,units:[c],fog:'all'}
  assert.deepEqual(situation(P,live),situation(P,{...live,units:[c,u]}))
  assert.equal(situation(P,{...live,units:[c,u],fog:null}).danger,1)
})

test('a repeated intervention counts once for coverage, per variant for execution',()=>{
  const item={y:{win:true,hash:'same'},prefix:{kind:'direct'},charges:0,lordShots:1,lordKills:1}
  const s=summary([{i:12,seat:2,base:{outAt:9},start:{},early:[],runs:[
    {...item,arm:'focus'},{...item,arm:'paired',sameAs:'focus'}]}])
  assert.deepEqual([s.seats,s.rescued,s.all.won,s.distinct.won,s.pairs.same],[1,1,2,1,1])
  assert.deepEqual([s.baseBeforeGate.out,s.baseBeforeGate.outWithOpportunity],[1,0])
})
