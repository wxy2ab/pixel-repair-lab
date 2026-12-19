// Reserve a true frontline recruit or train the lord before the
// incumbent spends the turn's resources on another bow unit.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {watch as cover} from './mistvale-evolution-inlet-stranded-watch-cover-policy.mjs'
import {warning,retreat} from './mistvale-evolution-inlet-stranded-watch-policy.mjs'
export function provision(P,v,method){
  const s=P.v4Visible(v),l=s.units.find(t=>t.type==='leader'&&!t.side&&t.hp>0)
  if(!l)return
  const w=warning(P,s,l)
  if(!w.reason)return
  if(method==='vigor'){
    return P.v11Orders.lesson(s,l,'vigor')
  }
  const field=publicField(P,s),d=P.distance
  const cells=P.recruitCells(v).filter(p=>!p.z&&field.safe(p)&&d(l,p)===1)
  if(!cells.length||w.guards)return
  const escape=retreat(P,v,s,l,w)?.action
  const types=P.recruitTypes(s).map(type=>P.twilightUnit(s,{type,side:0})).filter(t=>['line','armor'].includes(P.formation(t)))
  const recruit=types.sort((a,b)=>P.stats(a).cost-P.stats(b).cost).find(t=>P.stats(t).cost<=s.gold[0])
  if(!recruit)return
  const cell=escape?cells.sort((a,b)=>d(escape,a)-d(escape,b))[0]:cells[0]
  return {kind:'recruit',type:recruit.type,...cell}
}
export function watch(M,ctx,base,record,method){
  const P=masked(visible(M)),main=cover(M,ctx,base,record,'facing')
  let purchased=false
  return live=>{
    if(purchased||live.config.victory!=='leaders'||live.round<5||live.round>10)return main(live)
    let driver
    return {next(v=live){
      if(!driver&&!purchased){
        const a=provision(P,v,method)
        if(a){
          purchased=true
          ctx.notify({stage:'watch',why:method,round:v.round,action:a})
          return a
        }
      }
      driver??=main(v)
      return driver.next(v)
    }}
  }
}
