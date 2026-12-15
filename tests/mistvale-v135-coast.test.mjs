import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v135-air.mjs'
import {schedule} from '../scripts/arena-mistvale-v135.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'

test('Only the two targeted four-way coastal plans change the nested recruitment policy',()=>{
  const found=new Set()
  for(const {config} of schedule('league')){
    const g=createFFA({...config,race:4,races:config.races.with(0,4)})
    try{
      const s=g.view(),x=M.v131Context(s)
      const before=M.v131Pick(x,M.v131Model.choice)
      const next=M.v135Coast(s)
      const changed=config.sides===4&&['x1','x3'].includes(before)
      if(changed){
        assert.equal(M.v131Pick(x,next.prior.prior.prior.choice),'a2')
        assert.equal(next.weights,M.v135Model.weights)
        assert.equal(M.v131Pick(x,M.v131Model.choice),before)
        found.add(before)
      }else assert.equal(next,M.v135Model)
    }finally{g.dispose()}
    if(found.size===2)break
  }
  assert.equal(found.size,2)
})
