// Economy, assembly and localized support. All costs are quotes on the
// current view. No budget or ability from another branch is assumed.
import {intervention,supply} from './mistvale-evolution-beacon-hard-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
export function sell(M,s){
  if(!s.eco||M.townBlocked(s,'trade'))return
  const stock=M.ecoStock(s,0)
  const candidates=[]
  for(const type of ['metal','stone','wood','gem','crystal']){
    if(stock[type]<(type==='gem'||type==='crystal'?18:26))continue
    const a={kind:'economy',op:'sell',type,amount:5}
    const price=M.economy.quote(s,a)
    if(price?.gold>0)candidates.push({action:a,price:price.gold})
  }
  return candidates.sort((a,b)=>b.price-a.price)[0]
}
export function arm(M,v,s,style){
  if(!style)return
  const cells=M.recruitCells(v).filter(p=>!p.z&&(!s.fog||M.explored(s,p)))
  if(!cells.length)return
  const options=[]
  for(const type of M.recruitTypes(s)){
    const u=M.twilightUnit(s,{type,side:0,branch:0}),r=M.stats(u)
    if(r.cost>s.gold[0])continue
    const power=Math.max(0,...r.attacks.map(a=>a.strikes*a.damage))
    const value=(power+r.hp*.38+r.reach*10+r.mp*(style==='fast'?4:.8)+
      (M.formation(u)==='armor'?5:0))/(r.cost+(style==='fast'?0:12))
    options.push({value,type})
  }
  const t=options.sort((a,b)=>b.value-a.value)[0]
  if(t)return {kind:'recruit',type:t.type,x:cells[0].x,y:cells[0].y,z:0}
}
function campaign(M,ctx,v,spec,log,prior){
  let driver,spent=false,store=0,called=0,early=false,wind=0,shot=0,finished
  const stamp=(action,reason)=>{
    const e={round:v.round,stage:'beacon',action,reason}
    log.push(e);ctx.notify(e)
    return action
  }
  const moved=new Set()
  return {next(live=v){
    if(!driver){
      const s=M.v4Visible(live),c=front(M,s)
      if(!spent){
        spent=true
        const offer=spec.trade&&sell(M,s)
        if(offer)return stamp(offer.action,'finance')
      }
      if(store<5){
        let a
        if(spec.path){
          const e=s.eco?.sites.find(t=>t&&!t.side&&t.type==='sanctum')
          if(e&&!e.branch)a=M.v11Orders.build(s,'sanctum',2,1)
          else if(e?.branch===1&&e.level<3)a=M.v11Orders.build(s,'sanctum',3,1,7)
          else if(e?.branch===1&&(s.bag.tailwind??0)<spec.path)
            a=M.v11Orders.craft(s,'tailwind',7)
        }else if(spec.heal)a=supply(M,s,c,spec.heal)
        if(a){
          store++
          return stamp(a,'restore')
        }
      }
      if(!early&&spec.recruits){
        const a=arm(M,live,s,spec.recruits)
        if(a&&called<2){called++;return stamp(a,'support')}
        early=true
      }
      const goal=c.foes.filter(t=>t.type==='leader').sort((a,b)=>{
        const gap=x=>Math.min(100,...c.line.filter(t=>!t.acted).map(t=>M.distance(t,x)))
        return gap(a)-gap(b)
      })[0]
      if(goal&&spec.force&&shot<40){
        const hit=options(M,live,c,goal,{risk:.1,position:.5})[0]
        if(hit){
          shot++
          if(hit.here)return stamp({kind:'attack',id:hit.u.id,target:goal.id,attack:hit.attack},'strike')
          return stamp({kind:'move',id:hit.u.id,x:hit.from.x,y:hit.from.y,z:0},'position')
        }
        const group=c.line.filter(u=>!u.guard&&!u.transport&&!u.z&&u.hp>0&&!u.acted&&
          M.distance(u,c.chief)>7)
          .sort((a,b)=>M.distance(a,goal)-M.distance(b,goal)).slice(0,spec.force)
        for(const u of group){
          if(moved.has(u.id)||!u.mp)continue
          moved.add(u.id)
          const a=approach(M,live,c,u,goal,0,1)
          if(a){shot++;return stamp(a,'advance')}
        }
        const useful=group.filter(t=>t.mp<c.range.get(t).mp&&moved.has(t.id))
        if(useful.length>=3&&wind<3&&M.usable(s,c.chief,'tailwind')){
          wind++
          moved.clear()
          return stamp(M.v11Orders.item(c.chief,'tailwind'),'wind')
        }
      }
      if(!goal&&spec.sweep)
        driver=pursue(M,ctx,ctx.fallback,{from:v.round,spread:true,attack:false,cap:10},[])(live)
      else if(spec.n)driver=intervention(M,ctx,live,{...spec,heal:0},log)
      else driver=spec.carry?prior(live):ctx.fallback(live)
    }
    const a=finished??driver.next(live)
    if(a.kind==='end'&&spec.fill&&called<6){
      finished=a
      const b=arm(M,live,M.v4Visible(live),spec.fill)
      if(b){called++;return stamp(b,'reinforce')}
    }
    return a
  }}
}
export function schedule(M,ctx,prior,blocks,log){
  return v=>{
    const q=blocks.findLast(b=>v.round>=b.start)
    if(!q)return prior(v)
    if(v.round>=q.start+q.span)return q.carry?prior(v):ctx.fallback(v)
    if(q.contact)return intervention(M,ctx,v,q,log)
    return campaign(M,ctx,v,q,log,prior)
  }
}
