import test from 'node:test'
import assert from 'node:assert/strict'
import {compile} from '../scripts/mistvale-evolution-inlet-refuge-web.mjs'
import {compare,matchScript} from '../scripts/mistvale-evolution-inlet-refuge-web-check.mjs'
import {sandbox} from '../scripts/mistvale-evolution-inlet-watchtower-web.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const policy=await compile()
test('fixed marksman bundle has no training route, map identifier or replay input',()=>{
  for(const text of [policy,matchScript()]){
    assert.doesNotMatch(text,/468004|468018|1448275706|refuge-all|selector|replay|archive|ticket|traceHash|checkpoint/i)
  }
  const M={v1312Model:{version:'13.12'},v1312Turn(){}}
  sandbox(policy,'MistvaleRefuge').install(M)
  const tag=M.v1313Model.weights.campaign
  assert.ok(Object.isFrozen(tag))
  assert.deepEqual({...tag},{style:'marksman'})
})
test('round-four deployment uses the public board and does not affect the opponent or other modes',()=>{
  const base={kind:'end'},map={w:9,h:1,tiles:['.........']}
  const chief={id:1,side:0,x:0,y:0,hp:30,type:'leader'}
  const bow={id:2,side:0,x:1,y:0,hp:24,type:'archer',mp:3}
  const lord={id:3,side:1,x:8,y:0,hp:30,type:'leader'}
  const units=[chief,bow,lord],range=new Map(units.map(u=>[u,{reach:2,mp:3,attacks:[{damage:6,strikes:4}]}]))
  const M={v7Supported:()=>true,v1312Model:{version:'13.12'},v1312Turn:()=>({next:()=>base}),
    v4Visible:s=>s,v7Context:s=>({s,line:[chief,bow],range,foes:[lord],ranked:[{side:1,lord,goal:lord}]}),
    v11Orders:{funds:()=>90},mapOf:()=>map,scenarioMap:()=>map,explored:()=>true,
    routes(){},moves:()=>[{x:4,y:0,z:0,cost:3,path:[2,3,4].map(x=>({x,y:0}))}],
    distance:(a,b)=>Math.abs(a.x-b.x),wildUnits:()=>[],wildAt(){}}
  const s={round:4,config:{sides:2,victory:'leaders'},ffaId:1,side:0,seat:1,phase:'playing',units}
  for(const key of ['seed','rng','winner','outAt','ordinal','offset'])
    for(const obj of [s,s.config])Object.defineProperty(obj,key,{get(){throw Error('Forbidden '+key)}})
  const api=sandbox(policy,'MistvaleRefuge')
  api.install(M)
  assert.equal(api.opponent(M)(s).next(s),base)
  const turn=M.v1313Turn(s)
  assert.deepEqual({...turn.next(s)},{kind:'move',id:2,x:4,y:0,z:0})
  assert.equal(turn.changes[0].why,'deploy')
  assert.equal(turn.changes[0].style,'marksman')
  const next={...s,round:7}
  M.v1313Carry(s,next)
  assert.equal(M.v1313Turn(next).next(next),base)
  assert.equal(turn.next(s),null)
  for(const rest of [{round:3},{config:{victory:'leaders',townLimits:{actions:8}}},{config:{victory:'project'}}]){
    const other={...s,...rest}
    assert.equal(M.v1313Turn(other).next(other),base)
  }
})
test('parity includes opponent commands, actual events and result',()=>{
  const tiles=['...'],action={kind:'attack',id:4,target:7,attack:0},trace=[[0,5,action],[1,5,{kind:'end'}]]
  const orders=[[{stage:'command/column',style:'marksman',why:'strike',round:5,offset:0,action}],[]]
  const result={commands:[1,1],winner:0}
  const one={data:{combat:3,terrain:digest(tiles),trace,hash:traceHash(trace),result},orders}
  const sample={tiles,trace,combat:3,result,orders,controlled:1}
  assert.equal(compare(one,sample,0).changes,1)
  for(const change of [x=>x.trace[1][2].kind='move',x=>x.orders[0][0].round++,x=>x.result.winner=1]){
    const x=structuredClone(sample)
    change(x)
    assert.throws(()=>compare(one,x,0))
  }
})
