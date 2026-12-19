import assert from 'node:assert/strict'
import test from 'node:test'
import {rankFrontier} from '../scripts/mistvale-evolution-frontier.mjs'

const option=(name,x={},action=null)=>({name,x,action})
const direct=option('direct')
const node=(round,kind,options,selected=0)=>({
  round,kind,options,selected,prefix:'turn'+round,origin:{offset:round*10},offset:round*10+5
})
const path=(nodes,turns=30,rounds=30)=>({
  trace:Array(300),nodes,outcome:{win:false,turns,rounds}
})
const opening=(round,x={})=>node(round,'opening',[direct,option('focus',x)])

test('Cost includes the entire turn replay and never admits an unaffordable prefix',()=>{
  const p=path([opening(8),opening(22)])
  assert.deepEqual(rankFrontier(p,new Set(),79),[])
  assert.deepEqual(rankFrontier(p,new Set(),0),[])
  assert.deepEqual(rankFrontier(p,new Set(),-1),[])
  const choices=rankFrontier(p,new Set(),80)
  assert.equal(choices.length,1)
  const [{score,...proposal}]=choices
  assert.ok(Number.isFinite(score))
  assert.deepEqual(proposal,{at:1,choice:1,kind:'opening',round:22,key:'turn22/opening',cost:80})
  assert.equal(rankFrontier(p,new Set(),220).length,2)
  assert.deepEqual(rankFrontier(path([])),[])
})

test('The same action prefix can host two decisions and be shared by distinct paths',()=>{
  const first=node(7,'strategy',[option('levy'),option('battery')])
  const second=opening(7)
  const p=path([first,second]),sibling=structuredClone(p)
  sibling.nodes[1].prefix='different'
  const tried=new Set(['turn7/opening/1'])
  assert.deepEqual(rankFrontier(p,tried).map(q=>q.key),['turn7/strategy'])
  assert.equal(rankFrontier(sibling,tried).length,2)
  tried.add('turn7/strategy/1')
  assert.deepEqual(rankFrontier(p,tried),[])
  assert.deepEqual(rankFrontier(sibling,tried).map(q=>q.key),['different/opening'])
})

test('An identical cast or opening command sequence cannot consume a second branch',()=>{
  const cast={kind:'skill',id:2,target:3,skill:'chant'}
  const same={id:2,skill:'chant',target:3,kind:'skill'}
  const next={kind:'attack',id:3,target:4,attack:0}
  const p=path([
    node(5,'assist',[option('buff',{},cast),option('debuff',{gain:9},same),direct]),
    node(7,'opening',[direct,option('one',{},[cast,next]),option('two',{},[same,next]),
      option('three',{},[next,cast])])
  ])
  const ids=tried=>rankFrontier(p,tried).map(q=>q.key+'/'+q.choice).sort()
  assert.deepEqual(ids(),['turn5/assist/2','turn7/opening/1','turn7/opening/3'])
  assert.deepEqual(ids(new Set(['turn7/opening/2'])),['turn5/assist/2','turn7/opening/3'])
})

test('Use the owner horizon, not the duration of an unrelated remnant fight',()=>{
  const nodes=[opening(6),opening(17)]
  const eliminated=rankFrontier(path(nodes,18,30))
  assert.equal(eliminated[0].round,6)
  const last=eliminated.find(q=>q.round===17)
  assert.equal(last.score,rankFrontier(path(nodes,30,18)).find(q=>q.round===17).score)
  assert.equal(rankFrontier(path(nodes,30,30))[0].round,6)
  const lethal=opening(17,{lord:1,kill:.95,damage:40,enemyHP:40})
  assert.equal(rankFrontier(path([nodes[0],lethal],18,30))[0].round,17)
})

test('Distinguish meaningful strategic changes, direct reversals and urgent assists',()=>{
  const plans=['levy','guard','battery'].map(name=>option(name,{slot:2,hall:1}))
  assert.equal(rankFrontier(path([node(5,'strategy',plans)]))[0].choice,2)
  const pressure=['reserve','finish','intercept'].map(name=>option(name,{risk:1,contact:2}))
  assert.equal(rankFrontier(path([node(5,'strategy',pressure)]))[0].choice,2)
  const options=[direct,option('buff',{netAfterMove:-10}),option('debuff',{net:2})]
  const assist=node(22,'assist',options,1)
  assert.equal(rankFrontier(path([assist]))[0].choice,0)
  options[2].x={chief:1,prevent:.8,net:2}
  assert.equal(rankFrontier(path([assist]))[0].choice,2)
})

test('Discount explored menus and spread a batch over fresh decisions without mutating inputs',()=>{
  const menu=[direct,option('focus'),option('flank'),option('volley')]
  const p=path([node(12,'opening',menu),opening(13),opening(28)])
  const saved=structuredClone(p),tried=new Set(['turn13/opening/0'])
  const q=rankFrontier(p,tried)
  assert.deepEqual(q.slice(0,2).map(t=>t.round),[13,12])
  assert.ok(q.every((t,i)=>!i||q[i-1].score>=t.score))
  assert.deepEqual(q,rankFrontier(p,tried))
  assert.deepEqual(p,saved)
  assert.deepEqual([...tried],['turn13/opening/0'])
  tried.add('turn12/opening/1')
  const again=rankFrontier(p,tried)
  assert.ok(again.find(t=>t.round===12).score<q.find(t=>t.round===12).score)
})

test('Never inspect map seed, hidden snapshots, rollout commands, RNG, or final opponent health',()=>{
  const p=path([opening(9),node(15,'strategy',[option('guard'),option('reserve')])])
  const expected=rankFrontier(p)
  const protect=(o,k)=>Object.defineProperty(o,k,{get(){throw Error('private '+k)}})
  protect(p,'config')
  for(const k of ['hp','hash','losses','winner'])protect(p.outcome,k)
  for(const n of p.nodes)for(const k of ['point','hash','memories'])protect(n.origin,k)
  p.trace=new Proxy(p.trace,{get:(o,k)=>{assert.equal(k,'length');return o.length}})
  assert.deepEqual(rankFrontier(p),expected)
})
