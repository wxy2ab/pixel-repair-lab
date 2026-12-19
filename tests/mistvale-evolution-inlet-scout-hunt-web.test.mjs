import assert from 'node:assert/strict'
import test from 'node:test'
import {compile,spec} from '../scripts/mistvale-evolution-inlet-scout-hunt-web.mjs'
import {compare,matchScript} from '../scripts/mistvale-evolution-inlet-scout-hunt-web-check.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const js=await compile()
test('only the launch policy is embedded, with no recorded move, map or outcome',()=>{
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(js,'MistvaleScoutHunt').install(M)
  const tag=M.v1313Model.weights.campaign
  assert.ok(Object.isFrozen(tag))
  assert.deepEqual({...tag},spec)
  assert.deepEqual(spec,{name:'hunt22',lead:null,start:5,rank:0,role:'bow',horn:false})
  for(const text of [js,matchScript()])assert.doesNotMatch(text,
    /468067|1454873633|510118f3eea17d27|scout-relay|hunt23|12,10,9|10,9,11|9,11,8|archive|ticket|winner|traceHash/)
})
test('a replacement board can change both the current crew and the target without a plan reset',()=>{
  const api=sandbox(js,'MistvaleScoutHunt'),base={kind:'end'}
  const chief={id:71,type:'leader',side:0,x:0,y:0,hp:55}
  const bow={id:73,type:'archer',side:0,x:1,y:0,hp:25,mp:4}
  const next={...bow,id:92}
  const range={reach:3,mp:4,attacks:[{damage:8,strikes:3}]}
  const map={w:10,h:1,tiles:['..........']}
  const M={v7Supported:()=>true,v1312Model:{version:'13.12'},v1312Turn:()=>({next:()=>base}),
    v4Visible:s=>s,v7Context:s=>({s,chief,line:s.units.slice(1),foes:[],
      range:new Map([[s.units[1],range]]),ranked:[{side:s.round-4,goal:{x:9,y:0}}]}),
    v11Orders:{funds:()=>26},mapOf:()=>map,scenarioMap:()=>map,explored:()=>true,
    moves:()=>[{x:5,y:0,cost:4,path:[2,3,4,5].map(x=>({x,y:0}))}],
    distance:(a,b)=>Math.abs(a.x-b.x),wildUnits:()=>[],wildAt(){}}
  api.install(M)
  const first={config:{sides:3,victory:'leaders'},round:4,phase:'playing',side:0,seat:2,ffaId:2,units:[chief,bow]}
  const second={...first,round:5},third={...first,round:6,units:[chief,next]}
  for(const key of ['seed','rng','winner','outAt','ordinal','offset'])
    for(const obj of [first.config,first,second,third])Object.defineProperty(obj,key,{get(){throw Error('Forbidden '+key)}})
  assert.equal(M.v1313Turn(first).next(first),base)
  for(const [prev,s,u,focus] of [[first,second,bow,1],[second,third,next,2]]){
    M.v1313Carry(prev,s)
    const turn=M.v1313Turn(s)
    assert.equal(turn.next(s).id,u.id)
    assert.deepEqual([...turn.changes[0].team],[u.id])
    assert.equal(turn.changes[0].focus,focus)
    assert.equal(api.opponent(M)(s).next(s),base)
  }
  const late={...third,round:14}
  M.v1313Carry(third,late)
  assert.equal(M.v1313Turn(late).next(late),base)
})
test('a changed opponent command, target or crew fails parity',()=>{
  const tiles=['...'],orders=[[],[]],trace=[]
  for(const [i,id] of [19,28].entries()){
    const action={kind:'attack',id,target:id+5,attack:0},round=5+i
    orders[0].push({stage:'command/hunt',why:'strike',round,offset:trace.length,action,focus:i+1,team:[id]})
    trace.push([0,round,action],[1,round,{kind:'end'}])
  }
  const result={commands:[2,2],winner:0}
  const one={data:{combat:3,terrain:digest(tiles),trace,hash:traceHash(trace),result},orders}
  const sample={tiles,trace,combat:3,result,orders,controlled:2}
  assert.equal(compare(one,sample,0).attacks.length,2)
  for(const change of [x=>x.trace[1][2].kind='move',x=>x.orders[0][1].focus=1,x=>x.orders[0][0].team.push(8)]){
    const x=structuredClone(sample)
    change(x)
    assert.throws(()=>compare(one,x,0))
  }
})
