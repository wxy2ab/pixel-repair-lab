import test from 'node:test'
import assert from 'node:assert/strict'
import {headroom,report,reroute,rescue} from '../scripts/mistvale-evolution-inlet-lance-kestrel-duel.mjs'

const eq=assert.deepEqual
const arms=['base','caravan','guild','line','foundry']
const view={c:{slots:1,n:2},x:{},now:{},incumbent:'base'}
function example(keep,win,map='guild'){
  const results=Object.fromEntries(arms.map(k=>[k,{hash:k,win:win.includes(k),timeout:false,actions:5}]))
  return {view:{...view,incumbent:keep},results,picks:{keep,map},terrain:'one'}
}

test('production and unlimited plans cannot observe the R5 prefix',()=>{
  const trap=()=>{throw Error('future access')}
  for(const a of ['foundry','caravan']){
    const v={...view,get now(){return trap()}}
    eq(reroute(v,()=>a,trap),a)
  }
  eq(reroute({c:{n:2,slots:0},get now(){return trap()}},()=>'prior',trap),'prior')
  eq(reroute({...view,now:null},()=>'line',trap),'line')
})

test('a new R1 route, not the old incumbent, determines R5 eligibility',()=>{
  const v={...view,incumbent:'foundry'}
  eq(reroute(v,(c,x)=>{eq([c,x],[v.c,v.x]);return 'guild'},u=>{
    eq(u,{...view,incumbent:'guild'})
    return 'line'
  }),'line')
  assert.throws(()=>reroute(v,()=>'base',()=>'foundry'))
})

test('headroom partitions lost seats even with multiple winning families',()=>{
  eq(headroom(example('base',['base','line'])),'kept')
  eq(headroom(example('caravan',['line','foundry'])),'blocked')
  eq(headroom(example('base',['line','foundry'])),'reachable')
  eq(headroom(example('guild',['foundry'])),'productionOnly')
  eq(headroom(example('guild',[])),'unsolved')
  const hidden=example('line',['base']);hidden.view.now=null
  assert.throws(()=>headroom(hidden))
  const partial=example('base',[]);delete partial.results.guild
  assert.throws(()=>headroom(partial))
})

test('same-board reversals cancel in map counts, timeouts stay in denominator',()=>{
  const gain=example('base',['guild']),loss=example('base',['base'])
  loss.results.guild.timeout=true
  const r=report([gain,loss],true)
  eq([r.n,r.maps,r.union],[2,1,2])
  eq(r.policies.map,{wins:1,flips:1,lost:1,timeouts:1,changed:2,better:0,worse:0})
})

test('post-hoc affordability is separate from the success of an attempted replacement',()=>{
  const partial=example('base',['guild']),paid=example('base',['guild'])
  partial.results.guild.actions=11
  paid.results.guild.actions=10
  const missed=example('line',['caravan'],'line')
  eq(rescue([partial,paid,missed]),{missing:3,possible:3,affordable:2,switched:2,finished:1,won:1,cost:20,budget:30})
})
