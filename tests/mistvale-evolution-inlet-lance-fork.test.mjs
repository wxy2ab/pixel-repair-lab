import test from 'node:test'
import assert from 'node:assert/strict'
import {shortlist,candidates} from '../scripts/mistvale-evolution-inlet-lance-fork.mjs'
import {atPosition} from '../scripts/mistvale-evolution-inlet-lance-fork-game.mjs'
import {create,pick,learn,cut} from '../scripts/mistvale-evolution-inlet-lance-depth.mjs'
import {modes} from '../scripts/mistvale-evolution-inlet-lance-pool.mjs'
const eq=assert.deepEqual
test('Unsolved seats prefer an actual divergence and leave all known wins intact',()=>{
  const row={seat:1,ranking:[{arm:'guild'},{arm:'line'},{arm:'caravan'}]}
  const log=[{seat:1,arm:'caravan',off:0},{seat:1,arm:'guild',off:null},{seat:1,arm:'line',off:6},
    {seat:2,arm:'line',off:1}]
  const seen={base:{win:false},caravan:{win:false},guild:{win:false},line:{win:false}}
  eq(candidates(row,log,seen),[log[2],log[0]])
  eq(candidates(row,log,{...seen,line:{win:true}}),[])
})
test('A second implementation can have a different timing and role',()=>{
  const e=(round,k,v)=>({round,offset:round*10,options:[{k,v:[v,...Array(54).fill(0)]}]})
  const w=[1,...Array(58).fill(0)],b={rounds:30,losses:38,timeout:false}
  const a=e(5,'trade',2),t=e(6,'protect',5),u=e(9,'trade',1)
  eq(shortlist([a,t,u],b,w).map(t=>t.position),[1,2])
  eq(shortlist([a],b,w).length,1)
  eq(shortlist([],b,w),[])
  assert.throws(()=>atPosition(null,{position:-1,k:'trade'}))
})
test('Shorter caps cannot use the hidden result of an unfinished trial',()=>{
  const inputs=[{b:{win:false}},{b:{win:true}}]
  const run={cap:220,calls:[
    {seat:0,paid:100,complete:true,improved:true},{seat:0,paid:100,complete:true,improved:true},
    {seat:1,paid:20,complete:true,get improved(){throw Error('future')}}]}
  eq(cut(inputs,run,199),{cap:199,paid:199,complete:1,count:[1,0],hit:1,again:0,rescue:1})
  eq(cut(inputs,run,209).again,1)
  assert.throws(()=>cut(inputs,run,250))
})
test('A previous double improvement changes the next choice',()=>{
  const s=create(),t=pick(s,'leaders/4')
  const runs=Object.fromEntries(modes.map(k=>[k,{hit:2,rescue:1,again:+(k==='value')}]))
  learn(s,'leaders/4',runs)
  eq(t,'even')
  eq(pick(s,'leaders/4'),'value')
})
