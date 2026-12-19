// Distribute one refill across all current lanes. Give the quickest
// volunteers to the farthest objectives first. Neither enemy identities
// nor attack results are stored in the schedule.
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {bind,ready,stay,extend} from './mistvale-evolution-toll-hard-quarry.mjs'
import {publicField,assign,lanes} from './mistvale-evolution-detach-lanes.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {approach,enlist} from './mistvale-evolution-outrider-wing.mjs'
import {schedule,harbor} from './mistvale-evolution-harbor-hard-policy.mjs'

export function deploy(town,players,last,j){
 const duel=players===2,swift=duel&&last<=10
 const opening=swift?Math.min(last,9):duel?(town===1?11:10):Math.min(last-1,town===1?15:11)
 const [delay,start,gap,axis,style,rotate,arm]=[
    [0,2,swift?9:14,-1,'far',1,'joint'],
    [-1,1,swift?7:12,1,'near',-1,'pounce'],
    [1,2,swift?10:17,1,'far',1,'pounce'],
    [-2,1,swift?6:13,-1,'near',1,'pounce'],
    [0,2,swift?8:16,1,'near',-1,'joint']
 ][j-1]
 const launch=Math.max(start+1,Math.min(last,opening+delay)),hold=launch-start
 const q=schedule({town},players,2)
 return {...q,start,launch,hold,span:hold+(players===4?7:4),arm,
   style,flank:axis,axis:rotate,standoff:gap,wall:gap-1,market:j===5&&town>1?2:0,keep:0,
   width:duel?22:players===4?6:8,stage:duel?hold:1,main:duel?24:11,extra:11,
   muster:j===2||j===4,academy:j===4,all:j!==3,force:j!==2,buyMore:j!==3}
}

// Do not plan a purchase that requires two consecutive town slots in
// a one-slot town. Buying the whole shortage can be a separate turn.
export function procurement(M,s,q){
 if(!s.eco||M.townBlocked(s,'actions'))return
 const {build,craft}=M.v11Orders
 const permit=a=>a&&M.economy.quote(s,a)?a:undefined
 const sites=s.eco.sites.filter(t=>t&&!t.side)
 const temple=sites.find(t=>t.type==='sanctum')
 if(temple?.branch===2)return
 const econ=M.ecoStock(s,0)
 if(q.academy&&!sites.some(t=>t.type==='academy')){
   const a=build(s,'academy',1,1,0)
   if(a)return a
 }
 const level=(temple?.level??0)+1
 const cost=level<=3?M.economy.rankOf({type:'sanctum',level,branch:1}).cost:
  M.economy.recipes.tailwind.cost
 if(level<=3){
   const gate=M.buildingGate(s,'sanctum',level)
   if(gate.capital>M.capitalLevel(s,0)){
     const a=build(s,'capital',gate.capital,2,0)
     if(a)return a
   }
 }
 const ordinary=level<=3?build(s,'sanctum',3,1,0):craft(s,'tailwind',0)
 if(ordinary)return ordinary
 if(!q.buyMore||M.townBlocked(s,'trade'))return
 const shortages=['wood','crystal','gem'].filter(t=>(cost[t]??0)>econ[t])
 for(const type of shortages){
   const lack=cost[type]-econ[type]
   for(const amount of [5,3,1]){
     if(amount===5&&lack<=2&&level<=3)continue
     const a=permit({kind:'economy',op:'buy',type,amount})
     if(a)return a
   }
 }
 if(shortages.length)for(const type of ['metal','stone']){
   if(econ[type]<8)continue
   const a=permit({kind:'economy',op:'sell',type,amount:5})
   if(a)return a
 }
}
export function distribute(M,c,q,fixed,used,bank){
 const d=M.distance,home=c.chief
 const goals=c.ranked.filter(t=>t.goal).sort((a,b)=>d(b.goal,home)-d(a.goal,home))
 if(q.style==='near')goals.reverse()
 if(!q.all&&goals.length>2)goals.length=2
 if(!goals.length)return []
 const active=c.line.filter(u=>!u.guard&&!u.transport&&!u.acted&&!u.z&&u.mp>0&&!used.has(u.id))
 const count=goals.map(t=>c.line.filter(u=>fixed.get(u.id)===t.side).length)
 const score=u=>{
   const r=c.range.get(u)
   return r.mp+.8*r.reach+.03*r.hp
 }
 const ranking=active.sort((a,b)=>score(b)-score(a))
 const list=[]
 for(const u of ranking){
   const stats=c.range.get(u)
   const cost=t=>(d(u,t.goal)-stats.reach)/Math.max(1,stats.mp)
   let index=goals.findIndex(t=>fixed.get(u.id)===t.side)
   if(index<0){
     // Charge the already chosen lane for a share of the current force.
     let best=Infinity
     for(const [j,t] of goals.entries()){
       const eta=cost(t),bias=j===0?0:q.style==='near'?.8:1.85
       const value=eta+1.38*count[j]+bias
       if(value<best){best=value;index=j}
     }
     fixed.set(u.id,goals[index].side);count[index]++
   }
   const to=goals[index]
   list.push({u,to,index,eta:cost(to),gate:bank?(index?q.wall:q.standoff):0})
 }
 return list.sort((a,b)=>a.eta-b.eta)
}

