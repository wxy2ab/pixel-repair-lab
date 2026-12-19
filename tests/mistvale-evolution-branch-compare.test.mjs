import test from 'node:test'
import assert from 'node:assert/strict'
import {paired} from '../scripts/mistvale-evolution-branch-compare.mjs'

const row=(i,a,b)=>{
  const game=(v,index)=>v===null?null:{i,stage:1,players:2,combat:14,stream:0,seat:1,
    win:!!v,timeout:false,losses:3,rounds:3,actions:21,hash:i+'/'+index+'/'+v,link:i+'/'+index+'/'+v,edits:3}
  return {id:'1-'+i,i,stage:1,players:2,rootActions:42,branch:a.map(game),focus:b.map(game),
    meta:a.map(()=>({role:'draft',mode:'opening'}))}
}
test('Each step compares only still unsolved maps and keeps both full coverage histories',()=>{
  const games=[row(0,[1,null],[0,1]),row(1,[0,1],[1,null]),row(2,[0,0],[0,1]),row(3,[0,1],[0,0])]
  const {steps:[a,b]}=paired(games,2)
  assert.equal(a.stats.all.maps,4)
  assert.deepEqual(a.cumulative,{branch:1,focus:1,both:0,either:2,branchOnly:['1-0'],focusOnly:['1-1']})
  assert.equal(b.stats.all.maps,2)
  assert.equal(b.byFirstRole.draft.wins,1)
  assert.deepEqual(b.cumulative,{branch:3,focus:3,both:2,either:4,branchOnly:['1-3'],focusOnly:['1-2']})
  assert.throws(()=>paired(games.concat(games[0]),2))
})
test('Do not score a missing proposal as a loss or silently discard its map',()=>{
  const {steps:[t]}=paired([row(0,[null],[1]),row(1,[0],[null])],1)
  assert.equal(t.stats,null)
  assert.deepEqual(t.missing,['1-0','1-1'])
  assert.equal(t.cumulative.focus,1)
})
