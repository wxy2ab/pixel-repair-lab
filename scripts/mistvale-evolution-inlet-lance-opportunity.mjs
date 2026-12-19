// A negative screen is an exact control only when no policy command
// was issued anywhere along that seat's original trajectory.
import assert from 'node:assert/strict'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {plans,surge} from './mistvale-evolution-inlet-lance-bank.mjs'
const pass=()=>()=>({next:()=>null})
export function opportunities({M,mask},m,ref,adapter=surge,q=plans.volley){
  const found=m.seats.map(()=>null),events=m.seats.map(()=>[])
  const starts=m.seats.map(k=>adapter(pass,q)(M,{notify:e=>events[k].push(e)}))
  replay(M,mask,m,ref.data,(k,r,a,start)=>start&&!found[k],
    (v,a,offset,k,round)=>{
      const order=starts[k](v).next(v)
      if(!order){
        assert.equal(events[k].length,0)
        return
      }
      assert.equal(events[k].length,1)
      const e=events[k][0]
      assert.deepEqual([e.stage,e.round,e.action],['lance',round,order])
      found[k]={offset,round,previous:a,event:e}
    })
  return found
}
