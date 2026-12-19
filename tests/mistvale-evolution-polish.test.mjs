import test from 'node:test'
import assert from 'node:assert/strict'
import {accepts} from '../scripts/mistvale-evolution-reactive-policy.mjs'
import {separate} from '../scripts/mistvale-evolution-reactive-grow.mjs'
import {keyOf,apply,player,follows,dominates} from '../scripts/mistvale-evolution-polish-policy.mjs'
import {guard,propose,schedule,retain} from '../scripts/mistvale-evolution-polish-propose.mjs'

const shared={classifier:{version:1,trees:{}},split:{}}
const initial=()=>({seed:{base:'keep'},rules:[]})
const option=(name,action,x={})=>({name,x,plan:{actions:[action]}})
const visible={foes:6,troops:8}
function strike(gain,other=false,id=3){
  const order=target=>({kind:'attack',id,target})
  const alt=(target,value)=>option('leader',order(target),{lord:1,gain:value,kill:.7,loss:.1,
    dealt:20,taken:4,priority:.8})
  const plans=[option('keep',order(id+1),visible),alt(id+2,gain)]
  if(other)plans.push(alt(id+3,gain))
  return {kind:'edit-strike',plans}
}
function promotion(power,hp,mp){
  const order=branch=>({kind:'promote',id:3,branch})
  return {kind:'edit-promote',plans:[
    option('keep',order(1),visible),option('promote',order(2),{power:5*power,hp:5*hp,mp})
  ]}
}
function observe(policy,menus){
  const events=[],decide=player(shared,policy,events)
  for(const {kind,plans} of menus)decide(kind,plans)
  return events
}
function game(hash,menus,extra={},policy=initial()){
  return {hash,combat:41,win:true,rounds:18,losses:8,ownActions:115,actions:250,
    events:observe(policy,menus),...extra}
}
const append=(policy,move)=>({...policy,rules:[...policy.rules,move.rule]})

test('A two-feature fallback recovers the exact separating pair missed by the greedy guard',()=>{
  const f={power:1,hp:1,mp:1}
  const rows=[[1,1,0],[1,0,1],[0,1,0],[0,1,0],[0,0,1],[0,0,1]]
    .map(([power,hp,mp])=>({power,hp,mp}))
  assert.equal(separate(f,rows),undefined)
  const tests=guard(f,rows)
  assert.deepEqual(tests,[['hp',1,1],['mp',1,1]])
  assert.ok(tests.every(t=>accepts(f,t)))
  assert.ok(rows.every(r=>!tests.every(t=>accepts(r,t))))
  assert.deepEqual(guard(f,[]),[])
  assert.equal(guard(f,[...rows,{...f,extra:99}]),undefined)
  assert.equal(guard(f,[{...f,hp:0},{...f,mp:0},{...f,power:0}]),undefined)
  assert.ok(guard(f,[{power:1,hp:1}]).every(t=>accepts(f,t)))
  const bank=[game('target',[promotion(1,1,1)]),
    ...rows.map(({power,hp,mp},i)=>game('other'+i,[promotion(power,hp,mp)]))]
  const policy=initial(),move=propose(policy,bank,[],0)
  assert.deepEqual(move.rule.tests.map(t=>t[0]).sort(),['hp','mp'])
  const next=append(policy,move)
  assert.ok(bank.slice(1).every(g=>follows(next,g.events)))
  assert.ok(!follows(next,bank[0].events))
})

test('Choice keys distinguish siblings by public rank but ignore IDs, coordinates, turns and streams',()=>{
  const policy=initial(),m=strike(10,true),other=strike(10,true,801)
  for(const p of other.plans){
    Object.assign(p.plan.actions[0],{x:40,y:60})
    for(const k of ['target','id','turn','round','stream','rng','seed','seat','offset'])
      Object.defineProperty(p.x,k,{get:()=>assert.fail('Private input '+k)})
  }
  const [a]=observe(policy,[m]),[b]=observe(policy,[other])
  assert.deepEqual(a,b)
  assert.deepEqual(a.options.map(o=>o.rank),[0,0,1])
  assert.notEqual(keyOf(a,1),keyOf(a,2))
  assert.equal(keyOf(a,2),keyOf(b,2))
  policy.rules.push({phase:0,mode:a.mode,role:a.role,key:keyOf(a,2),tests:[]})
  const state={phase:0}
  assert.equal(apply(policy,state,{...b,mode:'opening'}),0)
  assert.equal(apply(policy,state,{...b,options:b.options.slice(0,2)}),0)
  assert.equal(state.phase,0)
  assert.equal(apply(policy,state,b),2)
  assert.equal(state.phase,1)
  assert.equal(apply(policy,state,b),0)
  assert.deepEqual(observe(policy,[m,other]),observe(policy,[other,m]))
})

