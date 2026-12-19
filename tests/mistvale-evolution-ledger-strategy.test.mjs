import test from 'node:test'
import assert from 'node:assert/strict'
import {eligible,hold,profile,taste} from '../scripts/mistvale-evolution-ledger-play.mjs'
import {select,ledgerVector,advise} from '../scripts/mistvale-evolution-ledger-policy.mjs'
import {portable,ranking,update} from '../scripts/mistvale-evolution-ledger-learn.mjs'
import {predict} from '../scripts/mistvale-evolution-ledger-cycle.mjs'
import {search,budget} from '../scripts/mistvale-evolution-ledger-retry.mjs'
import {validate,continuation} from '../scripts/mistvale-evolution-ledger-games.mjs'
import {routes} from '../scripts/mistvale-evolution-ledger-gale.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const board={round:6,players:4,cap:1,fog:true,army:7,heroes:1,ranged:4,guards:0,healers:1,
  ready:5,enemies:3,fronts:1,danger:1,near:6,hp:1,evade:30,gold:16,stocks:{crystal:2,gem:3},
  points:3,mobility:0,potion:0,remaining:1}
const offer={action:{kind:'recruit',type:'archer',x:4,y:5,z:0},cost:{gold:14},
  unit:{hp:26,reach:3,mp:5,heal:0,fly:false,damage:20}}
const p={board,original:offer,choices:{
  draft:{action:{kind:'hireHero',hero:'redon'},cost:{gold:11},unit:{...offer.unit,reach:1,hp:42}},
  save:{cost:{gold:0}}}}
const loss={actions:650,hash:'a',win:false,timeout:false,rounds:15,losses:3}
const win={actions:950,hash:'b',win:true,timeout:false,rounds:14,losses:2}
const t={seat:0,index:34,i:12,players:4,terrain:'local',point:{proposal:p},
  results:{base:loss,draft:win,save:loss,supply:loss}}
