import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {checked} from '../scripts/mistvale-evolution-beacon-orders.mjs'

const M={commandTypes:{march:{cost:2}},recipients:(v,id,order)=>v.units.filter(
  u=>u.id===id&&order==='march'&&!u.acted&&u.mp<6)}
const a={kind:'order',order:'march',id:21}
function view(mp=6,points=5,used=false){
  return {round:10,side:0,commands:[{points,used}],units:[{id:21,mp,acted:false}],
    get seed(){throw Error('Private seed')},get rng(){throw Error('Private randomness')}}
}
test('有效军令与普通动作原样保留，不重新规划',()=>{
  const fail=()=>{throw Error('Unexpected guard intervention')}
  for(const item of [a,{kind:'attack',id:4,target:7},{kind:'end'}]){
    const start=checked(M,{fallback:fail},()=>({next:()=>item}),fail)
    const v=view(3,2)
    assert.equal(start(v).next(v),item)
  }
})
test('真实满额或指挥点不足时释放预留，剩余回合只沿用替代策略',()=>{
  for(const guard of [checked,runInNewContext('('+checked.toString()+')')]){
    for(const v of [view(6),view(2,1),view(2,5,true)]){
      let restarts=0,old=0
      const log=[],action={kind:'move',id:21,x:12,y:12,z:0}
      const start=guard(M,{fallback:s=>{
        assert.equal(s,v)
        restarts++
        let next=action
        return {next(){const r=next;next={kind:'end'};return r}}
      }},()=>({next(){old++;return a}}),e=>log.push(e))
      const driver=start(view(0))
      assert.equal(driver.next(v),action)
      assert.deepEqual(driver.next(v),{kind:'end'})
      assert.deepEqual([restarts,old],[1,1])
      assert.deepEqual(JSON.parse(JSON.stringify(log)),[{round:10,prior:a,action}])
    }
  }
})
test('替代命令也要重新验，不将第二次无效命令变成空过',()=>{
  const prior=()=>({next:()=>a})
  for(const action of [a,null,{...a,order:'invalid'}]){
    const v=view()
    const start=checked(M,{fallback:()=>({next:()=>action})},prior)
    assert.throws(()=>start(v).next(v),/Invalid replacement/)
  }
})
