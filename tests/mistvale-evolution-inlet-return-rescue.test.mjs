import test from 'node:test'
import assert from 'node:assert/strict'
import {first,counts} from '../scripts/mistvale-evolution-inlet-return-rescue.mjs'

test('select the smallest still uncovered seat after grouping, regardless of input order',()=>{
  const group='leaders/limited/3'
  const row=(i,seat,win=false)=>({i,seat,group,results:{base:{win:false},caravan:{win}}})
  const chosen=row(3,1)
  const rows=[row(4,0),row(3,2),row(2,0,true),{...row(1,0),group:'leaders/limited/4'},chosen]
  assert.equal(first(rows,group),chosen)
  assert.equal(first(rows,'eliminate/limited/4'),undefined)
  assert.equal(first([row(1,2,true),{i:5,seat:0,group,results:{}}],group),undefined)
})

test('changing the caravan line can still reproduce a different old strategy',()=>{
  const rows=[
    {result:{win:false,timeout:true},post4:0,divergence:null,same:['base','caravan']},
    {result:{win:false,timeout:false},post4:1,divergence:{round:5},same:['line']},
    {result:{win:true,timeout:false},post4:2,divergence:{round:6},same:[]}
  ]
  assert.deepEqual(counts(rows),{attempts:3,solved:1,changed:2,novel:1,noLateOrders:1,timeout:1})
})