test('only a real recruitment payment can trigger edits',()=>{
  assert.equal(eligible(3,offer.action),false)
  assert.equal(eligible(6,offer.action),true)
  assert.equal(eligible(9,{kind:'attack'}),false)
})
test('reserving one payment preserves the real wallet, inventory, enemy and future income',()=>{
  const v={gold:[16,7],bag:{potion:1},eco:{stocks:[{wood:5,gem:2},{wood:1}]}}
  const before=structuredClone(v),cost={gold:14,wood:2,gem:2}
  const q=hold(v,cost)
  assert.deepEqual(q.gold,[2,7])
  assert.deepEqual(q.eco.stocks,[{wood:3,gem:0},{wood:1}])
  assert.deepEqual(v,before)
  assert.equal(hold({...v,gold:[19,7]},cost).gold[0],5)
  assert.equal(hold(v,{gold:21}).gold[0],0)
  assert.deepEqual(q.bag,v.bag)
})
test('a vulnerable commander increases the relative value of a protective recruit',()=>{
  const a={...offer.unit,hp:50},b={...offer.unit,hp:20},cost={gold:15}
  const margin=v=>taste(a,cost,v)-taste(b,cost,v)
  assert.ok(margin(board)>margin({...board,guards:2}))
  assert.equal(profile({attacks:[{damage:3,strikes:2},{damage:4,strikes:4}]}).damage,16)
})
test('public vectors ignore identities and outcomes; no phantom actions',()=>{
  const q=ledgerVector(p,'draft')
  assert.equal(q.length,41)
  assert.ok(q.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
  assert.deepEqual(q,ledgerVector({...p,seat:3,seed:4,winner:0,board:{...board,terrain:'x'}},'draft'))
  assert.throws(()=>ledgerVector(p,'supply'))
  assert.throws(()=>ledgerVector({...p,board:{...board,gold:NaN}},'save'))
  assert.equal(select({},p),'base')
  assert.equal(select({},null),'base')
  assert.equal(advise({supply:{w:[],minimum:-1}},p).action,'base')
})
test('predictions are committed before fitting the block; sparse heads stay inactive',()=>{
  const one=update({},[t])
  assert.deepEqual(portable(one),{})
  const net=update(one,Array(16).fill(t)),player=portable(net)
  assert.deepEqual(Object.keys(player),['draft','save'])
  assert.deepEqual(Object.keys(player.draft),['w','minimum'])
  assert.equal(one['live/draft'].n,1)
  assert.equal(select(player,p),'draft')
  const [a,b]=predict(net,{rows:[t,{...t,results:{...t.results,draft:loss,save:win}}]})
  assert.equal(a.choice,b.choice)
  assert.deepEqual(a.first,b.first)
  assert.notEqual(a.results.learned.hash,b.results.learned.hash)
  player.draft.w[0]=-100
  assert.equal(select(portable(net),p),'draft')
  assert.throws(()=>update(net,[{...t,results:{base:loss}}]))
})
test('optimizer uses only legitimate alternatives and pays for every completed duplicate',()=>{
  const net=update({},Array(20).fill(t)),ranking0=ranking(net,p,'base',loss)
  assert.equal(ranking0[0].name,'draft')
  assert.deepEqual(ranking(net,p,'draft',win).map(x=>x.name).sort(),['base','save'])
  const rows=predict(net,{rows:[t,{...t,point:null}]})
  const {totals:q}=budget(rows,2,1000)
  assert.equal(q.save.repeat,1)
  assert.equal(q.save.spent,1600)
  assert.equal(q.ranked.spent,950)
  assert.equal(q.ranked.rescued,1)
  assert.equal(q.joint.start,1)
  assert.equal(q.joint.won,1)
})
test('unfinished retries spend the cap and cannot solicit another result',()=>{
  let reads=0
  const r=search(loss,['draft','save'],()=> 'save',()=>{reads++;return null},350,2)
  assert.equal(reads,1)
  assert.equal(r.cost,350)
  assert.equal(r.partial,'save')
  assert.equal(r.winner,null)
  assert.throws(()=>search(loss,['draft'],()=> 'draft',()=>win,100,1))
  assert.throws(()=>search(loss,['draft'],()=> 'save',()=>win,1000,1))
})
test('replay verification rejects any pre-payment change and records subsequent operations',()=>{
  const prefix=[1,5,{kind:'end'}],draft=p.choices.draft.action
  const point={round:6,offset:1,proposal:p},old={terrain:t.terrain,combat:9,trace:[prefix,[0,6,offer.action]]}
  const trace=[prefix,[0,6,draft],[0,6,{kind:'attack'}],[0,6,offer.action],[0,6,{kind:'end'}]]
  const game={log:[{round:6,mode:'draft',proposal:p}],data:{...old,trace,hash:traceHash(trace),
    events:[{offset:1,stage:'ledger',reason:'draft',round:6,action:draft}],result:{commands:[4,1],winner:0,losses:[0,0],rounds:6}}}
  assert.ok(validate(t,old,point,'draft',game).win)
  const turn=continuation(game.data,t,point)
  assert.ok(turn.repeated)
  assert.equal(turn.counts.attack,1)
  const altered=structuredClone(game)
  altered.data.trace[0][1]++
  assert.throws(()=>validate(t,old,point,'draft',altered))
})
test('same-layer detachments recalculate goals from remaining visible objectives',()=>{
  const M={distance:(u,v)=>Math.abs(u.x-v.x)}
  const line=[1,2,9,10].map(x=>({x,id:x,hp:25,mp:5}))
  const range=new Map(line.map(u=>[u,{hp:25,mp:5,reach:2}]))
  const c={range,line,ranked:[{side:1,goal:{x:0},guarded:0},{side:2,goal:{x:11},guarded:0}]}
  const two=routes(M,c,true)
  assert.equal(new Set(two.map(t=>t.objective.side)).size,2)
  assert.equal(new Set(two.map(t=>t.u.id)).size,4)
  assert.equal(new Set(routes(M,c,false).map(t=>t.objective.side)).size,1)
  c.ranked[0].goal=null
  assert.ok(routes(M,c,true).every(t=>t.objective.side===2))
})
