import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {category} from '../scripts/mistvale-evolution-adaptive-recipe.mjs'
import {choose,controller,phaseOf,stateFor,values} from '../scripts/mistvale-evolution-reactive-policy.mjs'
import {follows,propose,separate} from '../scripts/mistvale-evolution-reactive-grow.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const empty=()=>({steps:[],rules:[]})
const plan=(name,action,x={})=>({name,x,plan:{actions:[action]}})
function promotion(power,hp,choice=0){
  const action=branch=>({kind:'promote',id:5,branch})
  return {kind:'edit-promote',round:1,choice,plans:[
    plan('keep',action(1)),plan('promote',action(2),{power,hp})
  ]}
}
function strike(...gains){
  const attack=target=>({kind:'attack',id:4,target})
  const options=gains.map((gain,i)=>plan('leader',attack(10+i),{lord:1,kill:0,loss:0,gain}))
  return {kind:'edit-strike',round:2,choice:0,plans:[plan('keep',attack(11)),...options]}
}
const stepFor=m=>({kind:m.kind,from:category(m.plans[0]),to:category(m.plans[1]),rank:0,offer:1})

test('Two protected paths require a conjunction, and quantized observations cannot be split by stream',()=>{
  const a=promotion(40,20),b=promotion(30,30),loss=promotion(40,30)
  const retained=[[a],[b]],base=empty()
  const {eligible,picks}=propose(base,retained,[loss],3)
  assert.equal(eligible,1)
  assert.equal(picks.length,1)
  const {rule}=picks[0]
  assert.deepEqual(rule.tests,[['power',1,8],['hp',1,6]])
  const next={...base,rules:[rule]}
  for(const path of retained)assert.ok(follows(next,path))
  assert.ok(follows(next,[{...loss,choice:1}]))
  assert.ok(follows(next,[promotion(55,35,1)]))
  const similar=promotion(44,34)
  for(const key of ['stream','seed','rng','turn','seat','offset','winner'])
    Object.defineProperty(similar.plans[1].x,key,{get:()=>assert.fail('Read '+key)})
  assert.deepEqual(values(similar.plans[1]),values(loss.plans[1]))
  assert.deepEqual(propose(base,[[loss]],[similar],2),{eligible:0,picks:[]})
  assert.deepEqual(separate({},[]),[])
  assert.equal(separate({hp:3},[{hp:3}]),undefined)
  assert.throws(()=>propose(next,[],[loss],1),/Controller differs/)
})

test('Earlier same-category options are negatives, and the first qualifying duplicate wins',()=>{
  const prior=strike(1),current=strike(2,10,10)
  const {eligible,picks}=propose(empty(),[[prior]],[current],5)
  assert.equal(eligible,1)
  assert.equal(picks[0].choice,2)
  const policy={steps:[],rules:[picks[0].rule]}
  assert.ok(follows(policy,[prior,{...current,choice:2}]))
  const reordered=strike(10,2,10)
  assert.equal(controller(policy)(reordered.kind,reordered.plans),1)
  assert.ok(!follows(policy,[{...reordered,choice:3}]))
  // Without a protected prefix, several edits may be eligible at one menu.
  const all=propose(empty(),[],[current],10)
  assert.equal(all.eligible,2)
  assert.equal(all.picks.length,1)
})

test('An explicit public predicate checks only the selected rank and never falls back to the offer count',()=>{
  const bad=strike(15,-1),good=strike(-5,10)
  const step={...stepFor(bad),rank:1,offer:1,predicate:['sameTarget','better']}
  const policy={steps:[step],rules:[]},state=stateFor()
  for(const stream of [0,1,99]){
    bad.plans[2].x.stream=stream
    assert.equal(choose(policy,state,bad.kind,bad.plans),0)
    assert.deepEqual(state,stateFor())
  }
  assert.equal(choose(policy,state,good.kind,good.plans),2)
  assert.equal(phaseOf(state),'step1')
  assert.equal(choose(policy,state,good.kind,good.plans),0)
  const ordinal=controller({steps:[{...stepFor(bad),rank:1,offer:2}],rules:[]})
  assert.equal(ordinal(bad.kind,bad.plans),0)
  assert.equal(ordinal(bad.kind,strike(10).plans),0)
  assert.equal(ordinal(bad.kind,bad.plans),2)
})

test('A new rule may follow an earlier rule but cannot preempt its guarded decision',()=>{
  const m=promotion(40,30),step=stepFor(m)
  const first={kind:m.kind,phase:'step1',from:step.from,to:step.to,tests:[]}
  const policy={steps:[step],rules:[first]}
  const prefix=[{...m,choice:1},{...m,choice:1}]
  const {picks}=propose(policy,[prefix],[...prefix,m],4)
  assert.equal(picks.length,1)
  assert.equal(picks[0].index,2)
  assert.equal(picks[0].rule.phase,'rule1')
  const next={...policy,rules:[first,picks[0].rule]},state=stateFor()
  for(const [phase,action] of [['step0',1],['step1',1],['rule1',1],['rule2',0]]){
    assert.equal(phaseOf(state),phase)
    assert.equal(choose(next,state,m.kind,m.plans),action)
  }
  assert.ok(follows(next,prefix))
  const keep={...first,phase:'step0',to:step.from}
  const skip=stateFor()
  assert.equal(choose({steps:[step],rules:[keep]},skip,m.kind,m.plans),0)
  assert.equal(phaseOf(skip),'rule1')
})

