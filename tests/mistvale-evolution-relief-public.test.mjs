import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {input} from '../scripts/mistvale-evolution-council-games.mjs'
import {setup} from '../scripts/mistvale-evolution-relief-adjust.mjs'
import {publicAPI} from '../scripts/mistvale-evolution-relief-public.mjs'
import {kernel} from '../scripts/mistvale-evolution-relief-axis-port-public.mjs'
import {witness} from '../scripts/mistvale-evolution-relief-axis-port-browser.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

function fixture({hidden=[],water=[],path=[1],ray=true}={}){
  const point=x=>({x,y:0,z:0})
  const u={id:1,mp:3,side:0,...point(0)},enemy={id:2,side:1,...point(3)}
  const row=new Proxy(['.','.','.','.'],{get(t,k){
    if(hidden.includes(+k))assert.fail('read hidden tile')
    return t[k]
  }})
  for(const i of water)row[i]='w'
  const v12Orders=Object.freeze({volley:()=>42})
  let forecasts=0,sights=0
  const M=Object.freeze({v12Orders,
    mapOf:()=>({w:4,h:1,tiles:[row]}),explored:(_,p)=>!hidden.includes(p.x),
    neighbors:x=>[point(x-1),point(x+1)],
    distance:(p,q)=>Math.abs(p.x-q.x),
    moves:()=>[{...point(1),path:path.map(point)}],
    sight(s,p,q,tiles){
      assert.ok(tiles)
      sights++
      for(const x of hidden)assert.equal(tiles[0][x],'m')
      return ray&&tiles[0][2]!=='m'
    },
    forecast(){forecasts++;return {attacker:10,defender:2}},
    inReach:()=>assert.fail('unmasked sight'),expected:n=>n})
  const s={fog:true,side:0,commands:[{used:true,points:0}]}
  const c={s,line:[u],ranked:[{lord:enemy}],range:new Map([[u,{reach:2,attacks:[{reach:2}]}]])}
  const P=publicAPI(M)
  assert.equal(M.v12Orders,v12Orders)
  return {M,P,c,forecasts:()=>forecasts,sights:()=>sights}
}
test('隐藏射位、射线、路径、目标或水深邻格时不调用预测器',()=>{
  for(const rules of [{hidden:[1]},{hidden:[2]},{hidden:[3]},{ray:false},
    {path:[2,1],hidden:[2]},{water:[1],hidden:[2]},{water:[3],hidden:[2]}]){
    const {P,c,forecasts,sights}=fixture(rules)
    assert.equal(P.v12Orders.volley(c,c.s),undefined)
    assert.equal(forecasts(),0)
    if(rules.water||rules.path)assert.equal(sights(),0)
  }
})
test('可见射位保留原指令和军令优先级，无雾直接调用引擎',()=>{
  const {P,c}=fixture()
  assert.deepEqual(P.v12Orders.volley(c,c.s),{kind:'move',id:1,x:1,y:0,z:0})
  c.s.commands=[{points:3,used:false}]
  assert.deepEqual(P.v12Orders.volley(c,c.s),{kind:'order',order:'charge',id:1})
  c.s.fog=false
  assert.equal(P.v12Orders.volley(c,c.s),42)
  assert.equal(typeof runInNewContext(kernel()+'\nstartSentry',{}),'function')
})
test('353/3 第 675 条偏移，固定菜单只改雾下地形，修正后拒绝两种未知射线',()=>{
  const db=setup(),t=db.rows.find(t=>t.i===353&&t.seat===3),{proof,env}=input()(t)
  assert.equal(proof.row.split,'search')
  const key='dc6594e199da63abb63930c2e26dbd529ea62e5bcb2325d428a9ae77f0730502'
  const {request,game,link}=packed(join(db.dir,'compare',key,'flank','353-3.json.gz'))
  assert.equal(request,digest([key,proof,env.config.policy,'flank']))
  assert.equal(link,digest([request,game]))
  const M=runtime(),undo=installKnownForts(M)
  try{
    const {before,after}=witness(M,proof,game.data)
    assert.notDeepEqual(before.legacy,after.legacy)
    assert.equal(before.public,null)
    assert.equal(after.public,null)
  }finally{undo()}
})
