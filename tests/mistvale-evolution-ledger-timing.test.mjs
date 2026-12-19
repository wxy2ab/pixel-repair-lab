import test from 'node:test'
import assert from 'node:assert/strict'
import {state,head,governor,tactic} from '../scripts/mistvale-evolution-ledger-tactic.mjs'
import {liveChoice,learn,replay,joinTrials} from '../scripts/mistvale-evolution-ledger-tempo.mjs'
import {cut} from '../scripts/mistvale-evolution-ledger-roster.mjs'
import {bank,gap,roster} from '../scripts/mistvale-evolution-ledger-team.mjs'
import {choose,evaluate} from '../scripts/mistvale-evolution-ledger-guard.mjs'
import {replay as compare,suggest} from '../scripts/mistvale-evolution-ledger-rank.mjs'
const p={round:6,players:3,fog:false,threats:0,visible:1,army:6,range:2,
  eta:2,far:6,funds:120,hp:1,canWind:true,gold:20,targets:2}
const q={...p,round:7}
const model=(p,k)=>({[head(p,k)]:{n:24,w:state(p).map((_,i)=>i?0:1)}})
const loss={win:false,timeout:false,hash:'a',actions:1600,losses:9,rounds:10}
const win={...loss,win:true,hash:'b',actions:1450}
const pos={players:3,fog:false,hero:false,limited:false,pressure:false}
const t={i:1,index:33,seat:1,players:3,terrain:'x',p:[p,q],available:['focus6','focus7','save'],
  publicState:pos,results:{base:loss,save:win,focus6:loss,split6:loss,focus7:win,split7:loss}}
test('a commitment never inspects the next turn, and waiting re-evaluates it',()=>{
  assert.equal(liveChoice(model(p,'focus'),[p,{get round(){throw Error('peek')}}]),'focus6')
  assert.equal(liveChoice(model(q,'split'),[p,q]),'split7')
  assert.equal(liveChoice(model(q,'split'),[p,null]),'base')
  const act=governor({...model(p,'focus'),...model(q,'split')})
  assert.equal(act(p),'focus');assert.equal(act(q),'base')
  assert.equal(tactic(model(q,'split'),{...q,players:2}),'base')
  assert.throws(()=>state({...q,eta:NaN}))
})
test('the label for waiting follows the actual frozen late policy, never the best outcome',()=>{
  const init={live:{},search:{},cost:{},after:{}}
  const a=learn(init,[t])
  assert.equal(a.live[head(p,'focus')].w[0],0)
  const warm=learn(init,Array(15).fill(t))
  assert.equal(tactic(warm.live,q),'focus')
  const b=learn(warm,[t])
  assert.ok(b.live[head(p,'focus')].w[0]<0)
  assert.deepEqual(init.live,{})
})
test('same-seat joins require the same baseline and round',()=>{
  const a={...t,trials:{focus:{p}}},b={...t,trials:{focus:{p:q}}}
  assert.deepEqual(joinTrials([a],[b])[0].p,[p,q])
  assert.throws(()=>joinTrials([a],[a]))
  assert.throws(()=>joinTrials([a],[{...b,results:{base:win}}]))
  assert.throws(()=>joinTrials([a],[b,b]))
})
test('later games cannot change earlier decisions or their model',()=>{
  const b={...t,index:34,i:3}
  const c={...b,results:{...b.results,focus6:win,focus7:loss}}
  const x=replay([b,t],1000),y=replay([c,t],1000)
  assert.deepEqual(x.rows[0],y.rows[0])
  assert.equal(x.history[1].before,y.history[1].before)
  assert.equal(x.rows[1].choice,y.rows[1].choice)
  assert.notDeepEqual(x.net,y.net)
})
test('bank preserves actual resources, existing supplies and enemy wallets',()=>{
  const v={gold:[58,9],eco:{stocks:[{wood:3,metal:7},{wood:9}]},bag:{elixir:1}}
  const original=structuredClone(v)
  assert.deepEqual(bank(v),{gold:[0,9],eco:{stocks:[{wood:0,metal:0},{wood:9}]},bag:v.bag})
  assert.deepEqual(v,original)
})
test('army gaps affect ranking, with original and tried orders excluded',()=>{
  const unit={damage:21,reach:1,mp:6,hp:25,heal:0,fly:false}
  const armor={role:'armor',unit,cost:{gold:12}}
  const x={count:5,ranged:4,guards:0,healers:1}
  assert.ok(gap(armor,x)>gap(armor,{...x,guards:3}))
  const M={v4Visible:v=>v,heroOffers:()=>[],recruitTypes:()=>['old','tried','new'],
    formation:()=> 'armor',twilightUnit:(_,u)=>u,stats:()=>({...unit,cost:10,attacks:[]})}
  const buy=type=>({kind:'recruit',x:3,y:4,z:0,type})
  const menu=roster(M,{gold:[14],units:[]},buy('old'),buy('tried'))
  assert.deepEqual(menu.options.map(t=>t.action),[buy('new')])
})
test('fallback cut is local to the player, after the opening and includes a full order offset',()=>{
  const action={kind:'recruit',type:'skybow'}
  const trace=[[1,1,action],[2,2,action],[1,2,{kind:'move'}],[1,2,action]]
  assert.deepEqual(cut(t,{trace},null),{step:1,round:2,offset:3,action,draft:null})
  assert.equal(cut({...t,seat:0},{trace},null),null)
})
test('a second choice cannot spend more than remains or reuse the first choice',()=>{
  const r=compare([t])
  assert.equal(r.output[0].attempts[1].cost,3000)
  assert.equal(r.output[0].attempts[1].partial,'focus7')
  assert.equal(r.output[0].attempts[1].winner,null)
  assert.equal(suggest({},pos,loss,t.available,['focus6'],100,3000),'focus7')
})
test('switching requires multiple boards and never sees results of its current batch',()=>{
  const names=['base','ranked']
  assert.equal(choose({ranked:{maps:1,gains:5,drops:0}},names),'base')
  assert.equal(choose({ranked:{maps:3,gains:3,drops:0}},names),'ranked')
  const more=[t,{...t,i:2},{...t,i:3},{...t,i:4,index:34}]
  const r=compare(more)
  const g=evaluate(more,r.output,[['focus6','focus7'],['save','focus6']])
  assert.equal(g.choices[2].attempts[0].selected,'focus6+focus7')
  assert.equal(g.choices[3].attempts[0].selected,'save+focus6')
})
