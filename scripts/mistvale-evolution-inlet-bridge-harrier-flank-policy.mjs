// A public continuation after a confirmed observed commander kill.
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
    let done,team,diverted=false,doses=0,steps=0,refills=0,horns=0,focus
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
      // Bank the next attack on the approach turn, while keeping clear
      // of a premature exchange. Follow the new visible goal every turn.
      const staging=v.round===setup+1
      const ready=v.round>=setup+2
      if((ready||staging&&q.prepay)&&!fought.size&&!s.bag.skyhorn&&!horns){
        const a=craft(s,'skyhorn')||build(s,'sanctum',4,1)
        if(a)return issue(s,a,'reserve-repeat')
      }
      if(staging){
        const lord=c.chief
        const home=P.mapOf(s).spawns.find(a=>a.type==='leader'&&!a.side)
        if(lord&&!lord.acted&&home&&P.distance(home,lord)<q.radius){
          if(!diverted&&lord.mp){
            const d=P.distance,origin=d(home,lord)
            const score=p=>d(home,p)*2.2-d(goal,p)*3+.025*P.evasion(s,{...lord,x:p.x,y:p.y})
            const p=P.moves(v,lord.id,true).filter(a=>!a.z&&a.path?.length&&d(home,a)>origin&&d(home,a)<=q.radius&&
              a.path.every(h=>!s.fog||P.explored(s,h))).sort((a,b)=>score(b)-score(a))[0]
            if(p){
              diverted=true
              return issue(s,P.v11Orders.move(lord,p),'divert')
            }
          }
          if(doses<q.flee&&lord.mp<c.range.get(lord).mp){
            const a=supply(lord,'elixir')
            if(a){
              if(a.kind==='use'){doses++;diverted=false}
              return issue(s,a,'retreat')
            }
          }
        }
        const u=units[0]
        if(!u)return issue(s,{kind:'end'},'rest')
        if(u.mp&&!moved.has(u.id)){
          moved.add(u.id)
          const a=approach(P,v,c,u,goal,q.standoff,q.skew)
          if(a)return issue(s,a,'stage')
        }
        if(refills<q.limit&&u.mp<c.range.get(u).mp&&P.distance(u,goal)>q.standoff){
          const a=supply(u,'elixir')
          if(a){
            if(a.kind==='use'){refills++;moved.delete(u.id)}
            return issue(s,a,'stage-refresh')
          }
        }
        if(!s.bag.skyhorn){
          const a=craft(s,'skyhorn')||build(s,'sanctum',4,1)
          if(a)return issue(s,a,'stage-horn')
        }
        if(q.rest&&u.hp<c.range.get(u).hp){
          const a=supply(u,'potion')
          if(a)return issue(s,a,'stage-heal')
        }
        if(q.tonic&&!u.tonic){
          const a=supply(u,q.tonic)
          if(a)return issue(s,a,'stage-tonic')
        }
        return issue(s,{kind:'end'},'rest')
      }
      if(enemy){
        const used=c.line.find(z=>fought.has(z.id)&&z.acted&&P.inReach(s,z,enemy,c.range.get(z).reach))
        if(used&&horns<3){
          const a=supply(used,'skyhorn')
          if(a){if(a.kind==='use')horns++;return issue(s,a,'repeat')}
        }
        const shot=salvos(P,s,c,enemy,v,{safe:!!q.safe})
        if(shot){
          const {p,u,attack}=shot,pool=s.commands[0]
          if(p!==u)return issue(s,P.v11Orders.move(u,p),'firing-position')
          if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
            return issue(s,{kind:'order',id:u.id,order:'charge'},'support')
          if(ready&&q.invest&&!fought.has(u.id)){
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
      if(ready&&q.hold){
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
          if(!setup&&retired.size>=q.after)setup=v.round
        }
        watch=null
      }
      if(setup&&v.round>=setup+(q.immediate?0:1)&&v.round<=setup+5){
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
