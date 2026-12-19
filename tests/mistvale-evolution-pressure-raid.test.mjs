import assert from 'node:assert/strict'
import test from 'node:test'
import {choose} from '../scripts/mistvale-evolution-pressure-raid.mjs'
import {attackers,tally} from '../scripts/mistvale-evolution-pressure-items.mjs'
import {trigger} from '../scripts/mistvale-evolution-pressure-hunt.mjs'

test('the replay counts only items already used by this physical attacker',()=>{
  const end={kind:'end'},use=(id,item)=>({kind:'use',id,item}),a={kind:'attack',id:7,target:10}
  const trace=[[2,6,end],[0,7,use(7,'elixir')],[0,7,use(9,'brew')],[0,7,a],
    [0,7,use(7,'skyhorn')],[0,7,a],[1,7,a],[2,7,end],[0,8,a]]
  const hits=attackers({},trace,0,2).get(10)
  assert.deepEqual(hits.map(t=>t.items),[['elixir'],['elixir','skyhorn'],[]])
  assert.notEqual(hits[0].key,hits[2].key)
  assert.equal(tally([{elixir:1,skyhorn:1}]).both,1)
})
test('a leader rescue requires the actual lost chief and a prior defeat',()=>{
  const row={results:{control:{win:false}}}
  const t={x:{chief:1,near:0},y:{focus:1,lost:1}}
  const p={offset:0,rows:[t]}
  assert.equal(trigger(row,[p]),0)
  t.x.near=1
  assert.equal(trigger(row,[p]),null)
  t.x.near=0
  t.x.chief=0
  assert.equal(trigger(row,[p]),null)
  t.x.chief=1
  row.results.control.win=true
  assert.equal(trigger(row,[p]),null)
})
test('a defensive reroute sees only explored ordinary cells and never edits the live unit',()=>{
  const u={id:7,hp:15,mp:4,x:0,y:0,side:0,type:'leader'}
  const s={units:[u],phase:'playing',side:0,fog:true}
  const map={tiles:['..v.w.']}
  const M={v4Visible:v=>v,mapOf:()=>map,explored:(s,p)=>p.x!==3,
    distance:(a,b)=>Math.abs(a.x-b.x),moves:()=>[1,2,3,4,5].map(x=>({x,y:0,cost:1,path:[{x,y:0}]})),
    neighbors:()=>[],evasion:()=>35,groundPower:()=>0}
  const result=choose(M,s,u,{x:6,y:0})
  assert.deepEqual(result.map(t=>t.action.x).sort(),[1,5])
  assert.deepEqual([u.x,u.mp],[0,4])
})
