import assert from 'node:assert/strict'
import test from 'node:test'
import {posted,remain} from '../scripts/mistvale-evolution-vigil-hold.mjs'

const order={seat:2,round:6,id:2}
function scene(){
  const unit=(id,type,x)=>({id,type,x,mp:4,hp:36,side:0})
  const lord=unit(1,'leader',0),guard=unit(2,'line',1),other=unit(3,'archer',2)
  const live={round:6,seat:2,units:[lord,guard,other],
    get seed(){assert.fail('read seed')},get rng(){assert.fail('read RNG')}}
  const M={distance:(a,b)=>Math.abs(a.x-b.x)}
  return {M,live,lord,guard,other}
}
test('only the assigned adjacent escort loses optional movement in the planning view',()=>{
  const {M,live,lord,guard,other}=scene()
  const view=posted(M,live,order)
  assert.equal(view.units[0],lord)
  assert.equal(view.units[2],other)
  assert.deepEqual(view.units[1],{...guard,mp:0})
  assert.equal(guard.mp,4)
  assert.equal(posted(M,live,{...order,round:5}),live)
  assert.equal(posted(M,live,{...order,seat:0}),live)
  lord.x=4
  assert.equal(posted(M,live,order),live)
})
test('a full unit cannot receive an illegal refill through a masked planning view',()=>{
  const {M,live,guard}=scene()
  let calls=0,checks=0
  M.usable=(v,u,item)=>{
    checks++
    assert.equal(v,live)
    assert.equal(u,guard)
    assert.equal(item,'tailwind')
    return false
  }
  const fallback=v=>{
    calls++
    if(calls===1){
      assert.equal(v.units[1].mp,0)
      return {next:()=>({kind:'use',item:'tailwind',id:2})}
    }
    assert.equal(v,live)
    let i=0
    return {next:t=>{
      assert.equal(t,live)
      return i++?{kind:'end'}:{kind:'attack',id:2,target:8,attack:0}
    }}
  }
  const driver=remain(M,live,order,fallback)
  assert.equal(driver.next(live).kind,'attack')
  assert.equal(driver.next(live).kind,'end')
  assert.deepEqual([calls,checks],[2,1])
})
test('the planner may shoot or heal from the post and the live unit keeps real MP',()=>{
  const {M,live,guard}=scene()
  const attack={kind:'attack',id:2,target:8,attack:0}
  const run=remain(M,live,order,()=>({next:v=>{
    assert.equal(v.units[1].mp,0)
    assert.equal(guard.mp,4)
    return attack
  }}))
  assert.equal(run.next(live),attack)
  assert.equal(guard.mp,4)
})
test('an implicit movement or invalid march is re-evaluated on the real board',()=>{
  for(const action of [{kind:'move',id:2,x:5,y:0},{kind:'order',id:2,order:'march'}]){
    const {M,live}=scene()
    M.recipients=v=>{assert.equal(v,live);return []}
    let starts=0
    const run=remain(M,live,order,v=>{
      starts++
      return {next:()=>v===live?{kind:'end'}:action}
    })
    assert.equal(run.next(live).kind,'end')
    assert.equal(starts,2)
  }
})
