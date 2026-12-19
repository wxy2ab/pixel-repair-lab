// Generic public-state solver. Recompute paths after moving a candidate
// shooter. A maximum bipartite matching on the residual graph counts
// distinct firing positions without double counting shared destinations.
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
import {place} from './mistvale-evolution-contact-field.mjs'

const xy=p=>[p.x,p.y,p.z??0].join('/')
export function capacity(rows){
  const choices=new Map()
  for(const {u,from} of rows){
    if(!choices.has(u.id))choices.set(u.id,new Set())
    choices.get(u.id).add(xy(from))
  }
  const owner=new Map()
  function path(id,seen){
    for(const slot of choices.get(id)){
      if(seen.has(slot))continue
      seen.add(slot)
      if(!owner.has(slot)||path(owner.get(slot),seen)){
        owner.set(slot,id)
        return true
      }
    }
    return false
  }
  for(const id of choices.keys())path(id,new Set())
  return owner.size
}
export function graph(M,v,s,lord){
  const line=s.units.filter(u=>!u.side&&u.hp>0&&!u.guard&&!u.acted&&!u.z&&!u.transport)
  const range=new Map(line.map(u=>[u,M.stats(u)]))
  // Keep the most productive attack per unit-destination pair. A second
  // weapon does not create a second place to stand.
  const found=new Map()
  for(const row of options(M,v,{s,line,range},lord,{position:0,risk:0})){
    if(!row.here&&M.wildAt?.(s,row.from))continue
    const key=[row.u.id,xy(row.from)].join('|')
    if(!found.has(key)||found.get(key).out<row.out)found.set(key,row)
  }
  return [...found.values()]
}
function project(M,v,s,t){
  const u=t.u
  const p=t.here?{hold:true,cost:0}:M.moves(v,u.id,true).find(q=>xy(q)===xy(t.from))
  if(!p||p.cost>u.mp)return
  const next=place(s,u.id,p)
  const i=next.units.findIndex(a=>a.id===u.id)
  next.units[i]={...next.units[i],acted:true,mp:0}
  return next
}
export function plan(M,v,s,lord,depth=2,cap=60,shortFirst=false){
  let expanded=0
  function walk(board,view,steps){
    const rows=graph(M,view,board,lord)
    const slots=capacity(rows)
    if(!steps||!rows.length)return {total:slots,slots}
    const ranked=[]
    // If the branch budget is exhausted the remaining turns get just
    // the matching lower horizon. This is no guarantee of an actual hit.
    for(const row of rows){
      let total
      if(expanded<cap){
        const moved=project(M,view,board,row)
        if(!moved)continue
        expanded++
        total=1+walk(moved,moved,steps-1).total
      }else total=1+capacity(rows.filter(t=>t.u!==row.u&&xy(t.from)!==xy(row.from)))
      ranked.push({row,total})
    }
    // Shorter weapons have fewer alternative rows if another shot removes
    // a path. This secondary priority is compared with pure expected damage.
    const priority=t=>shortFirst?t.out/Math.max(1,M.stats(t.u).attacks[t.attack].reach):t.out
    ranked.sort((a,b)=>b.total-a.total||priority(b.row)-priority(a.row)||a.row.counter-b.row.counter)
    return {slots,total:ranked[0]?.total??0,choice:ranked[0]?.row,
      scores:ranked.map(({row:t,total})=>({id:t.u.id,cell:xy(t.from),out:t.out,attack:t.attack,total}))}
  }
  const best=walk(s,v,depth)
  return {...best,expanded}
}

// The previous controller can be any driver. Arm the next refill after a
// visible commander's removal, and recompute the graph after each real hit.
export function coordinate(M,prior,record,shortFirst=false){
  let engaged=false,lastTarget
  return v=>{
    const base=prior(v)
    let volley=false,pending
    return {next(live=v){
      let s
      if(lastTarget!==undefined){
        s=M.v4Visible(live)
        if(!s.units.some(u=>u.id===lastTarget&&u.hp>0))engaged=true
        lastTarget=undefined
      }
      if(volley){
        s??=M.v4Visible(live)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return record(a,'volley',live)
        }
        const goals=s.units.filter(u=>u.side>0&&u.type==='leader'&&u.hp>0&&(!s.fog||M.explored(s,u)))
        if(goals.length===1){
          const lord=goals[0],{choice:t,...audit}=plan(M,live,s,lord,2,60,shortFirst)
          if(t){
            const a={kind:'attack',id:t.u.id,target:lord.id,attack:t.attack}
            const info={...audit,hp:lord.hp,goal:lord.id}
            if(t.here)return record(a,'volley',live,info)
            pending=a
            return record({kind:'move',id:t.u.id,x:t.from.x,y:t.from.y,z:t.from.z??0},'reserve-slot',live,info)
          }
        }
        volley=false
      }
      const a=base.next(live)
      if(a.kind==='attack'&&(s??M.v4Visible(live)).units.some(t=>t.type==='leader'&&t.id===a.target))lastTarget=a.target
      if(engaged&&a.kind==='use'&&a.item==='tailwind'){
        volley=true
        engaged=false
      }
      return a
    }}
  }
}
