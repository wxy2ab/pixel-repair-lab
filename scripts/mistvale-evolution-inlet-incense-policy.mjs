// Wind incense is a layer-wide refill. The id on a use action identifies
// the layer, not the only recipient. Leave the active attack sequence
// intact when any ally can reach a visible leader after the refill.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'
import {alertFor} from './mistvale-evolution-inlet-early-threat-alert.mjs'
import {warning,retreat} from './mistvale-evolution-inlet-stranded-watch-policy.mjs'

export const methods=['finish','unspent']
const alive=u=>u.hp>0&&!u.guard&&!u.transport
const ground=u=>alive(u)&&!u.z
const leader=s=>s.units.find(t=>!t.side&&t.type==='leader'&&ground(t))
export function opportunity(P,s,id){
  const user=s.units.find(t=>t.id===id&&!t.side)
  if(!user)return []
  const layer=t=>(t.z??0)===(user.z??0)
  const targets=s.units.filter(t=>t.side&&alive(t)&&layer(t)&&t.type==='leader'&&(!s.fog||P.explored(s,t)))
  // An upper bound is intentional. An obstructed path can only prevent
  // a saving intervention. The incumbent still checks the real movement.
  return s.units.filter(u=>!u.side&&alive(u)&&layer(u)&&!u.acted&&
    targets.some(t=>P.distance(u,t)<=Math.max(u.mp,P.stats(u).mp)+P.stats(u).reach))
    .map(u=>u.id)
}
export function sharedBurst(here,hp){
  const damage=here.wave.filter(t=>t.need<=here.refills&&t.raw>0).map(t=>t.raw).sort((a,b)=>b-a)
  return damage.length>=2&&damage[0]+damage[1]>=.65*hp&&here.guards<2
}
export function protection(method,models){
  if(!methods.includes(method))throw Error('Unknown group protection')
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    return live=>{
      const main=base(live)
      if(live.config.sides!==2||live.config.victory!=='leaders'||!live.config.townLimits?.actions||
         live.round>models.duel.finalRound)return main
      let end,stop=false,used=0,withdraw=false,screen,ordered=false
      return {next(v=live){
        if(!end){
          const a=main.next(v)
          const refill=a.kind==='use'&&a.item==='tailwind'
          if(refill)used++
          const last=refill&&used>=3&&v.bag?.tailwind===1
          if(!last&&a.kind!=='end')return a
          const s=P.v4Visible(v),u=leader(s)
          if(!u)return a
          if(last){
            const shooters=opportunity(P,s,a.id)
            record({stage:'refill',round:v.round,shooters,used})
            if(shooters.length||method==='unspent')return a
          }
          const here=warning(P,s,u),risk=alertFor(P,v,models,'end').lost
          // A dose can simultaneously help every unit on the same layer.
          // The enemy stock is unknown. Include the three-dose scenario
          // even when our own bag is empty.
          const wave=s.units.filter(t=>t.side&&ground(t)&&(!s.fog||P.explored(s,t))).map(t=>{
            const r=P.stats(t),gap=P.distance(t,u)
            const need=Math.max(0,Math.ceil((gap-r.reach)/Math.max(1,r.mp))-1)
            const raw=Math.max(...r.attacks.filter(w=>gap<=w.reach+r.mp*4).map(w=>w.damage*w.strikes),0)
            return {need,raw}
          })
          const burst=v.round>=6&&sharedBurst({wave,refills:3,guards:here.guards},u.hp)
          if(!risk.alert&&!burst)return a
          stop=last
          end=last?{kind:'end'}:a
          record({stage:'warning',round:v.round,method,risk,burst,stop,guards:here.guards,nearest:here.nearest})
        }
        const s=P.v4Visible(v),u=leader(s)
        if(!u)return end
        const emit=(why,action)=>{
          ctx.notify({stage:'protection',why,action,round:v.round})
          return action
        }
        if(!withdraw){
          withdraw=true
          const move=retreat(P,v,s,u,warning(P,s,u))
          if(move)return emit('withdraw',move.action)
        }
        screen??=tactic(M,ctx,()=>({next:()=>end}),'wall')(v)
        const a=screen.next(v)
        if(a.kind!=='end')return a
        const pool=s.commands[0]
        if(!ordered&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&
           P.recipients(s,u.id,'ward').some(t=>t.id===u.id)){
          ordered=true
          return emit('ward',{kind:'order',id:u.id,order:'ward'})
        }
        return stop?emit('save-last-dose',end):end
      }}
    }
  }
}