export function volley(M,s,c){
 const live=c.foes.filter(t=>t.type==='leader'&&t.hp>0)
 if(!live.some(t=>c.line.some(u=>!u.acted&&M.distance(u,t)<=u.mp+c.range.get(u).reach)))return
 const field=publicField(M,s)
 let best
 for(const lord of live){
   const row=assign(lanes(M,s,lord,field,true)).sort((a,b)=>b.value-a.value)
   if(!row.length)continue
   const damage=row.reduce((sum,r)=>sum+r.dealt,0)
   const t=row[0],value=t.value+35*Math.min(1,damage/lord.hp)+25*t.kill
   if(!best||best.value<value)best={lord,t,value,count:row.length,damage}
 }
 return best
}

export function rush(engine,ctx,intent,q,record){
 if(q.arm==='joint')return harbor(engine,ctx,intent,q,record)
 const P=masked(engine),prior=truce(engine,ctx,intent,()=>'base'),fixed=new Map()
 return live=>{
   const round=live.round,dt=round-q.start
   if(dt<0||dt>=q.span)return prior(live)
   const bank=dt<q.hold
   const moved=new Set(),wait=new Set()
   let driver,n=0,trades=0,pending,paid=0,recruits=0
   const send=(action,reason,details={})=>{
     const e={stage:'harbor-hard',round,action,reason,...details}
     record(e);ctx.notify(e);return action
   }
   return {next(v=live){
     if(!driver&&n++<170){
       const s=P.v4Visible(v)
       if(pending){
         const a=pending;pending=null
         if(P.preview(s,a.id,a.target,a.attack))return send(a,'confirm')
       }
       if(s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
         const c=front(P,s)
         if(!paid&&trades++<7){
           const a=procurement(P,s,q)
           if(a)return send(a,'supply')
         }
         const bond=bind(P,s,c)
         if(bond)return send(bond,'link')
         const goals=c.ranked.filter(t=>t.goal)
         if(q.muster&&bank&&goals.length&&recruits++<3){
           const a=enlist(P,v,c,goals[0].goal,{bows:q.width+4,keep:0})
           if(a)return send(a,'hire')
         }
         if(!bank){
           const hit=volley(P,s,c)
           if(hit){
             const {lord,t,count,damage}=hit
             const pool=s.commands?.[0]
             if(pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,t.id,'charge').length)
               return send({kind:'order',order:'charge',id:t.id},'surge')
             if(q.force&&damage<lord.hp*1.2&&n<60){
               const u=c.line.find(u=>u.id===t.id),a=u&&ready(P,s,u,true)
               if(a)return send(a,'amplify')
             }
             const attack={kind:'attack',id:t.id,target:lord.id,attack:t.attack}
             const info={hp:lord.hp,count,side:lord.side,target:lord.id}
             if(t.p.hold){
               if(P.preview(s,t.id,lord.id,t.attack))return send(attack,'opening',info)
             }else{
               pending=attack
               return send({kind:'move',id:t.id,x:t.p.x,y:t.p.y,z:0},'opening',info)
             }
           }
         }
         for(const {u,to,index,gate}of distribute(P,c,q,fixed,moved,bank)){
           const side=to.side,goal=to.goal
           if(wait.has(u.id))continue
           if(bank&&P.distance(u,goal)<=gate){wait.add(u.id);continue}
           const a=approach(P,v,c,u,goal,gate,(index?q.axis:q.flank)*1.7)
           if(!a)continue
           moved.add(u.id)
           return send(a,index?'wing':'ride',{side,before:P.distance(u,goal),after:P.distance(a,goal)})
         }
         if(!bank&&moved.size&&goals.length){
           if(paid<q.wind&&P.usable(s,c.chief,'tailwind')){
             paid++;moved.clear()
             return send(P.v11Orders.item(c.chief,'tailwind'),'wind')
           }
           const a=extend(P,s,c,goals[0].goal,moved)
           if(a){moved.clear();return send(a,'march')}
         }
       }
     }
     if(bank){
       driver??=ctx.fallback(stay(v,wait))
       return driver.next(stay(v,wait))
     }
     driver??=prior(v)
     return driver.next(v)
   }}
 }
}
