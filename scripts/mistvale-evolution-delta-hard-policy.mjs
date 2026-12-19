// The opponent and all fallback turns are the frozen masked truce policy.
// Losses are differences between public observations of the same actor.
import {truce} from './mistvale-evolution-truce-play.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {publicField,lanes} from './mistvale-evolution-detach-lanes.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {escort,nest,sector} from './mistvale-evolution-harbor-shield.mjs'
import {duty,restrict} from './mistvale-evolution-harbor-retain.mjs'
import {convoy} from './mistvale-evolution-harbor-front.mjs'
import {escape} from './mistvale-evolution-bay-timing-refuge.mjs'

export const plans={
  citadel:{start:2,post:4,earliest:5,latest:8,size:4,keep:2,cloak:true,grove:false,bait:false,intercept:true},
  decoy:{start:2,post:3,earliest:4,latest:7,size:3,keep:1,cloak:false,grove:true,bait:true,intercept:false},
  sweep:{start:1,post:3,earliest:3,latest:5,size:6,keep:1,cloak:true,grove:true,bait:false,intercept:true}
}
export const ledger=b=>new Map(b.foes.map(({u})=>[u.id,{hp:u.hp,side:u.side}]))
export function loss(prior,u){
  const old=prior.get(u.id)
  return old?.side===u.side?Math.max(0,old.hp-u.hp):0
}
export function rank(P,b,prior){
  const {s,lord,friends,foes}=b,d=P.distance
  const rows=[]
  for(const t of P.v7Context(s).ranked){
    // Public fort headings are only a fallback. No shot is aimed there.
    if(!t.goal)continue
    const side=t.side,group=foes.filter(e=>e.u.side===side)
    const enemy=group.find(e=>e.u.type==='leader')?.u
    if(t.lord&&!enemy)continue
    const goal=enemy??t.goal
    const suffered=group.reduce((n,e)=>n+loss(prior,e.u),0)
    const injured=enemy?Math.max(0,P.stats(enemy).hp-enemy.hp):0
    const pressure=group.filter(({u,r})=>d(lord,u)<=2*r.mp+r.reach).length
    const intruders=group.filter(({u,r})=>d(lord,u)<=r.mp+r.reach).length
    const ready=friends.filter(u=>!u.acted&&d(u,goal)<=u.mp+P.stats(u).reach+2).length
    const wall=group.filter(e=>d(e.u,goal)<=3).length
    const cross=foes.filter(({u,r})=>u.side!==side&&d(u,goal)<=r.mp+r.reach).length
    const score=(enemy?18-.17*enemy.hp:0)+4*ready+2*pressure+3*intruders+Math.min(18,suffered*.6)+
      .35*injured-1.6*wall-2.4*cross-.4*d(lord,goal)
    rows.push({side,score,suffered,injured,pressure,intruders,ready,wall,cross,seen:!!enemy})
  }
  return rows.sort((a,b)=>b.score-a.score)
}
export function gate(p,round,top,flanks){
  if(!top)return 'no-contact'
  if(round<p.earliest)return 'prepare'
  if(top.seen&&top.ready>=2&&(top.suffered||top.injured>=10))return 'wounded'
  if(flanks>=2&&round<p.latest)return 'block'
  if(top.seen&&top.ready>=3&&top.cross<2)return 'window'
  if(round>=p.latest)return 'deadline'
  return 'prepare'
}
function scout(P,b){
  const {s,lord,friends,foes}=b,d=P.distance
  const field=publicField(P,s)
  let best
  for(const u of friends.filter(u=>!u.acted&&u.mp>=4&&!P.stats(u).heal&&!u.hero)
    .sort((a,b)=>b.mp-a.mp).slice(0,3)){
    for(const p of landings(P,s,u.id,{root:true})){
      if(p.hold||p.z||p.special||!field.safe(p)||d(p,lord)<5||d(p,lord)>12)continue
      const here=foes.filter(({u,r})=>d(p,u)<=r.mp+r.reach)
      if(here.length>1)continue
      const sides=new Set(foes.filter(({u,r})=>d(p,u)<=r.mp*2+r.reach).map(t=>t.u.side))
      const value=sides.size*4+2*here.length+.3*P.evasion(s,{...u,x:p.x,y:p.y})-Math.abs(d(p,lord)-8)
      if(value>(best?.value??1))best={value,action:P.v11Orders.move(u,p)}
    }
  }
  return best?.action
}
function counter(P,b,field){
  const d=P.distance
  let best
  for(const {u,r} of b.foes.filter(({u,r})=>d(u,b.lord)<=r.mp+r.reach+1)
    .sort((a,h)=>d(a.u,b.lord)-d(h.u,b.lord)).slice(0,2)){
    for(const e of lanes(P,b.s,u,field,true)){
      if(e.loss>.18||d(e.p,b.lord)>6)continue
      const value=e.value+20*e.kill-12*e.loss+2*r.reach
      if(value>(best?.value??4))best={e,value,target:u.id}
    }
  }
  if(!best)return
  const {e,target}=best,a={kind:'attack',id:e.id,target,attack:e.attack}
  return e.p.hold?[a]:[{kind:'move',id:e.id,x:e.p.x,y:e.p.y,z:0},a]
}
export function execute(name){
  const p=plans[name]
  if(!p)throw Error('Unknown posture')
  return (M,ctx,{intent},record)=>{
    const P=masked(visible(M)),base=truce(M,ctx,intent,()=>'base')
    let prior=new Map(),retired
    return live=>{
      const round=live.round,b=situation(P,live)
      if(!b)return base(live)
      const ranked=rank(P,b,prior).filter(t=>t.side!==retired)
      const top=ranked[0],flanks=new Set(b.foes.filter(({u,r})=>P.distance(u,b.lord)<=2*r.mp+r.reach).map(t=>t.u.side)).size
      const why=gate(p,round,top,flanks)
      const go=['wounded','window','deadline'].includes(why)
      record({stage:'decision',round,ranked,flanks,why,go})
      const api=Object.create(P,{v7Context:{value:s=>{
        const c=P.v7Context(s),focused=c.ranked.filter(t=>t.side===top?.side&&t.goal)
        return {...c,ranked:focused.length?focused:c.ranked.filter(t=>t.side!==retired)}
      }}})
      const q={start:round,fire:round,span:0,axis:0,size:p.size}
      const push=convoy(api,ctx,intent,q,record)
      const held=new Set(),stage=round>=p.start
      let driver,n=0,moved=false,bait=false,reply=false,posted=false,pending,watch
      const send=(action,reason)=>{
        const e={round,action,stage:'delta',reason}
        record(e);ctx.notify(e)
        return action
      }
      function choose(v){
        const h=situation(P,v)
        if(!h)return
        const {lord,s,direct}=h,{lesson,craft,item}=P.v11Orders
        if(pending){
          const a=pending;pending=null
          if(P.preview(s,a.id,a.target,a.attack))return send(a,'follow')
        }
        if(p.cloak&&round<=p.post+1){
          const gear=!lord.gear&&(P.usable(s,lord,'cloak')?item(lord,'cloak','equip'):craft(s,'cloak'))
          const buy=gear||lesson(s,lord,'vigor')||(lord.gear==='cloak'&&lesson(s,lord,'temper'))
          if(buy)return send(buy,'outfit')
        }
        if(!bait&&p.bait&&round>=p.start&&round<=5){
          bait=true
          const a=scout(P,h)
          if(a){held.add(a.id);return send(a,'decoy')}
        }
        if(round<p.post)return
        const scene=sector(P,h)
        if(!reply&&p.intercept&&direct&&why!=='wounded'){
          reply=true
          const line=counter(P,h,scene.field)
          if(line){pending=line[1];return send(line[0],'counter')}
        }
        if(!moved&&(direct||flanks>=2)){
          moved=true
          const a=escape(P,h,scene.field)
          if(a)return send(a,'withdraw')
        }
        if(!posted){
          posted=true
          const a=nest(P,h,scene,p.grove)
          if(a)return send(a,'haven')
        }
        if(!go||direct||flanks>=2||name==='citadel'){
          for(const id of duty(P,h,true))held.add(id)
          const near=h.friends.filter(t=>P.distance(lord,t)===1)
          const shields=near.filter(u=>['armor','line'].includes(P.formation(u)))
          for(const t of shields.slice(0,p.keep))held.add(t.id)
          if(shields.length<p.keep||!near.some(t=>P.stats(t).heal>0)){
            const a=escort(P,h,scene,held)
            if(a){held.add(a.id);return send(a,'guard')}
          }
          const pool=s.commands?.[0]
          if((direct||flanks||round>=5)&&pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&
            P.recipients(s,lord.id,'ward').some(t=>t.id===lord.id))
            return send({kind:'order',id:lord.id,order:'ward'},'ward')
        }
      }
      return {next(v=live){
        if(watch){
          if(!P.v4Visible(v).units.some(t=>t.id===watch.id&&t.hp>0))retired=watch.side
          watch=null
        }
        let a=stage&&!driver&&n++<16?choose(v):null
        if(!a){
          const view=restrict(v,[...held])
          driver??=(stage&&go?push:base)(view)
          a=driver.next(view)
        }
        if(a.kind==='attack')watch=P.v4Visible(v).units.find(t=>t.id===a.target&&t.side&&t.type==='leader')
        if(a.kind==='end'){
          const state=situation(P,v)
          prior=state?ledger(state):new Map()
        }
        return a
      }}
    }
  }
}
