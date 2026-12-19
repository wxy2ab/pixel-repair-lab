import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {surge} from './mistvale-evolution-inlet-bridge-surge-sun-policy.mjs'
import {trio} from './mistvale-evolution-inlet-bridge-surge-v2-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'

export function provision(M,ctx,base,create,q){
  const P=masked(visible(M)),pending=[],sink={...ctx,notify:t=>pending.push(t)}
  const original=surge(M,sink,base,inner=>trio(M,inner,base,create,q),q)
  let watch,armed,kept=false
  return live=>{
    const driver=original(live)
    let steps=0,shift=false
    return {next(v=live){
      const s=P.v4Visible(v)
      if(watch){
        if(!s.units.some(t=>t.id===watch.id&&t.hp>0)&&(!s.fog||P.explored(s,watch)))armed=v.round
        watch=null
      }
      function issue(action,why){
        pending.length=0
        ctx.notify({stage:'provision',action,why,round:v.round,funds:P.v11Orders.funds(s),points:s.commands[0].points})
        return action
      }
      if(armed&&v.round<=armed+1&&steps++<30){
        const {build,craft}=P.v11Orders
        const r=P.economy.recipes.skyhorn
        if(!P.economy.has(s,0,r.need,r.branch,r.level)){
          const need=P.buildingGate(s,r.need,r.level).capital
          const action=build(s,r.need,r.level,r.branch)||build(s,'capital',need,1)
          if(action)return issue(action,'enable-horn')
        }
        if(q.shift&&!shift&&v.round===armed){
          shift=true
          const c=P.v7Context(s)
          const enemy=c.ranked.filter(t=>t.lord).sort((a,b)=>b.units.length-a.units.length)[0]?.lord
          const escort=c.line.filter(u=>!u.acted&&!u.guard&&u.mp&&u.hp>0&&!u.z&&!u.transport&&u.type!=='leader').sort((a,b)=>
            c.range.get(b).mp+c.range.get(b).reach-c.range.get(a).mp-c.range.get(a).reach)[0]
          const a=enemy&&escort&&approach(P,v,c,escort,enemy,9,0)
          if(a)return issue(a,'escort')
        }
      }
      const a=driver.next(v)
      if(!armed&&a.kind==='attack')watch=s.units.find(t=>t.type==='leader'&&t.side&&t.id===a.target)
      if(!armed&&q.saveOrder&&!kept&&a.kind==='order'&&a.order==='ward'&&s.commands[0].points>=5){
        kept=true
        return issue({kind:'end'},'keep-command')
      }
      if(!armed&&q.mount&&a.kind==='promote'&&s.units.some(t=>t.id===a.id&&t.type==='rider'))
        return issue({...a,branch:1},'mount')
      for(const t of pending)ctx.notify(t)
      pending.length=0
      return a
    }}
  }
}
