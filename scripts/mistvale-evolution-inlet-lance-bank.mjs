// Set aside mass movement only when a majority of the column can benefit.
// When a visible commander can be defeated, match units to firing hexes
// before issuing a single order, then erase the quote and re-evaluate.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {force,target} from './mistvale-evolution-inlet-lance-policy.mjs'
import {windowOf,ready} from './mistvale-evolution-inlet-lance-contact.mjs'
export const plans={
  bank:{stock:3,launch:6,last:14,margin:1.08,limit:14,screen:1,side:0},
  volley:{stock:0,launch:0,last:45,margin:1.12,limit:0,screen:0,side:0}
}
export function supply(P,s,count){
  const O=P.v11Orders,E=P.economy
  if(!count||P.townBlocked(s,'actions')||(s.bag.tailwind??0)>=count)return
  if(!E.has(s,0,'sanctum',1,3)){
    return O.build(s,'sanctum',3,1)||P.capitalLevel(s,0)<2&&
      (O.build(s,'capital',2,1)||O.build(s,'academy',1)||O.build(s,'market',1))
  }
  const a=O.craft(s,'tailwind')
  if(a)return a
  if(P.townBlocked(s,'trade'))return
  // When a single order is available, a purchase can provision next turn,
  // even though a same-turn purchase followed by crafting is illegal.
  const stock=P.ecoStock(s,0),flow=E.production(s,0)
  for(const [type,qty] of Object.entries(E.recipes.tailwind.cost)){
    if(type==='gold'||stock[type]+(flow[type]??0)>=qty)continue
    for(const amount of [3,1]){
      const trade=O.act('buy',type,{amount})
      if(E.quote(s,trade)&&s.gold[0]-amount*E.prices(s,type).buy>=8)return trade
    }
  }
}
export function waves(P,c,g,count){
  return c.line.filter(u=>{
    if(u.acted||u.guard||u.transport||u.z||u.hp<=0||u.type==='leader')return false
    const r=c.range.get(u)
    return P.distance(u,g)<=u.mp+count*r.mp+r.reach
  }).length
}
export function surge(build,q){
  if(!q)throw Error('Unknown strike plan')
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),O=P.v11Orders,normal=build(M,ctx,base,record),gone=new Set()
    let focus=0,active=false,spentAt=0
    return initial=>{
      const round=initial.round
      if(round===1||!initial.config.townLimits?.actions||round>q.last)return normal(initial)
      let fallback,steps=0,issued=0,crew,last,committed=0,refresh=0,pending=null
      const moved=new Set()
      function step(v){
        const s=P.v4Visible(v)
        if(!s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return
        const c=P.v7Context(s)
        if(!c.chief)return
        if(last&&!s.units.some(u=>u.id===last.id)&&(!s.fog||P.explored(s,last))){
          gone.add(last.side);focus=0;committed=0;crew=null
        }
        last=null
        const t=target(P,c,focus,gone,q)
        if(!t)return
        const goal=t.lord??t.goal
        if(focus!==t.side){focus=t.side;crew=null;committed=0}
        const send=(action,why,plan)=>{
          const quote=plan?{hp:plan.hp,strikes:plan.hits.length,dealt:plan.dealt,taken:plan.taken,risk:plan.risk}:null
          ctx.notify({stage:'lance',round,why,focus,action,quote,stock:s.bag.tailwind??0,
            funds:O.funds(s),actions:P.townCounts(s).actions})
          return action
        }
        if(!spentAt&&issued<4&&round<=9){
          const a=supply(P,s,q.stock)
          if(a){issued++;return send(a,'supply')}
        }
        const bank=s.bag.tailwind??0
        if(!active&&q.stock&&round>=q.launch){
          const k=waves(P,c,goal,bank)
          active=bank>=2&&k>=5||round>=8&&k>=4||round>=9
        }
        const lord=t.lord
        if(lord){
          const plan=windowOf(P,v,c,lord)
          if(plan.head&&(committed===lord.id||ready(plan,q.margin))){
            const {u,p,attack}=plan.head
            if(u!==p){
              if(pending===u.id)return
              pending=u.id
              return send(O.move(u,p),'aim',plan)
            }
            const pool=s.commands[0]
            if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
              return send({kind:'order',id:u.id,order:'charge'},'charge',plan)
            if(P.preview(s,u.id,lord.id,attack)){
              last={side:lord.side,id:lord.id,x:lord.x,y:lord.y,z:0}
              committed=lord.id;pending=null
              return send({kind:'attack',id:u.id,target:lord.id,attack},'fire',plan)
            }
          }
        }
        if(!active||spentAt&&round>spentAt+2)return
        crew??=force(P,c,goal,q)
        for(const [i,t] of crew.entries()){
          const u=c.line.find(u=>u.id===t.id)
          if(!u||!u.mp||u.acted||moved.has(u.id))continue
          moved.add(u.id)
          const a=approach(P,v,c,u,goal,0,[0,1.2,-1.2][i%3])
          if(a)return send(a,'march')
        }
        const advance=crew.filter(t=>{
          const u=c.line.find(u=>u.id===t.id)
          return u&&!u.acted&&u.mp<c.range.get(u).mp&&P.distance(u,goal)>c.range.get(u).reach
        })
        if(bank&&refresh<5&&advance.length>=2&&P.usable(s,c.chief,'tailwind')){
          moved.clear();spentAt||=round;refresh++
          return send(O.item(c.chief,'tailwind'),'wind')
        }
      }
      return {next(v=initial){
        if(!fallback&&steps++<100){
          const a=step(v)
          if(a)return a
        }
        fallback??=normal(v)
        return fallback.next(v)
      }}
    }
  }
}