test('A proposal excludes every earlier opportunity, and its signature is scoped to the parent trajectory',()=>{
  const policy=initial(),bank=[game('root',[strike(0),strike(20)])]
  const prior={signature:'root/0/1',rule:{role:'strike'}}
  const move=propose(policy,bank,[prior],0)
  assert.deepEqual([move.index,move.j,move.signature],[1,1,'root/1/1'])
  const next=append(policy,move)
  assert.deepEqual(observe(next,[strike(0),strike(20)]).map(e=>e.choice),[0,1])
  assert.equal(propose(policy,bank,[prior,move],0),undefined)
  assert.ok(propose(policy,[{...bank[0],hash:'new'}],[prior,move],0))
  const same=game('root',[strike(20),strike(20)])
  assert.equal(propose(policy,[same],[prior],0),undefined)
  same.events[1].choice=1
  assert.throws(()=>propose(policy,[same],[],0),assert.AssertionError)
})

test('One winning trajectory admits successive faster, lower-loss and shorter own-command revisions',()=>{
  const policy=initial(),menus=[strike(20)],history=[]
  const bank=[game('start',menus),game('protected',[strike(-15)],{combat:88})]
  const original=structuredClone(bank[1])
  const revisions=[{rounds:17,losses:9,ownActions:120},
    {rounds:17,losses:7,ownActions:130},{rounds:17,losses:7,ownActions:129}]
  for(const [i,metrics] of revisions.entries()){
    const move=propose(policy,bank,history,0)
    assert.equal(move.index,i)
    assert.equal(move.rule.phase,i)
    menus.push(strike(20))
    const result=game('win'+i,menus,metrics,append(policy,move))
    assert.equal(retain(policy,bank,move,result),'refined')
    history.push(move)
    assert.equal(bank[0],result)
    assert.equal(policy.rules.length,i+1)
    assert.deepEqual(bank[1],original)
    assert.ok(bank.every(g=>follows(policy,g.events)))
    assert.deepEqual(result.events.map(e=>e.choice),[...Array(i+1).fill(1),0])
  }
  const move=propose(policy,bank,history,0),before=structuredClone({policy,bank})
  for(const patch of [{win:false,rounds:1,losses:0,ownActions:1},{rounds:18,losses:0},
    {losses:8,ownActions:1},{actions:150},{ownActions:130}]){
    const candidate={...bank[0],...patch}
    assert.equal(dominates(candidate,bank[0]),false)
    assert.equal(retain(policy,bank,move,candidate),'no-improvement')
  }
  assert.throws(()=>retain(policy,bank,move,{...bank[0],combat:0}),assert.AssertionError)
  assert.deepEqual({policy,bank},before)
})

test('The scheduler revisits a win alongside a repair, then the slowest remaining win',()=>{
  const policy=initial(),bank=[game('anchor',[strike(20)]),
    game('slow',[promotion(2,3,4)],{rounds:40,combat:88}),
    game('loss',[strike(-10)],{win:false,rounds:6,combat:90})]
  const selected=schedule(policy,bank,[],4)
  assert.deepEqual(selected.map(t=>[t.step,t.target]),[[4,0],[4,2]])
  const rescue=selected[1],winner=game('rescue',[strike(-10)],{combat:90},append(policy,rescue))
  assert.equal(retain(policy,bank,rescue,winner),'rescued')
  assert.ok(bank.every(g=>g.win&&follows(policy,g.events)))
  assert.deepEqual(schedule(policy,bank,[rescue],5).map(t=>t.target),[0,1])
})

test('A faster sibling cannot override an accepted first choice or spoil another protected path',()=>{
  const policy=initial(),menus=[strike(10,true)],bank=[game('start',menus)]
  const first=propose(policy,bank,[],0),sibling=propose(policy,bank,[first],0)
  assert.notEqual(first.j,sibling.j)
  const one=game('one',menus,{rounds:17},append(policy,first))
  const two=game('two',menus,{rounds:12},append(policy,sibling))
  assert.equal(retain(policy,bank,first,one),'refined')
  const saved=structuredClone({policy,bank})
  assert.equal(retain(policy,bank,sibling,two),'conflict')
  assert.deepEqual({policy,bank},saved)

  const fresh=initial(),protectedBank=[game('target',menus),game('other',menus,{combat:73})]
  assert.equal(propose(fresh,protectedBank,[],0),undefined)
  const before=structuredClone(protectedBank)
  assert.equal(retain(fresh,protectedBank,first,one),'conflict')
  assert.deepEqual(protectedBank,before)
  assert.deepEqual(fresh,initial())
})
