// Paired training counterfactual. Make the same economic change before
// either controller may change the formation. Never prescribe purchases
// that are not available in the ordinary strategy menu.
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {flank} from './mistvale-evolution-duty-flank.mjs'

export function switchAtMenu(options){
  const from=options[0].name
  if(!['levy','battery','guard','reserve'].includes(from))return 0
  const names=from==='battery'?['levy']:['battery','levy']
  for(const name of names){
    const k=options.findIndex(t=>t.name===name)
    if(k>0)return k
  }
  return 0
}
export function supply(M,ctx,model,mode){
  const {memory,notify}=ctx
  const weights={schema:1,stage:0,heads:{}}
  let changed=false,pending
  function decide(kind,options){
    if(changed||kind!=='strategy')return 0
    const x=options[0].x
    if(x.round<5||x.round>10||x.risk>=1||x.threats>=2)return 0
    const pick=switchAtMenu(options)
    if(!pick)return 0
    changed=true
    pending={x,from:options[0].name,to:options[pick].name}
    return pick
  }
  const support={...ctx,notify:t=>notify({...t,formationStart:!!t.opening,opening:false})}
  const role=mode==='supply-first'?firstDuty(M,support,model):
    mode==='supply-flank'?flank(M,support,model):null
  return live=>{
    if(changed||live.round>10)return role&&changed?role(live):ctx.fallback(live)
    if(live.round<5)return ctx.fallback(live)
    const driver=M.v1313Turn(live,{memory,weights,decide})
    if(!pending)return driver
    return {next(v=live){
      const action=driver.next(v)
      if(pending&&action){
        notify({...pending,action,round:v.round,stage:'supply',opening:true})
        pending=null
      }
      return action
    }}
  }
}
