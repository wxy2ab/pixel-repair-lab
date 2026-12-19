// Standalone live execution of the two post-kill arms. These are the
// field-only parts of estuary-hard-wings / charge / trail and outrider-wing.
// No archived plan, hidden unit, match ID or attack deadline is supplied.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'

const xy=p=>({x:p.x,y:p.y,z:p.z??0})
const known=(M,s,p)=>!s.fog||M.explored(s,p)
function approach(M,v,c,u,goal,gate,axis){
  const {s,foes,range}=c,d=M.distance,r=range.get(u)
  const before=d(u,goal),aim=Math.max(gate,r.reach)
  if(before<=aim||!u.mp)return
  const route=M.moves(v,u.id,false)
  const choices=[]
  for(const p of route){
    if(p.z||!p.path.length||p.cost>u.mp)continue
    const gap=d(p,goal)
    if(gap>=before||gap<gate)continue
    const seen=known(M,s,p)
    if(seen&&(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)?.failed))continue
    const tile=seen?M.mapOf(s).tiles[p.y][p.x]:null
    const exposed=foes.filter(t=>d(p,t)<=range.get(t).reach).length
    const direction=(goal.x-u.x)*(p.y-u.y)-(goal.y-u.y)*(p.x-u.x)
    const flank=axis*Math.sign(direction)
    const value=-6*Math.abs(gap-aim)-Math.min(4,exposed)*.8+
      1.4*(['h','f','c','k'].includes(tile))+.18*p.cost+flank
    choices.push({p,value})
  }
  const next=choices.sort((a,b)=>b.value-a.value)[0]
  return next&&{kind:'move',id:u.id,...xy(next.p)}
}

