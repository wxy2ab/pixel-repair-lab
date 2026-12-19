import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {M} from '../scripts/mistvale-free-for-all.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installDelta} from '../scripts/mistvale-evolution-delta-parity.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {A,S,network,infer,player} from '../scripts/mistvale-rl-actor.mjs'
import {actionKey,kinds,menu,newTurn,record,random,sample} from '../scripts/mistvale-rl-menu.mjs'

const eq=assert.deepEqual
// SEARCH 49 with a three-round test limit. No training record or model.
const config={seed:1452988511,sides:3,races:[0,3,5],race:0,mode:'city',size:3,
  victory:'eliminate',fog:'partial',richness:2,project:'off',buildings:6,limit:3}
function memoryNet(){
  // A nonzero recurrent cell but no policy preference. Class balancing
  // makes the first option (end) the greedy winner even in a large menu.
  const W=new Array(S).fill(0)
  W[0]=.5
  return network({s:S,a:A,action:1,hidden:1,format:1,
    weights:{W,R:[1],K:[0,0],V:[0,1],F:new Array(A).fill(0)}})
}
function board(fn){
  const undo=installKnownForts(M),mask=installDelta(M),g=open(config)
  try{return fn(g,mask)}finally{g.dispose();mask.close();undo()}
}

test('sampling is repeatable, stratified and permits teacher inclusion only from the legal set',()=>{
  const all=[{kind:'end'},...Array.from({length:120},(_,x)=>({kind:'move',id:3,x,y:2})),
    {kind:'attack',id:3,target:9},{kind:'order',id:3,order:'ward'},{kind:'economy',op:'build',type:'forge'}]
  const before=structuredClone(all)
  const draw=teacher=>sample(all,random(53),12,teacher)
  const chosen=draw()
  eq(draw(),chosen)
  assert.notDeepEqual(sample(all,random(54),12),chosen)
  eq(new Set(chosen.map(a=>a.kind)),new Set(all.map(a=>a.kind)))
  eq(new Set(chosen).size,12)
  eq(chosen[0],all[0])
  const missed=all.find(a=>!chosen.includes(a))
  const forced=draw(missed)
  eq(forced[0],all[0])
  eq(forced.filter(a=>a===missed).length,1)
  eq(forced.filter((a,i)=>a!==chosen[i]).length,1)
  eq(draw({kind:'move',id:999,x:9,y:9}),chosen)
  eq(sample(all,()=>assert.fail('unnecessary draw'),all.length),all)
  eq(all,before)
  assert.throws(()=>sample(all,random(1),1),/Small menu/)
  assert.throws(()=>sample(all.slice(1),random(1),5),/Missing end/)
})

test('canonical actions retain real weapon, layer and quantity differences',()=>{
  const base={kind:'attack',id:2,target:4}
  eq(actionKey(base),actionKey({target:4,attack:0,id:2,kind:'attack',skill:undefined}))
  assert.notEqual(actionKey(base),actionKey({...base,attack:1}))
  const move={kind:'move',id:2,x:1,y:2}
  eq(actionKey(move),actionKey({...move,z:0}))
  assert.notEqual(actionKey(move),actionKey({...move,z:1}))
  const trade={kind:'economy',op:'sell',type:'wood'}
  assert.notEqual(actionKey({...trade,amount:1}),actionKey({...trade,amount:3}))
})

test('trading and equipment guards are per resource, unit and turn',()=>board((g,mask)=>{
  const v=g.view()
  v.gold[0]=300
  for(const k of Object.keys(v.eco.stocks[0]))v.eco.stocks[0][k]=50
  v.bag.cloak=1
  const turn=newTurn(v)
  const get=state=>mask.wrap(()=>({next:s=>menu(M,s,state)}))(v).next(v)
  const initial=get(turn)
  const buy=initial.find(a=>a.op==='buy'&&a.type==='wood')
  const sell=initial.find(a=>a.op==='sell'&&a.type==='stone')
  const equip=initial.find(a=>a.kind==='equip')
  assert.ok(buy&&sell&&equip)
  for(const a of [buy,sell,equip,initial.find(a=>a.kind==='move')])record(turn,a)
  const now=get(turn)
  assert.ok(!now.some(a=>a.op==='sell'&&a.type==='wood'||a.op==='buy'&&a.type==='stone'))
  assert.ok(now.some(a=>a.op==='buy'&&a.type==='wood'))
  assert.ok(now.some(a=>a.op==='sell'&&a.type==='stone'))
  assert.ok(!now.some(a=>a.kind==='equip'&&a.id===equip.id))
  assert.ok(now.some(a=>a.kind==='equip'&&a.id!==equip.id))
  eq([turn.trades,turn.last.size,turn.history[kinds.indexOf('economy')]],[2,1,2])
  for(let n=turn.trades;n<24;n++)record(turn,buy)
  assert.ok(!get(turn).some(a=>a.op==='buy'||a.op==='sell'))
  turn.n=turn.limit
  eq(menu({},v,turn),[{kind:'end'}])
  const next=newTurn(v)
  eq([next.n,next.trades,next.last.size,next.equipped.size,next.history.some(Boolean)],[0,0,0,0,false])
  eq(get(next),initial)
}))

