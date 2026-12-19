// Release town resources after the first group refill in a limited town.
// Fire and move normally for the entire burst. Change orders only on the
// next turn. An opponent's actual reply is never required in advance.
import {publicAxis} from './mistvale-evolution-relief-public.mjs'
import {talent} from './mistvale-evolution-relief-hard-hire.mjs'
export function release(M,ctx,model,k,log){
  if(!['continue','return','heroes'].includes(k))throw Error('Unknown supply order')
  let burst=null
  const start=publicAxis(M,{...ctx,notify:e=>{
    if(e.action.kind==='use'&&e.action.item==='tailwind')burst??=e.round
    ctx.notify(e)
  }},model,'flank',log)
  return live=>{
    const round=live.round
    if(k==='continue'||!M.townLimits(live).actions||burst===null||round<=burst)return start(live)
    log.push({round,release:burst})
    if(k!=='heroes'||round>burst+5)return ctx.fallback(live)
    let driver,n=0
    return {next(v=live){
      if(!driver){
        const s=M.v4Visible(v)
        if(n<2&&s.eco&&s.units.some(t=>t.type==='leader'&&!t.side&&t.hp>0)){
          const hero=talent(M,s,M.heroOffers(s),{escort:true,keep:4})
          const build=!hero&&M.v11Orders.build(s,'hall',1,1)
          const action=hero?.action??(build&&['build','upgrade'].includes(build.op)&&M.economy.quote(s,build)?build:null)
          if(action){
            n++
            ctx.notify({round,action,stage:hero?'escort':'hall'})
            return action
          }
        }
        driver=ctx.fallback(v)
      }
      return driver.next(v)
    }}
  }
}
