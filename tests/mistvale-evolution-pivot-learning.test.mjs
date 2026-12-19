import test from 'node:test'
import assert from 'node:assert/strict'
import {watchLoss,withWatch} from '../scripts/mistvale-evolution-pivot-window.mjs'
import {filter} from '../scripts/mistvale-evolution-pivot-ablate.mjs'
import {aid} from '../scripts/mistvale-evolution-pivot-policy.mjs'
import {focus} from '../scripts/mistvale-evolution-pivot-division.mjs'
import {player,fit,pick,vector,attempts} from '../scripts/mistvale-evolution-pivot-learn.mjs'
import {train,outcome,measure} from '../scripts/mistvale-evolution-pivot-fit.mjs'
import {prefix} from '../scripts/mistvale-evolution-pivot-games.mjs'
const M={mapOf:v=>({rules:{victory:v.rule??'leaders'}}),v4Visible:v=>v,explored:(v,t)=>!!t.seen}
const unit=(id,side)=>({id,side,type:'leader',hp:20,seen:true})
const turn=(ids,fog=false)=>({units:ids.map(i=>unit(i,i)),fog,gold:[0,0,0]})
const state={players:3,change:{side:2,byUs:true},fog:false,limited:true,seen:true,left:12,eta:4,
  press:.4,healthy:12,home:4,ranged:5,allies:15,income:14,gold:22,balance:1,threat:3,near:4,hp:.8,wind:0}
const res=(win,actions=900,hash='test'+win)=>({win,actions,hash,timeout:false})
const outcomes={stay:res(false),drive:res(false),reinforce:res(true),pressure:res(false),flank:res(false)}
test('fog loss of sight and an intervening opponent turn cannot certify a kill',()=>{
  const x=watchLoss(M)
  const v=turn([0,1,2],true)
  assert.equal(x.turn(v),undefined)
  x.after(v,{kind:'attack',target:2})
  assert.equal(x.turn(turn([0,1],true)),undefined)
  x.before(turn([0,1],true))
  assert.equal(x.turn(turn([0,1],true)),undefined)
})
test('an observed kill during our turn is passed to the next own turn',()=>{
  const x=watchLoss(M),v=turn([0,1,2],true),w=turn([0,1],true)
  x.turn(v)
  const a=[{kind:'skill',target:2},{kind:'end'}]
  const d=withWatch(x,{next:()=>a.shift()},v)
  assert.equal(d.next().target,2)
  assert.equal(d.next(w).kind,'end')
  assert.deepEqual(x.turn(w),{side:2,byUs:true})
})
test('a living target or a lost sight line is not a kill',()=>{
  for(const alive of [true,false]){
    const x=watchLoss(M),v=turn([0,1,2],true)
    v.units[2].seen=alive
    x.turn(v)
    x.after(v,{kind:'attack',target:2})
    x.before(alive?v:turn([0,1],true))
    assert.equal(x.turn(turn([0,1],true)),undefined)
  }
})
test('a visible third party loss creates an opportunity only in multiplayer leader mode',()=>{
  const x=watchLoss(M)
  x.turn(turn([0,1,2]))
  assert.deepEqual(x.turn(turn([0,2])),{side:1,byUs:false})
  assert.equal(x.turn({...turn([0,2]),rule:'eliminate'}),undefined)
  assert.equal(x.turn({...turn([0,2]),gold:[0,0]}),undefined)
})
test('a public outcome is never a feature even when extra fields are present',()=>{
  assert.deepEqual(vector(state),vector({...state,seed:192,seat:0,terrain:'abcd',winner:2,hash:'z'}))
  assert.throws(()=>vector({...state,balance:-1}))
})
test('cold start and no-contact outcomes keep the same default and full retry',()=>{
  assert.equal(pick({},state).primary,'stay')
  assert.equal(pick({},state).afterStay,'pressure')
  assert.deepEqual(pick({},undefined),{primary:'stay',retry:'pressure',afterStay:'pressure'})
  assert.deepEqual(train({},[{state:null,outcomes:{}}]),{})
})
test('whole-panel training leaves the old checkpoint unchanged and rewards the better response',()=>{
  const initial={},net=train(initial,Array(15).fill({state,outcomes}))
  assert.deepEqual(initial,{})
  const choice=pick(net,state)
  assert.equal(choice.primary,'reinforce')
  assert.equal(choice.afterStay,'reinforce')
  assert.notEqual(choice.retry,choice.primary)
  assert.equal(net['win/stay/reinforce'].n,15)
  assert.equal(net['win/reinforce/drive'],undefined)
  assert.equal(pick(player(net),state).primary,choice.primary)
  assert.deepEqual(Object.keys(player(net)).sort(),['play/drive','play/reinforce'])
})
test('a successful primary cannot train rescue on that route',()=>{
  const net={}
  for(let n=0;n<30;n++)
    fit(net,state,{...outcomes,stay:res(true),reinforce:res(false)})
  assert.equal(net['win/stay/flank'],undefined)
  assert.equal(pick(net,state).primary,'stay')
  assert.ok(net['play/reinforce'].w.every(Number.isFinite))
})
test('incomplete branches are rejected before the first update',()=>{
  const net={}
  assert.throws(()=>fit(net,state,{...outcomes,flank:null}))
  assert.deepEqual(net,{})
})
test('the search budget stops at a win and charges the full length of a failed prefix',()=>{
  assert.equal(attempts(outcomes,'reinforce','drive').actions,900)
  assert.equal(attempts(outcomes,'drive','reinforce').actions,1800)
  assert.throws(()=>attempts(outcomes,'stay','stay'))
})
test('a board with no decision uses the high-pressure fallback and rotates every seat',()=>{
  const rows=[0,1].map(seat=>{
    const t={i:1,seat,terrain:'map',players:2,source:res(false)}
    return outcome(t,pick({},null),{...t,results:{staged:t.source,pressure:res(true)}},{})
  })
  const s=measure(rows)
  assert.equal(s.eligible,0)
  assert.equal(s.counts.learned,2)
  assert.deepEqual(s.costs.reinforceFirst,s.costs.pressureFirst)
  assert.throws(()=>measure(rows.slice(0,1)))
})
test('factorial interventions hide the proposal only from the local optional module',()=>{
  const actor={...M,distance:()=>1,abilities:u=>u.id===1?['heal']:[],stats:()=>({hp:30,reach:2}),
    skills:{heal:{kind:'heal',reach:2}},skillPreview:()=>({amount:14}),recruitCells:()=>[{}]}
  const v=turn([1,2])
  for(const u of v.units)u.side=0
  v.units[1].hp=5
  assert.equal(aid(filter(actor,'treat'),v).target,2)
  assert.equal(aid(filter(actor,'draft'),v),undefined)
  assert.equal(filter(actor,'empty').recruitCells().length,0)
  assert.equal(actor.recruitCells().length,1)
  assert.equal(aid(actor,v).target,2)
  assert.throws(()=>filter(actor,'bad'))
})
test('division has a real alternative and scores distant visible forces by distance and strength',()=>{
  const engine={distance:(a,b)=>Math.abs(a.x-b.x)}
  const c={chief:{x:1},ranked:[{side:1,goal:{x:8},units:[{hp:80}]}]}
  assert.equal(focus(engine,c),undefined)
  c.ranked.push({side:2,goal:{x:15},units:[{hp:50}]})
  assert.equal(focus(engine,c).side,2)
})
test('prefix checker rejects different combat streams before considering outcomes',()=>{
  assert.throws(()=>prefix({},{combat:2},{data:{combat:3}},'stay'))
})