// Shoot the current leader if possible. A target designated as a blocker
// has to be visible, close to home or in the approach lane, and in reach.
function edge(map,home,bias){
  const {x,y}=home,w=map.w-1,h=map.h-1
  const x1=x<w/2?0:w,y1=y<h/2?0:h
  const clamp=(n,m)=>Math.min(m,Math.max(0,n))
  const horizontal=Math.abs(y1-y)<=Math.abs(x1-x)+1
  if(Math.abs(x1-x)<=5&&Math.abs(y1-y)<=5)return {x:x1,y:y1,z:0}
  return horizontal?{x:clamp(x+bias,w),y:y1,z:0}:{x:x1,y:clamp(y+bias,h),z:0}
}
function redirect(c,retired,q){
  const ranked=[]
  for(const t of c.ranked){
    if(retired.has(t.side)&&!t.lord)continue
    const home=c.map.spawns.find(u=>u.type==='leader'&&u.side===t.side)
    if(t.lord||!home||t.goal&&q.delay)ranked.push(t)
    else ranked.push({...t,goal:edge(c.map,home,q.bias)})
  }
  return {...c,ranked}
}
function rank(P,c,lock,removed,q){
  const rows=[]
  for(const t of c.ranked){
    if(!t.goal||removed.has(t.side))continue
    const goal=t.lord??t.goal
    const group=c.line.filter(u=>!u.acted&&!u.z&&!u.guard&&!u.transport&&u.hp>0&&u.id!==c.chief.id).map(u=>{
      const r=c.range.get(u),gap=P.distance(goal,u)
      const damage=Math.max(...r.attacks.map(w=>(w.damage+2)*(w.strikes+1)+5*w.reach))
      const value=damage+12*Number(r.reach>1)+3*r.mp-(gap-r.reach)*13/r.mp
      return {u,r,gap,value}
    }).sort((a,b)=>b.value-a.value).slice(0,q.size)
    if(!group.length)continue
    const distance=P.distance(goal,c.chief)
    const risk=t.units.filter(u=>P.distance(u,c.chief)<13).length
    const priority=group[0].value+18*(t.side===lock)+(t.lord?40-t.lord.hp*.42:0)+
      4*risk+(q.far?2.2:-.4)*distance
    rows.push({group,goal,t,priority})
  }
  return rows.sort((a,b)=>b.priority-a.priority)[0]
}
function wings(M,ctx,base,q){
  const P=masked(visible(M)),{craft,item,lesson,build}=P.v11Orders
  const removed=new Set()
  let lock
  return live=>{
    const round=live.round
    if(round<q.start||round>18)return base(live)
    const spent=new Set()
    let driver,watch,n=0,refills=0,horns=0
    function step(v){
      const b=situation(P,v)
      if(!b)return
      const {s,lord}=b,c=P.v7Context(s)
      const buy=(u,k,equip=false,keep=0)=>P.usable(s,u,k)?item(u,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k,keep)
      if(watch){
        if(!s.units.some(u=>u.id===watch.id&&u.hp>0)){removed.add(watch.side);lock=undefined;spent.clear()}
        watch=null
      }
      const plan=rank(P,c,lock,removed,q)
      if(!plan)return
      const {t,group,goal}=plan
      lock=t.side
      if(t.lord){
        const line=c.line.filter(u=>u.id!==lord.id)
        const a=P.v12Orders.volley({...c,line,ranked:[t]},v)
        if(a){
          if(a.kind!=='attack')return a
          const u=line.find(u=>u.id===a.id)
          if(!u||!P.preview(s,u.id,t.lord.id,a.attack))return
          const improve=lesson(s,u,'flurry')||(!u.gear||u.gear==='boots')&&buy(u,'prism',true)||
            lesson(s,u,'temper',12)||!u.tonic&&buy(u,'hawkbrew')||lesson(s,u,'sight',12)
          if(improve)return improve
          watch=t.lord
          return a
        }
        if(horns<3){
          const u=line.find(u=>u.acted&&c.range.get(u).reach>1&&P.inReach(s,u,t.lord,c.range.get(u).reach))
          if(u){
            const a=buy(u,'skyhorn')||build(s,'sanctum',4,1)
            if(a){if(a.kind==='use')horns++;return a}
          }
        }
      }
      const ranged=group.filter(({r,u})=>r.reach>=2)
      if(round<q.fire&&ranged.length){
        const {u}=ranged[0]
        const a=!u.gear&&buy(u,'boots',true,30)||lesson(s,u,'march',24)
        if(a)return a
      }
      for(const {u} of group){
        if(spent.has(u.id))continue
        spent.add(u.id)
        const step=approach(P,v,c,u,goal,round<q.fire?6:0,q.axis)
        if(step)return step
      }
      if(round>=q.fire&&refills<8){
        const need=ranged.filter(({u,gap,r})=>u.mp<r.mp&&gap>r.reach)
        if(!need.length)return
        const wind=need.length>=2&&q.wind
        const a=wind&&(buy(lord,'tailwind')||build(s,'sanctum',3,1,24))||buy(need[0].u,'elixir')
        if(a?.kind==='use'){
          refills++
          if(a.item==='tailwind')spent.clear()
          else spent.delete(a.id)
        }
        return a
      }
    }
    return {next(v=live){
      if(!driver&&n++<96){
        const a=step(v)
        if(a){ctx.notify({stage:'wings',action:a,round,refills,horns});return a}
      }
      const view=v
      driver??=base(view)
      return driver.next(view)
    }}
  }
}
function choose(P,c,q,removed){
  const d=P.distance
  const rows=[]
  for(const t of c.ranked){
    if(!t.goal||removed.has(t.side))continue
    const goal=t.lord??t.goal
    for(const u of c.line){
      if(u.acted||u.guard||u.transport||u.z||u.hp<=0||u.type==='leader')continue
      const r=c.range.get(u)
      const gap=d(u,goal)
      const shots=Math.max(...r.attacks.map(w=>(w.strikes+Number(!u.training?.skill))*(w.damage+(u.gear==='prism'?0:3))))
      const legs=Math.ceil(Math.max(0,gap-u.mp-r.reach)/Math.max(1,r.mp))
      const range=q.kind==='bow'?16*r.reach:q.kind==='rider'||q.kind==='far'?5*r.mp:0
      const power=shots+range-14*legs-.55*gap+4*r.reach+2*r.mp
      const score=power+(t.lord?25-.28*t.lord.hp:0)+(q.kind==='far'?2:-.25)*d(c.chief,goal)
      rows.push({side:t.side,id:u.id,score})
    }
  }
  return rows.sort((a,b)=>b.score-a.score)
}
function rush(M,ctx,base,q){
  const P=masked(visible(M)),{lesson,item,craft,build}=P.v11Orders
  const removed=new Set()
  return live=>{
    const r=live.round
    if(r<q.at-q.save||r>q.at+5)return base(live)
    let controller,n=0,priority,watch,horns=0,doses=0
    const moved=new Set(),finished=new Set()
    const mask=v=>{
      if(r>=q.at||!v.commands?.[0])return v
      const commands=v.commands.slice()
      commands[0]={...commands[0],used:true}
      return {...v,commands}
    }
    function attempt(v){
      const b=situation(P,v)
      if(!b)return
      const {s}=b,c=P.v7Context(s)
      const charge=u=>{
        const pool=s.commands?.[0]
        if(pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
          return {kind:'order',id:u.id,order:'charge'}
      }
      if(q.kind==='charge'){
        if(r!==q.at)return
        const u=c.line.find(t=>!t.acted&&P.stats(t).reach>=2)
        return u&&charge(u)
      }
      if(watch){
        if(!s.units.some(u=>u.id===watch.id&&u.hp>0)){
          removed.add(watch.side);priority=null
        }
        watch=null
      }
      const buy=(u,k,equip=false)=>P.usable(s,u,k)?item(u,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k)
      for(let i=0;i<4;i++){
        priority??=choose(P,c,q,removed).find(t=>!finished.has(t.id))
        if(!priority)return
        const t=c.ranked.find(t=>t.side===priority.side),u=c.line.find(u=>u.id===priority.id)
        if(!u||!t?.goal)return
        const gear=c.range.get(u),goal=t.lord??t.goal
        if(t.lord&&P.inReach(s,u,t.lord,gear.reach)){
          if(u.acted&&horns<3){
            const extra=buy(u,'skyhorn')||build(s,'sanctum',4,1,0)
            if(extra){if(extra.kind==='use')horns++;return extra}
          }
          if(!u.acted){
            const hit=gear.attacks.map((w,j)=>({w,j,view:P.preview(s,u.id,t.lord.id,j)}))
              .filter(t=>t.view).sort((a,b)=>P.expected(b.view.attacker)-P.expected(a.view.attacker))[0]
            if(hit){
              const a=charge(u)||lesson(s,u,'flurry')||(!u.gear||u.gear==='boots')&&buy(u,'prism',true)||
                (u.gear==='prism'&&lesson(s,u,'temper'))||!u.tonic&&buy(u,'hawkbrew')||lesson(s,u,'sight')
              if(a)return a
              watch=t.lord
              return {kind:'attack',id:u.id,target:t.lord.id,attack:hit.j}
            }
          }
        }
        if(!u.acted&&!moved.has(u.id)&&u.mp){
          const a=approach(P,v,c,u,goal,0,0)
          moved.add(u.id)
          if(a)return a
        }
        if(!u.acted&&doses<8&&u.mp<gear.mp&&P.distance(u,goal)>gear.reach){
          const a=buy(u,'elixir')
          if(a){
            if(a.kind==='use'){moved.delete(u.id);doses++}
            return a
          }
        }
        finished.add(u.id);priority=null
      }
    }
    return {next(v=live){
      if(!controller&&r>=q.at&&n++<86){
        const a=attempt(v)
        if(a){ctx.notify({stage:'charge',round:r,action:a,horns,doses});return a}
      }
      const view=mask(v)
      controller??=base(view)
      return controller.next(view)
    }}
  }
}

export function afterKill(M,ctx,base,record,risk,opening,mode){
  if(mode!=='counter'&&mode!=='wings')throw Error('Unknown continuation')
  const retired=new Set()
  let watch,next
  const start=round=>{
    const fast=mode==='counter'
    const q={bias:0,delay:fast}
    const P=Object.create(M,{v7Context:{value:s=>redirect(M.v7Context(s),retired,q)}})
    const turn=fast?rush(P,ctx,base,{at:round,save:0,kind:'rider'}):
      wings(P,ctx,base,{start:round,fire:round,guard:false,axis:0,size:5,wind:true})
    const guard=fast?turn:shelter(M,ctx,turn,risk,responses.brace,record)
    return rebuild(M,ctx,guard,record,{...repairs.split,start:round+(fast?1:2)})
  }
  return live=>{
    let turn
    return {next(v=live){
      if(watch){
        if(!M.v4Visible(v).units.some(u=>u.id===watch.id&&u.hp>0)){
          retired.add(watch.side)
          if(!next){
            next=start(v.round)
            turn=null
          }
        }
        watch=null
      }
      turn??=(next??opening)(v)
      const a=turn.next(v)
      if(a.kind==='attack')watch=M.v4Visible(v).units.find(u=>u.side&&u.type==='leader'&&u.id===a.target)
      return a
    }}
  }
}
