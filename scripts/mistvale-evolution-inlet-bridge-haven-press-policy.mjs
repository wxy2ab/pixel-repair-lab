// A public continuation after our second observed commander kill.
// A fast, durable melee finisher is eligible alongside long-range units.
// Prefer affordable approach plus a repeat attack over a long solo sprint.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
import {bridge} from './mistvale-evolution-inlet-bridge-guard.mjs'
import {improve} from './mistvale-evolution-inlet-exchange.mjs'
import {protection} from './mistvale-evolution-inlet-retry-brief.mjs'

const active=u=>u&&u.hp>0&&!u.guard&&!u.transport&&!u.acted&&!u.z&&u.type!=='leader'
export function priority(P,c,u,goal,q){
  const r=c.range.get(u)
  const power=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
  const gap=Math.max(0,P.distance(u,goal)-u.mp-r.reach)
  const doses=Math.ceil(gap/Math.max(1,r.mp))
  const injury=u.hp/Math.max(r.hp,1)
  return power+u.hp*.15+injury*6+3*r.reach-6*doses+(q.archer&&r.reach>1?36:0)
}
export function surge(M,ctx,base,create,q){
  const P=masked(visible(M)),retired=new Set()
  const opener=bridge(M,ctx,base,create,q)
  let watch,setup
  const {craft,item,lesson,build}=P.v11Orders
  return live=>{
    const initial=opener(live)
    let done,team,closing=false,steps=0,refills=0,horns=0,focus
    const fought=new Set(),moved=new Set()
    function issue(s,action,why){
      ctx.notify({stage:'surge',round:s.round,action,why,team,refills,horns,
        focus,funds:P.v11Orders.funds(s),points:s.commands[0].points})
      return action
    }
    function act(v){
      const s=P.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader'))return
      const c=P.v7Context(s),t=c.ranked.find(t=>t.lord)??c.ranked.find(t=>t.goal)
      if(!t)return
      const enemy=t.lord,goal=enemy??t.goal
      const lead=c.line.find(P.promotable)
      if(lead)return issue(s,{kind:'promote',id:lead.id,branch:1},'promote')
      if(!team){
        team=c.line.filter(active).sort((a,b)=>priority(P,c,b,goal,q)-priority(P,c,a,goal,q))
          .slice(0,q.team).map(t=>t.id)
        focus=t.side
      }
      const units=team.map(id=>c.line.find(t=>t.id===id)).filter(active)
      const supply=(u,k)=>P.usable(s,u,k)?item(u,k):!s.bag[k]&&craft(s,k)
      if(q.cache&&!fought.size&&!s.bag.skyhorn&&!horns){
        const a=craft(s,'skyhorn')
        if(a)return issue(s,a,'reserve-repeat')
      }
      if(enemy){
        const used=c.line.find(z=>fought.has(z.id)&&z.acted&&P.inReach(s,z,enemy,c.range.get(z).reach))
        if(used&&horns<3){
          const a=supply(used,'skyhorn')
          if(a){if(a.kind==='use')horns++;return issue(s,a,'repeat')}
        }
        if(q.close){
          const f=units.find(u=>P.distance(u,enemy)<=c.range.get(u).reach)
          if(f){
            const w=c.range.get(f).attacks
            const power=t=>t.damage*t.strikes
            const attack=w.findIndex(a=>a.range==='melee'&&w.every(t=>power(t)<=power(a)))
            if(attack>=0){
              if(P.distance(f,enemy)===1&&P.preview(s,f.id,enemy.id,attack)){
                fought.add(f.id)
                return issue(s,{kind:'attack',id:f.id,target:enemy.id,attack},'strike')
              }
              const p=P.moves(v,f.id,true).filter(t=>!t.z&&P.distance(t,enemy)===1&&t.path?.length&&
                t.path.every(cell=>!s.fog||P.explored(s,cell))).sort((a,b)=>a.cost-b.cost)[0]
              if(p)return issue(s,P.v11Orders.move(f,p),'close')
              if(!closing&&f.mp<c.range.get(f).mp&&!fought.has(f.id)){
                const a=supply(f,'elixir')
                if(a){if(a.kind==='use')closing=true;return issue(s,a,'close-refresh')}
              }
            }
          }
        }
        const shot=salvos(P,s,c,enemy,v,{safe:false})
        if(shot){
          const {p,u,attack}=shot,pool=s.commands[0]
          if(p!==u)return issue(s,P.v11Orders.move(u,p),'firing-position')
          if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
            return issue(s,{kind:'order',id:u.id,order:'charge'},'support')
          if(q.invest&&!fought.has(u.id)){
            const a=q.invest==='light'?lesson(s,u,'flurry')||!u.tonic&&supply(u,'hawkbrew'):improve(P,s,{id:u.id},q.invest)
            if(a)return issue(s,a,'strengthen')
          }
          if(P.preview(s,u.id,enemy.id,attack)){
            fought.add(u.id)
            return issue(s,{kind:'attack',id:u.id,target:enemy.id,attack},'fire')
          }
        }
      }
      for(const [index,u] of units.entries()){
        if(!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        const step=approach(P,v,c,u,goal,0,index?-q.skew:q.skew)
        if(step)return issue(s,step,'approach')
      }
      const cap=v.round===setup+1?q.limit:10
      if(refills<cap){
        const need=units.filter(a=>a.mp<c.range.get(a).mp&&P.distance(a,goal)>c.range.get(a).reach)
        if(need.length){
          const a=need.length>=2&&supply(c.chief,'tailwind')||supply(need[0],'elixir')
          if(a){
            if(a.kind==='use'){
              refills++
              if(a.item==='tailwind')moved.clear()
              else moved.delete(a.id)
            }
            return issue(s,a,'sustain')
          }
        }
      }
      if(q.hold){
        const ward=protection(P,v,'ward')
        if(ward)return issue(s,ward,'hold')
        if(c.chief.hp<.6*c.range.get(c.chief).hp){
          const a=supply(c.chief,'potion')
          if(a)return issue(s,a,'recover')
        }
        return issue(s,{kind:'end'},'hold-keep')
      }
    }
    return {next(v=live){
      if(watch){
        const s=P.v4Visible(v)
        if(!s.units.some(t=>t.id===watch.id&&t.hp>0)&&(!s.fog||P.explored(s,watch))){
          retired.add(watch.id)
          if(!setup&&retired.size>=2)setup=v.round
        }
        watch=null
      }
      if(setup&&v.round>setup&&v.round<=setup+4){
        if(!done&&steps++<120){
          const a=act(v)
          if(a)return a
        }
        done??=base(v)
        return done.next(v)
      }
      const a=initial.next(v)
      if(a.kind==='attack')watch=P.v4Visible(v).units.find(t=>t.id===a.target&&t.side&&t.type==='leader')
      return a
    }}
  }
}


import {heading} from './mistvale-evolution-inlet-bridge-haven-policy.mjs'
export function haven(M,ctx,base,create,q){
  const P=masked(visible(M)),d=P.distance,{move,craft,item}=P.v11Orders
  const chase=surge(M,ctx,base,create,{...q,steps:0,guard:[],chase:true})
  const defeats=new Map()
  let watch,cover
  return live=>{
    const turn=chase(live)
    let done=false,moved=false,n=0,used=0
    return {next(v=live){
      const s=P.v4Visible(v)
      if(watch){
        if(!s.units.some(u=>u.id===watch.id&&u.hp>0)&&(!s.fog||P.explored(s,watch))){
          const starts=P.mapOf(s).spawns.filter(t=>t.type==='leader')
          defeats.set(watch.id,starts.find(t=>t.side===watch.side))
          if(!cover&&defeats.size===2){
            const home=starts.find(t=>!t.side),[first,last]=defeats.values()
            const lord=s.units.find(t=>!t.side&&t.type==='leader')
            if(home&&first&&last&&lord)cover={home,first,last,origin:{x:lord.x,y:lord.y,z:0},round:v.round}
          }
        }
        watch=null
      }
      if(cover&&!done&&v.round===cover.round&&n++<48){
        const c=P.v7Context(s),u=c.chief
        if(u&&!u.acted){
          const off=d(u,cover.home)
          const report=(action,why)=>{
            ctx.notify({stage:'haven',round:v.round,action,why,mode:q.name,source:cover,
              used,off,to:action.kind==='move'?d(action,cover.home):off,funds:P.v11Orders.funds(s)})
            return action
          }
          if(off<q.radius){
            if(!moved&&u.mp){
              const p=heading(P,v,s,c,cover,q)
              if(p){moved=true;return report(move(u,p),'divert')}
            }
            if(used<q.refill&&u.mp<c.range.get(u).mp){
              const a=P.usable(s,u,'elixir')?item(u,'elixir'):!s.bag.elixir&&craft(s,'elixir')
              if(a){if(a.kind==='use'){used++;moved=false};return report(a,'replenish')}
            }
          }
          if(q.mist&&!u.tonic){
            const a=P.usable(s,u,'veilmist')?item(u,'veilmist'):!s.bag.veilmist&&craft(s,'veilmist')
            if(a)return report(a,'conceal')
          }
        }
        done=true
      }
      const a=turn.next(v)
      if(!cover&&a.kind==='attack')watch=s.units.find(t=>t.side&&t.id===a.target&&t.type==='leader')
      return a
    }}
  }
}
