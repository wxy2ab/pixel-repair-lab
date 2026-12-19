import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {danger,strength,inspect,cohort,summarize} from '../scripts/mistvale-evolution-joint-audit.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {dir} from '../scripts/mistvale-evolution-duty-games.mjs'

const M={distance:(u,v)=>Math.abs(u.x-v.x),stats:u=>u,abilities:u=>u.skills??[],
  skills:{hit:{kind:'attack',spCost:2,reach:4}},skillPoints:u=>u.sp,formation:u=>u.form,
  v4Visible:v=>v,explored:(_,u)=>u.known}
test('owner-side warning uses only visible affordable ranges and normal movement',()=>{
  const lord={type:'leader',side:0,hp:55,x:0}
  const foe={side:1,hp:15,x:7,reach:1,mp:3,skills:['hit'],sp:2,known:true}
  const hidden={...foe,x:1,known:false,get skills(){throw Error('hidden skill')}}
  const s={fog:1,units:[lord,foe,hidden,{side:0,hp:20,x:1,form:'line'}]}
  assert.deepEqual(danger(M,s),{lord:55,near:1,stationary:0,possible:1,visible:1,defenders:1,guards:1})
  foe.sp=1
  assert.equal(danger(M,s).near,0)
  foe.sp=2
  foe.guard=true
  assert.equal(danger(M,s).possible,0)
  lord.hp=0
  assert.equal(danger(M,s),null)
})
test('retrospective strength compares to one rival by physical seat',()=>{
  const lord={x:0,side:2,hp:50}
  const g={side:2,s:{gold:[3,3,3],units:[lord,{x:5,side:1,hp:40},{x:6,side:0,hp:45},
    {x:19,side:1,hp:35},{x:1,side:2,hp:0}]}}
  assert.deepEqual(strength(M,g,1,lord),{count:1,hp:50,closeHP:50,maxHP:75,maxCount:2,
    maxCloseHP:45,foeLocalHP:85,active:2})
})
const file=join(dir,'recovery','056ca2dfac5a55bd99096c3cbac970a352a8e60731bae042a28b1eb666fbda2c','summary.json')
test('archived early elimination loses the next turn before a main-cluster signal',
  {skip:!existsSync(file)&&'Training archive unavailable'},()=>{
    const {rows}=cohort(),r=rows.find(t=>t.id==='2-13')
    const engine=runtime(),restore=installKnownForts(engine)
    try{
      const t=inspect(engine,r)
      assert.equal(t.markers.fall.clock,6)
      assert.equal(t.markers.fall.round,7)
      assert.equal(t.main,null)
      assert.deepEqual(summarize([t]).noResponse,[r.id])
      assert.throws(()=>inspect(engine,{...r,base:{...r.base,trace:r.base.trace.slice(1)}}))
    }finally{restore()}
  })
