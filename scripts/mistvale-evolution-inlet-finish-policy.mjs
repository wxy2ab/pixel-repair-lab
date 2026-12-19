// The finisher arms on two distinct, visible opposing lords disappearing
// after our own attacks. No turn numbers, map coordinates or archived
// actions are supplied to this controller.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'

export const choices=[
  {name:'stride',stride:true},
  {name:'reserve',reserve:true},
  {name:'relay',stride:true,reserve:true},
  {name:'pursue',chase:true},
  {name:'cache',chase:true,cache:true},
  {name:'train',chase:true,train:true},
  {name:'pair',chase:true,pair:true},
  {name:'trainpair',chase:true,pair:true,train:true}
]
const active=u=>u&&!u.acted&&!u.guard&&u.hp>0&&!u.z&&!u.transport&&u.type!=='leader'
export function rank(P,c,goal){
  return c.line.filter(u=>active(u)&&c.range.get(u).reach>1).map(u=>{
    const r=c.range.get(u),power=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
    const legs=Math.max(0,(P.distance(u,goal)-u.mp-r.reach)/Math.max(1,r.mp))
    return {u,score:power+5*r.reach-2*legs+u.hp*.22}
  }).sort((a,b)=>b.score-a.score).map(t=>t.u)
}
function pursue(P,base,q,emit,lastRound){
  const {craft,lesson,item,build}=P.v11Orders
  return live=>{
    const setup=live.round===lastRound,moved=new Set(),fired=new Set()
    let n=0,refills=0,horns=0,done
    function act(v){
      const s=P.v4Visible(v)
      if(!s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return
      const c=P.v7Context(s),t=c.ranked.find(t=>t.lord)??c.ranked.find(t=>t.goal)
      const promoted=c.line.find(P.promotable)
      if(promoted)return {kind:'promote',id:promoted.id,branch:1}
      if(!t)return
      const goal=t.lord??t.goal,units=rank(P,c,goal),u=units[0]
      const supply=(u,k)=>P.usable(s,u,k)?item(u,k):!s.bag[k]&&craft(s,k)
      if(q.train){
        const best=c.line.filter(z=>z.hp>0&&c.range.get(z).reach>1).sort((a,b)=>{
          const power=z=>Math.max(...c.range.get(z).attacks.map(w=>w.damage*w.strikes))
          return power(b)-power(a)
        })[0]
        if(best&&!best.training?.discipline){
          const action=lesson(s,best,'aimcraft')||build(s,'academy',3,1)
          if(action)return action
        }
      }
      if(q.cache&&!s.bag.skyhorn&&!fired.size){
        const a=craft(s,'skyhorn')||build(s,'sanctum',4,1)
        if(a)return a
      }
      if(setup)return {kind:'end'}
      const enemy=t.lord
      if(enemy){
        const used=c.line.find(z=>fired.has(z.id)&&z.acted&&P.inReach(s,z,enemy,c.range.get(z).reach))
        if(used&&horns<3){
          const a=supply(used,'skyhorn')
          if(a){if(a.kind==='use')horns++;return a}
        }
        const shot=salvos(P,s,c,enemy,v,{safe:false})
        if(shot){
          const {p,u:shooter,attack}=shot,pool=s.commands[0]
          if(shooter!==p)return P.v11Orders.move(shooter,p)
          if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,shooter.id,'charge').length)
            return {kind:'order',id:shooter.id,order:'charge'}
          const invest=lesson(s,shooter,'flurry')||!shooter.tonic&&supply(shooter,'hawkbrew')
          if(invest)return invest
          fired.add(shooter.id)
          return {kind:'attack',id:shooter.id,target:enemy.id,attack}
        }
      }
      if(!u)return
      const team=units.slice(0,q.pair?2:1)
      for(const a of team){
        if(!a.mp||moved.has(a.id))continue
        moved.add(a.id)
        const step=approach(P,v,c,a,goal,0,a===u?0:1)
        if(step)return step
      }
      if(refills<10){
        const need=team.filter(a=>a.mp<c.range.get(a).mp&&P.distance(a,goal)>c.range.get(a).reach)
        if(!need.length)return
        const a=need.length>1&&supply(c.chief,'tailwind')||supply(need[0],'elixir')
        if(a?.kind==='use'){
          refills++
          if(a.item==='tailwind')moved.clear()
          else moved.delete(a.id)
        }
        return a
      }
    }
    return {next(v=live){
      if(!done&&n++<98){
        const action=act(v)
        if(action)return emit(v,action,'chase')
      }
      done??=base(v)
      return done.next(v)
    }}
  }
}
export function finish(M,ctx,base,create,q){
  const P=masked(visible(M)),retired=new Set(),pending=[]
  const start=create({...ctx,notify:e=>pending.push(e)})
  const emit=(v,action,why)=>{
    ctx.notify({stage:'finish',round:v.round,action,why,mode:q.name})
    return action
  }
  let watch,armed,handler
  return live=>{
    let driver,next,extra
    return {next(v=live){
      if(extra)return emit(v,{kind:'end'},'complete-movement')
      if(watch){
        const s=P.v4Visible(v)
        if(!s.units.some(t=>t.id===watch.id&&t.hp>0)&&(!s.fog||P.explored(s,watch))){
          retired.add(watch.id)
          if(!armed&&retired.size>=2){
            armed=v.round
            if(q.chase)handler=pursue(P,base,q,emit,armed)
          }
        }
        watch=null
      }
      if(handler&&v.round<=armed+3){
        next??=handler(v)
        return next.next(v)
      }
      driver??=start(v)
      const a=driver.next(v)
      if(a.kind==='attack'){
        const target=P.v4Visible(v).units.find(t=>t.side&&t.id===a.target&&t.type==='leader')
        if(target)watch={id:target.id,x:target.x,y:target.y,z:target.z??0}
      }
      if(armed&&v.round<=armed+1){
        if(q.reserve&&a.kind==='order'&&a.order==='ward'){
          const c=P.v7Context(P.v4Visible(v))
          if(!c.foes.some(u=>P.distance(c.chief,u)<=c.range.get(u).mp+c.range.get(u).reach+2)){
            pending.length=0
            return emit(v,{kind:'end'},'save-order')
          }
        }
        if(q.stride&&!extra&&a.kind==='end'){
          const s=P.v4Visible(v),c=P.v7Context(s),enemy=c.ranked.find(t=>t.lord)?.lord
          if(enemy){
            const u=rank(P,c,enemy).find(z=>z.mp>0)
            const step=u&&approach(P,v,c,u,enemy,0,0)
            if(step){
              extra=true
              pending.length=0
              return emit(v,step,'use-movement')
            }
          }
        }
      }
      for(const event of pending)ctx.notify(event)
      pending.length=0
      return a
    }}
  }
}