// Use the actual fitting loop and controller with a three-command game.
// Only simulation boundaries are replaced for this private module instance.
async function syntheticSearch(){
  const url=new URL('../scripts/mistvale-evolution-reactive-search.mjs?synthetic-grow',import.meta.url)
  const engine='data:text/javascript,'+encodeURIComponent(`
    const M={v1313Turn:(v,m)=>m.decide(v.kind,v.plans,0)}
    export const runtime=()=>M
    export function withAdaptive(fn){
      const turn=M.v1313Turn
      try{return fn()}finally{M.v1313Turn=turn}
    }
    export const open=()=>({s:{rng:0},view:()=>({config:{}}),dispose(){}})
    export const session=(game,row,pool)=>pool.session(game,M)
    export const playRules=(proof,stream,decide)=>proof.play(stream,decide)
  `)
  const replace=['mistvale-v138-ffa','mistvale-evolution-runtime','mistvale-evolution-kernel',
    'mistvale-evolution-adaptive-menu','mistvale-evolution-reactive-play'].map(k=>'./'+k+'.mjs')
  const hook=registerHooks({resolve(name,context,next){
    if(context.parentURL===url.href&&replace.includes(name))return {shortCircuit:true,url:engine}
    return next(name,context)
  }})
  try{return await import(url)}finally{hook.deregister()}
}
const {fit,inspect}=await syntheticSearch()
function fixture(){
  const streams=[1,2,3,4],data={steps:[],menus:[promotion(40,20)]}
  // Stream 2 starts won and is visited after the first failure. Stream 3
  // benefits from stream 1's rule. Stream 4 looks identical to stream 2.
  const menus=[null,promotion(40,30),promotion(30,30),promotion(45,35),promotion(30,30)]
  const prefix=[[1,1,{kind:'end'}],[0,1,{kind:'move',id:3,x:0,y:1}]]
  function result(s,pick){
    const m=menus[s],choice=pick(m.kind,m.plans,0)
    const win=s===2?choice===0:s!==4&&choice===1
    const trace=[...prefix,[0,1,m.plans[choice].plan.actions[0]]]
    return {win,trace,hash:traceHash(trace),result:{reason:'expedition'},menus:[{...m,choice}]}
  }
  function session(game,M){
    const s=streams.find(i=>(Math.imul(i,0x9e3779b9)>>>0)===game.s.rng),m=menus[s]
    return {terrain:'fixture',run(parent,force){
      const selected=M.v1313Turn(m,{memory:{},decide:(kind,plans,pick)=>force?.choice??pick})
      const {trace,hash,win}=result(s,()=>selected)
      const options=m.plans.map(o=>({name:o.name,x:o.x,action:o.plan.actions}))
      const node={...m,selected,options,origin:{offset:1},offset:2,prefix:traceHash(prefix)}
      return {trace,nodes:[node],outcome:{win,hash,winner:win?0:1},cost:{actions:parent?2:3}}
    }}
  }
  const proof={play:result,pool:{session},row:{terrain:'fixture',config:{}}}
  const record=fit(proof,data,streams,2)
  return {record,verify:r=>inspect(r,data,0,streams,2)}
}

test('Fit protects future initial wins, reuses a rule on a new stream and charges actual suffix work',()=>{
  const {record,verify}=fixture()
  assert.deepEqual(record.initial.map(a=>a.win),[false,true,false,false])
  assert.deepEqual(record.final.map(a=>a.win),[true,true,true,false])
  assert.deepEqual(record.rounds.map(r=>[r.stream,r.root.outcome.win,r.trials.length]),
    [[1,false,1],[3,true,0],[4,false,0]])
  assert.deepEqual(verify(record),{kept:1,gained:2,wins:2,trials:1,eligible:1,actions:29,
    added:1,timeouts:0,initialTimeouts:0})
})

test('Inspect rejects broken stream order, prefixes, suffixes, outcomes, action counts and rule lineage',()=>{
  const {record,verify}=fixture()
  for(const corrupt of [
    r=>r.rounds.reverse(),r=>r.initial[0].hash='wrong',r=>r.final[1].win=false,
    r=>r.rounds[0].root.cost.actions++,r=>r.rounds[0].eligible=0,
    r=>r.rounds[0].trials[0].prefix='wrong',r=>r.rounds[0].trials[0].from=3,
    r=>r.rounds[0].trials[0].suffix[0][2].branch=1,r=>r.rounds[0].trials[0].cost.actions++,
    r=>r.rounds[0].trials[0].outcome.winner=1,r=>r.rounds[1].won=false,
    r=>r.final[0].hash='wrong',r=>r.policy.rules=[],r=>r.policy.steps=[{}]
  ]){
    const broken=JSON.parse(JSON.stringify(record))
    corrupt(broken)
    assert.throws(()=>verify(broken),assert.AssertionError,String(corrupt))
  }
})
