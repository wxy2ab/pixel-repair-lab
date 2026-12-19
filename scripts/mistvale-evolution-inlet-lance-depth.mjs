// Secondary objective: count a second strict improvement on the same seat.
// Before the next board choose from prior evidence, never the current returns.
import {modes} from './mistvale-evolution-inlet-lance-pool.mjs'
export function create(){return {global:{},cells:{}}}
export function pick(state,key){
  const local=state.cells[key]??{}
  function score(k){
    const whole=state.global[k]??0,cell=local[k]??0
    return whole/((state.global.n??0)+40)+cell/((local.n??0)+18)
  }
  return modes.slice().sort((a,b)=>score(b)-score(a))[0]
}
export function learn(state,key,runs){
  const cell=state.cells[key]??={}
  for(const v of [state.global,cell]){
    v.n=(v.n??0)+1
    for(const k of modes){
      const r=runs[k]
      v[k]=(v[k]??0)+r.hit+r.again+.1*r.rescue
    }
  }
}
// Original schedules never see the total horizon in their priority function.
// Their prefixes therefore exactly reproduce a shorter deadline.
export function cut(inputs,run,cap){
  if(!Number.isSafeInteger(cap)||cap<1||cap>run.cap)throw Error('Invalid deadline')
  const count=inputs.map(()=>0)
  let paid=0,complete=0
  for(const t of run.calls){
    if(paid===cap)break
    if(paid+t.paid>cap){paid=cap;break}
    paid+=t.paid
    if(!t.complete)break
    if(t.improved)count[t.seat]++
    complete++
  }
  return {cap,paid,complete,count,hit:count.filter(Boolean).length,again:count.filter(n=>n>1).length,
    rescue:count.filter((n,i)=>n&&!inputs[i].b.win).length}
}
