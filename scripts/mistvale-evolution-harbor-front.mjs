// Move an assault group on its normal movement budget. Reprice the
// remaining crossing and the kill after each observation. A starting
// keep supplies a heading, never a hidden target for a shot or a horn.
import {approach,shot} from './mistvale-evolution-outrider-wing.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'

export function supply(P,s,key,count=1){
  const {recipes,prices}=P.economy
  const n=Math.max(0,count-(s.bag[key]??0))
  let value=0
  for(const [k,v] of Object.entries(recipes[key].cost)){
    if(k==='gold'){value+=n*v;continue}
    const {buy,sell}=prices(s,k),stock=P.ecoStock(s,0)[k]
    value+=Math.min(stock,n*v)*sell+Math.max(0,n*v-stock)*buy
  }
  return value
}
const active=u=>!u.acted&&!u.guard&&!u.z&&!u.transport&&u.hp>0
export function front(P,c,focus,q){
  const {s,chief,line,range,ranked}=c,d=P.distance
  const rated=[]
  for(const t of ranked){
    if(!t.goal)continue
    const goal=t.lord??t.goal
    const force=line.filter(active).map(u=>{
      const r=range.get(u),gap=d(u,goal)
      const power=Math.max(...r.attacks.map((w,i)=>(w.damage+3)*(w.strikes+Number(!i))+.8*w.reach))
      const turns=Math.max(0,(gap-r.reach)/Math.max(1,r.mp))
      const value=power+5*r.reach+1.7*r.mp-10*turns+u.hp*.1
      return {u,gap,value,turns}
    }).sort((a,b)=>b.value-a.value)
    const doors=t.units.filter(u=>d(u,chief)<=range.get(u).mp*2+range.get(u).reach)
    const contact=force.filter(f=>f.turns<=1.3).length
    const value=10*(focus===t.side)+6*contact+8*doors.length+(t.lord?20-.25*t.lord.hp:0)
      -(q.far?-1:1)*d(chief,goal)
    rated.push({t,goal,force:force.slice(0,q.size),value})
  }
  return rated.sort((a,b)=>b.value-a.value)[0]
}

export function convoy(M,ctx,intent,q,record=()=>{}){
  const P=masked(M),base=truce(M,ctx,intent,()=>'base')
  const {item,craft,build,lesson,funds}=P.v11Orders
  let focus
  return live=>{
    const round=live.round
    if(round<q.start||round>q.fire+q.span||P.townLimits(live).actions)return base(live)
    const staged=new Set(),fired=new Set()
    let driver,n=0,refills=0,horns=0
    function choose(v){
      const s=P.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return
      const c=P.v7Context(s),plan=front(P,c,focus,q)
      if(!plan)return
      const {t,goal,force}=plan,{range,line}=c,d=P.distance
      focus=t.side
      const offer=(action,reason)=>action&&{action,reason,round,stage:'harbor',focus,
        goal:[goal.x,goal.y],sighted:!!t.lord,funds:funds(s)}
      const buy=(u,k,keep=0,equip=false)=>P.usable(s,u,k)?item(u,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k,keep)
      if(round>=q.fire&&t.lord){
        const volley=shot(P,v,c,t,false)
        if(volley){
          const {act}=volley
          if(act.kind==='attack'){
            const u=line.find(u=>u.id===act.id)
            const a=lesson(s,u,'flurry')||((!u.gear||u.gear==='boots')&&buy(u,'prism',0,true))||
              (u.gear==='prism'&&lesson(s,u,'temper'))||(!u.tonic&&buy(u,'hawkbrew'))
            if(a)return offer(a,'power')
            fired.add(u.id)
          }
          return offer(act,'volley')
        }
        if(horns<3){
          const possible=line.filter(u=>fired.has(u.id)&&u.acted&&
            P.inReach(s,u,t.lord,range.get(u).reach)).sort((a,b)=>strength(b)-strength(a))
          function strength(u){return Math.max(...range.get(u).attacks.map(w=>w.damage*w.strikes))}
          if(possible.length){
            const a=buy(possible[0],'skyhorn')||build(s,'sanctum',4,1)
            if(a){
              if(a.kind==='use')horns++
              return offer(a,'repeat')
            }
          }
        }
      }
      const go=round>=q.fire
      const gate=go?0:q.gate
      for(const {u,gap} of force){
        if(staged.has(u.id)||gap<=gate)continue
        staged.add(u.id)
        const a=approach(P,v,c,u,goal,gate,q.axis)
        if(a)return offer(a,go?'close':'stage')
      }
      if(go&&refills<6){
        for(const {u,gap} of force){
          const r=range.get(u)
          if(u.mp>=r.mp||gap<=r.reach||r.reach<2||!staged.has(u.id))continue
          const left=Math.ceil((gap-r.reach)/r.mp)
          if(left>4||funds(s)<supply(P,s,'elixir',left)+10)continue
          const a=buy(u,'elixir')
          if(a){
            if(a.kind==='use'){refills++;staged.delete(u.id)}
            return offer(a,'refill')
          }
        }
      }
    }
    return {next(v=live){
      if(!driver&&n++<88){
        const e=choose(v)
        if(e){record(e);ctx.notify(e);return e.action}
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
