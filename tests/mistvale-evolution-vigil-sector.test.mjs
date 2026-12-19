import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {critical} from '../scripts/mistvale-evolution-vigil-sector.mjs'

test('retain the current post covering the strongest accessible firing line, and switch with the threat',()=>{
  const M=runtime(),p=(x,y)=>({x,y,z:0})
  const chief={...p(0,0),id:1,type:'leader',side:0,hp:50}
  const first={...p(1,0),id:2,type:'turtle',side:0,hp:43,mp:2}
  const other={...first,id:3,...p(0,1)}
  const f={friends:[chief,first,other],d:M.distance,chief}
  const ray=(p,loss)=>({p,loss,shield:.75*loss,legs:3})
  const fronts=[{source:4,options:[ray(p(2,0),42),ray(p(0,2),6)]}]
  assert.equal(critical(M,f,fronts,[other,first]).id,first.id)
  fronts[0].options.reverse()
  assert.equal(critical(M,f,fronts,[other,first]).id,first.id)
  fronts[0].options=[ray(p(0,2),42),ray(p(2,0),6)]
  assert.equal(critical(M,f,fronts,[other,first]).id,other.id)
  fronts[0].options=[ray(p(0,2),2)]
  assert.equal(critical(M,f,fronts,[other,first]),undefined)
  fronts[0].options=[{p:p(2,0),loss:30,shield:30}]
  assert.equal(critical(M,f,fronts,[other,first]),undefined)
})
