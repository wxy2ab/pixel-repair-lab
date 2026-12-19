import test from 'node:test'
import assert from 'node:assert/strict'
import {screenSlot} from '../scripts/mistvale-evolution-inlet-shieldwatch-strict-policy.mjs'

test('Only a legal frontline interception of a physical shot can move a defender',()=>{
  const d=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
  const lord={x:0,y:0,side:0},u={id:2,x:2,y:1,side:0,hp:40,mp:4}
  const foe={id:3,x:2,y:0},attack={reach:2,magic:false}
  const b={s:{units:[lord,u,foe]},foes:[{u:foe,r:{attacks:[attack]}}],lord}
  const forecast={threats:[{...foe,attack:0,kill:.6}]}
  const P={formation:()=> 'armor',distance:d,mapOf:()=>({w:4,h:4}),
    moves:()=>[{x:0,y:1,path:[{}]},{x:1,y:0,path:[{}]}],
    evasion:()=>0,inReach:(_,p)=>p.x===2,
    canScreen:(t,l,g)=>d(t,l)>=2&&d(g,l)===1&&d(t,g)+1===d(t,l),
    v11Orders:{move:(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y})}}
  assert.deepEqual(screenSlot(P,{},b,forecast,[u]).action,{kind:'move',id:2,x:1,y:0})
  attack.magic=true
  assert.equal(screenSlot(P,{},b,forecast,[u]),undefined)
  attack.magic=false
  P.canScreen=()=>false
  assert.equal(screenSlot(P,{},b,forecast,[u]),undefined)
})
