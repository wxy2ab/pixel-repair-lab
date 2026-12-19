import {test} from 'node:test'
import assert from 'node:assert/strict'
import {difference,summary,spend} from '../scripts/mistvale-evolution-inlet-factor.mjs'
test('paired interaction retains both opening records and skips ties',()=>{
  const arm=(past,win)=>({normal:{win:false,past},guild:{win},line:{win:!win}})
  const v={i:7,seat:2,ordinary:arm('x',true),invested:arm('y',false)}
  const r={...v,...difference(v)}
  assert.equal(r.shift,-2)
  assert.deepEqual(summary([r]),{seats:1,ordinary:{normal:0,guild:1,line:0},invested:{normal:0,guild:0,line:1},
    different:1,reversals:['7/2']})
  v.ordinary.guild.win=false
  assert.equal(difference(v).reversal,false)
})
test('spending counts own commands in the specified window only',()=>{
  const rows=[[0,5,{kind:'recruit'}],[1,4,{kind:'recruit'}],[1,5,{kind:'hireHero'}],
    [1,12,{kind:'bond'}],[1,13,{kind:'bond'}]]
  assert.deepEqual(spend(rows,1),{heroes:1,recruits:0,bonds:1,build:0,trade:0})
})
