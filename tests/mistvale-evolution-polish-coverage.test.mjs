import test from 'node:test'
import assert from 'node:assert/strict'
import {barrier} from '../scripts/mistvale-evolution-polish-coverage.mjs'
import {keyOf} from '../scripts/mistvale-evolution-polish-policy.mjs'

const e={phase:0,mode:'line',role:'strike',base:0,choice:0,
  options:[{name:'keep',rank:0,f:{}},{name:'attack',rank:0,f:{power:2}}]}
const r={phase:0,mode:e.mode,role:e.role,key:keyOf(e,1),tests:[['power',1,3]]}
const policy={rules:[r]}

test('Separate absent contexts, different menus and unmet thresholds on a whole game',()=>{
  const opening={...e,mode:'opening'},missing={...e,options:e.options.slice(0,1)}
  assert.equal(barrier({rules:[]},[e],false),'noRule')
  assert.equal(barrier(policy,[opening],false),'noContext')
  assert.equal(barrier(policy,[missing,opening],false),'differentMenu')
  assert.equal(barrier(policy,[missing,e,opening],false),'threshold')
  assert.throws(()=>barrier(policy,[e],true))
})
test('A fired rule may or may not change the issued commands',()=>{
  const p={rules:[{...r,tests:[]}]},change={...e,choice:1}
  assert.equal(barrier(p,[change],false),'sameCommands')
  assert.equal(barrier(p,[change],true),'changed')
  assert.throws(()=>barrier(p,[e],false))
})
