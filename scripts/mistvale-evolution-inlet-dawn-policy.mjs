// The city economy still runs every turn. The detachment may exploit spare
// march points before the old opening sends its units to local chests.
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

export const choices=[
  {name:'reference'},
  {name:'forward',from:1,n:1},
  {name:'company',from:1,n:3},
  {name:'second',from:2,n:2},
  {name:'patrol',screen:3},
  {name:'split',from:1,n:1,screen:3},
  {name:'split-late',from:2,n:1,screen:4},
  {name:'pin',from:1,n:2,screen:3,charge:true},
  {name:'pursue',from:1,n:1,screen:3,charge:true,drink:true}
]
const active=u=>u.type!=='leader'&&u.hp>0&&!u.z&&!u.transport&&!u.acted&&!u.guard
export function dawn(M,ctx,original,q){
  const P=masked(visible(M)),d=P.distance
  const {item,craft,move}=P.v11Orders
  return live=>{
    const round=live.round
    const screen=round>=q.screen&&round<=5,forward=round>=q.from&&round<=4
    if(!screen&&!forward)return original(live)
    let delegate,steps=0,focus,done=false
    const marched=new Set(),patrolled=new Set()
    function choose(v){
      const s=P.v4Visible(v)
      if(!s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return
      const c=P.v7Context(s),{chief,range}=c,group=c.line.filter(active)
      const ranked=group.filter(u=>range.get(u).reach>=2).sort((a,b)=>
        range.get(b).reach-range.get(a).reach||range.get(b).mp-range.get(a).mp)
      const forwardIds=ranked.slice(0,q.n??0)
      const goal=c.ranked.find(t=>t.lord)?.lord
      if(forward&&goal){
        for(const u of forwardIds){
          if(marched.has(u.id)||!u.mp)continue
          marched.add(u.id)
          const action=approach(P,v,c,u,goal,round===4?4:6,0)
          if(action)return {action,role:'advance',target:goal.id}
        }
      }
      if(!screen||done)return
      // Evaluate full next-turn movement rather than the zero MP seen
      // just after a raider has moved. Only public ranged units qualify.
      const threats=c.foes.filter(t=>active({...t,acted:false})&&range.get(t).reach>=2&&t.side>0)
      const slack=t=>d(t,chief)-range.get(t).reach-range.get(t).mp
      const target=threats.sort((a,b)=>slack(a)-slack(b)).find(t=>focus===undefined||t.id===focus)
      if(!target||slack(target)>5)return
      focus=target.id
      const guards=group.filter(t=>!forwardIds.includes(t))
      const hit=salvos(P,s,{...c,line:guards},target,v,{safe:false})
      if(hit){
        const {u,p,attack}=hit
        let action
        const pool=s.commands?.[0]
        if(p!==u)action=move(u,p)
        else if(q.charge&&pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
          action={kind:'order',id:u.id,order:'charge'}
        else if(q.drink&&!u.tonic)action=P.usable(s,u,'hawkbrew')?item(u,'hawkbrew'):!s.bag.hawkbrew&&craft(s,'hawkbrew')
        action||={kind:'attack',id:u.id,target:target.id,attack}
        return {role:'intercept',target:target.id,action}
      }
      for(const u of guards){
        if(patrolled.has(u.id)||!u.mp)continue
        patrolled.add(u.id)
        const action=approach(P,v,c,u,target,3,0)
        if(action)return {role:'patrol',target:target.id,action}
      }
      done=true
    }
    return {next(v=live){
      if(!delegate&&steps++<30){
        const proposal=choose(v)
        if(proposal){
          ctx.notify({...proposal,round,stage:'dawn'})
          return proposal.action
        }
      }
      delegate??=original(v)
      return delegate.next(v)
    }}
  }
}
