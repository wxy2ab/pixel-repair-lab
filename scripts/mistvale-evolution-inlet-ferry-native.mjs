// Execute the learned replay order in the native engine. Charge every call
// to act, including all opponents and ends. Prefixes are created lazily,
// never simulated beyond the deepest *paid* checkpoint.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {actions,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {improve} from './mistvale-evolution-inlet-ferry-learn.mjs'
const eq=assert.deepEqual

function advance(M,mask,g,memories,seat,factory,limit){
  const trace=[],halt=Symbol(),act=g.act
  assert.ok(Number.isSafeInteger(limit)&&limit>0)
  const players=memories.map((memory,k)=>{
    const rival={...M.v1312Model,memory},base=v=>M.v1312Turn(v,rival)
    if(k!==seat||!factory)return mask.wrap(base)
    const ctx={fallback:base,notify(){}}
    const init=factory(M,ctx,base,()=>{})
    return mask.wrap(checked(M,ctx,init,()=>assert.fail('Command repair')))
  })
  g.act=a=>{
    assert.ok(act(a))
    // The final permitted command may itself be decisive.
    if(trace.length===limit&&g.s.phase==='playing')throw halt
  }
  try{
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {trace,result}
  }catch(error){
    if(error!==halt)throw error
    return {trace}
  }finally{g.act=act}
}

export function optimize(M,mask,ctx,seat,order){
  const {map,base}=ctx,b=terminal(base,seat),offset={}
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.players===2)
  eq(order.slice().sort(),actions.map(t=>t.name).sort())
  for(const start of [4,6]){
    offset[start]=base.trace.findIndex(([k,r])=>k===seat&&r===start)
    assert.ok(offset[start]>0)
  }
  const g=open(map.config),prefix=[],branches=[]
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[base.combat,map.terrain])
    const original=g.view
    g.view=()=>{const v=original();v.config.seed=0;return v}
    const memories=map.seats.map(()=>({}))
    const points=new Map()
    function store(){
      points.set(prefix.length,{point:g.snapshot(),saved:structuredClone(memories)})
    }
    store()
    function extend(end){
      if(end<=prefix.length)return
      g.restore(points.get(prefix.length).point)
      for(const index of [...new Set([offset[4],offset[6],end])]){
        if(index>end||index<=prefix.length)continue
        const next=advance(M,mask,g,memories,seat,null,index-prefix.length)
        assert.ok(!next.result)
        prefix.push(...next.trace)
        eq(prefix.length,index)
        eq(digest(prefix),digest(base.trace.slice(0,index)))
        if(index===offset[4]||index===offset[6]){
          eq([g.side,g.s.round],[seat,index===offset[4]?4:6])
          store()
        }
      }
    }
    const call=improve(b,offset,order,(name,cut,room)=>{
      extend(cut)
      const {point,saved}=points.get(cut)
      g.restore(point)
      const driver=execute(actions.find(t=>t.name===name))
      const r=advance(M,mask,g,structuredClone(saved),seat,driver,room)
      const row={name,cut,room,trace:r.trace},paid=r.trace.length
      branches.push(row)
      if(!r.result)return {paid}
      const trace=prefix.slice(0,cut).concat(r.trace)
      row.result=r.result
      row.y=terminal({trace,hash:traceHash(trace),result:r.result},seat)
      return {paid,y:row.y}
    })
    extend(call.log.reduce((s,t)=>s+t.prefix,0))
    eq(call.spent,prefix.length+branches.reduce((s,t)=>s+t.trace.length,0))
    return {prefix,branches,call}
  }finally{g.dispose()}
}
