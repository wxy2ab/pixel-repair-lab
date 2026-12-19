import test from 'node:test'
import assert from 'node:assert/strict'
import {available,result} from '../scripts/mistvale-evolution-compass-muster-games.mjs'
import {prefer} from '../scripts/mistvale-evolution-compass-muster.mjs'
import {M as game} from '../scripts/mistvale-v13-auto-search.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

test('原局没有可见的主方向部署命令就不改线',()=>{
  const t={contact:null,teams:[{seen:2,side:1}],commands:[{stage:'deploy',side:1}]}
  assert.equal(available([t]),true)
  assert.equal(available([{...t,contact:{}}]),false)
  assert.equal(available([{...t,teams:[{seen:0,side:1}]}]),false)
  assert.equal(available([{...t,commands:[{stage:'deploy',side:2}]}]),false)
})
test('调整前排落点时保留原行动者，不占特殊格，也不让前排脱离支援',()=>{
  const u=(id,x,y)=>({id,x,y,z:0,side:0,type:id===1?'leader':'line',hp:40,mp:7})
  const units=[u(1,0,2),u(2,1,2),u(3,3,2),u(4,4,2)]
  const map={spawns:[units[0]],tiles:Array(7).fill('.'.repeat(12))}
  const M={mapOf:()=>map,formation:()=> 'line',moves:()=>[2,5,6,8].map(x=>({x,y:2,path:[],cost:x-1})),
    v4Visible:t=>t,distance:game.distance,groundPower:()=>0,evasion:()=>0,stats:()=>({hp:40,reach:1,mp:7})}
  const live={units,side:0,phase:'playing'}
  const e={stage:'deploy',role:'screen',action:{kind:'move',id:2,x:2,y:2,z:0}}
  const zone={home:{x:0,y:2},meeting:{x:8,y:2}}
  const t=prefer(M,live,e,zone)
  assert.equal(t.action.id,2)
  assert.equal(t.action.x,6)
  map.loot=[{x:6,y:2}]
  assert.equal(prefer(M,live,e,zone).action.x,5)
  assert.equal(prefer(M,live,{...e,stage:'exchange'},zone),undefined)
  assert.equal(prefer(M,live,{...e,role:'lord'},zone),undefined)
})
test('必须从相同的指令前缀开始，且调动窗口不能超过三轮',()=>{
  const prior={kind:'move',id:5,x:2,y:1},action={...prior,x:3},role='archer'
  const trace=[[0,10,{kind:'end'}],[1,10,prior]]
  const base={trace,hash:traceHash(trace)}
  const event={stage:'muster',round:10,offset:1,action,role}
  const d={events:[event],trace:[trace[0],[1,10,action]]}
  const move={action,prior,role,round:10}
  result(base,d,[move],1)
  assert.throws(()=>result(base,{...d,trace:[[0,9,{kind:'end'}],d.trace[1]]},[move],1))
  assert.throws(()=>result(base,{...d,events:[event,{...event,round:13}]},[move,move],1))
})
