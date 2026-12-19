import test from 'node:test'
import assert from 'node:assert/strict'
import {proposal,shortlist} from '../scripts/mistvale-rl-rank.mjs'
import {summary} from '../scripts/mistvale-rl-q.mjs'
import {A,S,network} from '../scripts/mistvale-rl-actor.mjs'
import {groupedPlayer} from '../scripts/mistvale-rl-group.mjs'
import {rankedPlayer} from '../scripts/mistvale-rl-ranked.mjs'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {sample,random} from '../scripts/mistvale-rl-menu.mjs'

test('same cap and class counts, unsupported actions stay, tied scores preserve proposal',()=>{
  const all=[{kind:'end'},...Array.from({length:400},(_,i)=>({kind:i%3?'move':'attack',id:i}))]
  const slate=sample(all,random(82),48)
  const features=all.map((_,i)=>Array.from({length:A},(_,j)=>j?0:i))
  const w=Array(A).fill(0)
  const ranked=()=>shortlist(all,features,slate,proposal({weights:{move:w}}))
  assert.deepEqual(ranked(),slate)
  w[0]=1
  const out=ranked()
  assert.equal(new Set(out).size,48)
  assert.deepEqual(out.map(t=>t.kind),slate.map(t=>t.kind))
  assert.ok(out.includes(all.at(-2)))
  assert.deepEqual(out.filter(t=>t.kind!=='move'),slate.filter(t=>t.kind!=='move'))
  const moves=slate.filter(t=>t.kind==='move')
  assert.ok(moves.filter(t=>out.includes(t)).length>=Math.floor(moves.length/4))
  assert.throws(()=>proposal({weights:{move:[NaN]}}))
  assert.throws(()=>shortlist(all,[],slate,{}))
})
test('paired Q treats timeouts as no win and reports both directions separately',()=>{
  const pair=(x,y)=>[x,y].map(winner=>({
    data:{result:{winner,reason:winner===null?'timeout':'expedition'}},
    prediction:{admitted:[false,true],value:.37}
  }))
  const data=summary([pair(0,0),pair(0,1),pair(null,0),pair(1,null),pair(0,null)])
  assert.deepEqual(data.counts,[3,2])
  assert.deepEqual(data.q,[.6,.4])
  assert.deepEqual(data.timeouts,[1,2])
  assert.deepEqual(data.included,[0,5])
  assert.deepEqual([data.attackOnly,data.levelOnly,data.delta],[2,1,.2])
})

test('an empty ranking model preserves both recurrent decisions and menus in the real game',()=>{
  const rt=runtime(),g=open({seed:1452988511,sides:3,races:[0,3,5],race:0,mode:'city',size:3,
    victory:'eliminate',fog:'partial',richness:2,project:'off',buildings:6})
  try{
    const W=Array(S).fill(0),F=Array(A).fill(0)
    W[0]=.2
    F[2]=1
    const net=network({s:S,a:A,action:1,hidden:1,format:1,weights:{W,F,R:[1],K:[1,0],V:[0,1]}})
    const v=g.view(),base=[],rank=[]
    v.config.seed=0
    const args={seed:103,cap:48}
    const a=rt.mask.wrap(groupedPlayer(rt.M,net,{...args,onDecision:e=>base.push(e)}))(v)
    const b=rt.mask.wrap(rankedPlayer(rt.M,net,{...args,selector:{},onDecision:e=>rank.push(e)}))(v)
    const act=a.next(v)
    assert.deepEqual(act,b.next(v))
    assert.equal(act.kind,'move')
    assert.ok(g.act(act))
    const next=g.view()
    next.config.seed=0
    assert.deepEqual(a.next(next),b.next(next))
    assert.equal(rank.length,2)
    assert.deepEqual(base,rank)
  }finally{g.dispose();rt.close()}
})
