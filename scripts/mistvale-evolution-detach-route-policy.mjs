// A leader kill switches that army to the common remnant controller.
// It does not win an elimination game. Once confirmed in public, switch
// over to filling missing combat roles, then resume ordinary orders.
import {publicAxis} from './mistvale-evolution-relief-public.mjs'
import {menu} from './mistvale-evolution-lineage-policy.mjs'

export function reinforce(offers){
  const scores=offers.filter(t=>t.action.kind==='recruit'&&t.reserve>=2).map(t=>{
    const x=t.features
    const value=.21*x.hp+.4*x.power+2.2*x.reach+1.3*x.mp+4*x.magic+
      5.8*x.gaps+Math.min(5,x.heal)+2*x.fast-1.1*x.copies-.49*x.price
    if(!Number.isFinite(value))throw Error('Bad roster offer')
    return {action:t.action,features:x,value}
  })
  return scores.sort((a,b)=>b.value-a.value)[0]
}
export function down(M,s,last){
  if(!last||s.fog&&!M.explored(s,last))return false
  return !s.units.some(t=>t.id===last.id&&t.side>0&&t.hp>0)
}
export function detach(M,ctx,model,k,log){
  if(!['sever','sustain','flank'].includes(k))throw Error('Unknown elimination plan')
  let check,release=null
  const route=publicAxis(M,{...ctx,notify:e=>{
    if(e.stage==='chief'&&e.action.kind==='attack')check={id:e.action.target,...e.goal}
    ctx.notify(e)
  }},model,k==='flank'?'flank':'pressure',log)
  return live=>{
    let burst,ordinary,bought=false
    if(release===null)burst=route(live)
    return {next(v=live){
      if(release===null&&check){
        const s=M.v4Visible(v)
        if(k!=='sustain'&&down(M,s,check)){
          release=v.round
          log.push({round:release,defeated:check.id})
        }
        check=null
      }
      if(release===null)return burst.next(v)
      if(!ordinary&&!bought&&v.round>release&&v.round<=release+5){
        bought=true
        const entry=reinforce(menu(M,v))
        if(entry){
          ctx.notify({round:v.round,stage:'replace',...entry})
          return entry.action
        }
      }
      ordinary??=ctx.fallback(v)
      return ordinary.next(v)
    }}
  }
}
