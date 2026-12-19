import assert from 'node:assert/strict'
import test from 'node:test'
import {contrasts} from '../scripts/mistvale-evolution-truce-cost.mjs'
import {style} from '../scripts/mistvale-evolution-truce-spending.mjs'

const old={counts:{recruit:1,hireHero:1},next:0,attackers:1}
const later={counts:{hireHero:2},next:15,attackers:1}
const row={original:old,later,after:{win:true}}
test('roster comparisons use actual changes, not the terminal result',()=>{
  assert.equal(style(row),'down_up')
  assert.equal(style({...row,after:{win:false}}),'down_up')
  assert.equal(style({original:later,later:old}),'up_down')
  assert.equal(style({original:later,later}),'same_same')
})
test('a zero balance is a measurement, a missing later turn is censored',()=>{
  const table=contrasts([row,{...row,later:{...later,next:null},after:{win:false}}])
  assert.deepEqual(table.next,{more:{seats:1,wins:1},missing:{seats:1,wins:0}})
  assert.deepEqual(table.hireHero.more,{seats:2,wins:1})
  assert.deepEqual(table.recruit.less,{seats:2,wins:1})
  assert.deepEqual(table.attack.same,{seats:2,wins:1})
})
