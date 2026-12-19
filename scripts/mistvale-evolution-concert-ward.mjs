// Re-run the baseline watch player, postponing its ward until the last
// adjacent recruit has arrived. Other actions, including a move out of
// the keep, must wait for the actual command. No engine state is mutated.
import {watch} from './mistvale-evolution-concert-watch.mjs'
export function previewWard(M,v,order){
  const q={...v,units:v.units.map(u=>({...u})),commands:v.commands.map(p=>({...p}))}
  if(!M.command(q,order,[]))throw Error('Cannot plan the reserved ward')
  return q
}
export function late(M,ctx,intent,model,log){
  let events=[]
  const base=watch(M,{...ctx,notify:e=>events.push(e)},intent,model,()=>{})
  return live=>{
    let ward,queue
    const driver=base(live)
    function read(v){
      events=[]
      const a=driver.next(v)
      return {a,events}
    }
    function send(t){
      for(const e of t.events){
        if(e.stage==='reinforce')log(e)
        ctx.notify(e)
      }
      return t.a
    }
    return {next(v=live){
      if(queue){
        const t=queue
        queue=null
        return send(t)
      }
      if(!ward){
        const t=read(v)
        if(!t.events.some(e=>e.stage==='reinforce'&&e.reason==='ward'))return send(t)
        ward=t
      }
      // Ignore only the reserved points in the planning copy. Shop
      // purchases are paid in the original game on every call.
      const next=read(previewWard(M,v,ward.a))
      if(next.events.some(e=>e.stage==='reinforce'&&e.reason==='screen'))return send(next)
      const order=ward
      queue=next
      ward=null
      return send(order)
    }}
  }
}