test('the player neither reads hidden streams nor shares policy memory across seats',()=>board((g,mask)=>{
  const net=memoryNet(),events=[[],[],[]]
  const starts=events.map(list=>mask.wrap(player(M,net,{greedy:true,cap:16,onDecision:e=>list.push(e)})))
  for(let i=0;i<4;i++){
    const v=g.view(),k=g.side
    // Match arena.runGame. The engine copies the public config in its
    // study menu, so the host zeroes the config seed before every call.
    v.config.seed=0
    for(const [o,key] of [[v,'rng'],[v,'seed'],[v.eco,'rng'],[v.gold,1],[v.eco.stocks,1]]){
      Object.defineProperty(o,key,{get(){assert.fail('private '+key)}})
    }
    const a=starts[k](v).next(v)
    eq(a,{kind:'end'})
    if(!i){
      const alternate=g.view(),other=[]
      alternate.config.seed=123
      const fresh=mask.wrap(player(M,net,{greedy:true,cap:16,onDecision:e=>other.push(e)}))
      eq(fresh(alternate).next(alternate),a)
      eq(other,events[k])
    }
    assert.ok(g.act(a))
  }
  eq(events.map(list=>list.length),[2,1,1])
  for(const [k,[first]] of events.entries()){
    eq([first.previous,first.seat,first.round],[undefined,k,1])
    eq(first.h[0],Math.tanh(.5))
    eq(first.input.state.length,S)
    assert.ok(first.input.features.every(x=>x.length===A))
    const sum=new Map()
    first.options.forEach(({kind},i)=>sum.set(kind,(sum.get(kind)??0)+Math.exp(first.input.bias[i])))
    for(const mass of sum.values())assert.ok(Math.abs(mass-1)<1e-12)
  }
  const [a,b]=events[0]
  eq(b.previous,a.h)
  eq(b.h[0],Math.tanh(.5+a.h[0]))
  assert.ok(b.value>a.value)
  const y=infer(net,b.input,b.previous,null)
  eq([b.chosen,b.logp,b.value,b.h],[y.chosen,y.logp,y.value,y.h])
}))

// Scope the two archive providers to this one imported module. All FFA
// actions, menu encoding, inference, trace hashes and replay are native.
async function isolatedArena(m,trace){
  const url=new URL('../scripts/mistvale-rl-arena.mjs?memory-actor-test',import.meta.url).href
  const stub='data:text/javascript,'+encodeURIComponent(
    'export function runtime(){throw Error("unexpected runtime")}' +
    'export function source(){return {m:'+JSON.stringify(m)+'}}'+
    'export function control(){return {data:{trace:'+JSON.stringify(trace)+'}}}')
  const hook=registerHooks({resolve(spec,ctx,next){
    if(ctx.parentURL===url&&['./mistvale-evolution-inlet-ladder-arena-game.mjs',
      './mistvale-evolution-inlet-lance-control.mjs'].includes(spec))return {shortCircuit:true,url:stub}
    return next(spec,ctx)
  }})
  try{return await import(url)}finally{hook.deregister()}
}

test('curriculum history stops before the first policy decision and cannot override replay',async()=>{
  const terrain=board(g=>digest(M.mapOf(g.view()).tiles))
  const m={config,terrain,seats:[0,1,2],players:3}
  const prefix=[[0,1,{kind:'order',id:1,order:'ward'}],...m.seats.map(k=>[k,1,{kind:'end'}])]
  const {runGame,check}=await isolatedArena(m,[...prefix,[0,2,{kind:'must-never-execute'}]])
  const undo=installKnownForts(M),mask=installDelta(M)
  try{
    const rt={M,mask},rows=[]
    const request={j:49,start:2,seed:7,cap:16,seat:null,greedy:true}
    const run=runGame(rt,m,memoryNet(),request,row=>rows.push(row))
    eq([run.initialRound,run.prefix,run.forced],[2,prefix.length,[]])
    eq(run.data.trace.slice(0,run.prefix),prefix)
    eq(rows.map(r=>[r.i,r.k,r.r]),[[4,0,2],[5,1,2],[6,2,2],[7,0,3],[8,1,3],[9,2,3]])
    for(const r of rows){
      eq(r.options[r.chosen],run.data.trace[r.i][2])
      eq(Buffer.from(r.s,'base64').length,S*4)
      eq(Buffer.from(r.f,'base64').length,A*r.options.length*4)
      if(r.r===2)eq(r.h0,null)
      else eq(Buffer.from(r.h0,'base64').readFloatLE(),Math.fround(Math.tanh(.5)))
    }
    check(rt,m,run.data)
    const bad=structuredClone(run.data)
    bad.trace[run.prefix][0]=1
    assert.throws(()=>check(rt,m,bad))
    bad.hash=traceHash(bad.trace)
    assert.throws(()=>check(rt,m,bad))
    assert.throws(()=>check(rt,m,{...run.data,result:{...run.data.result,rounds:666}}))
  }finally{mask.close();undo()}
})
