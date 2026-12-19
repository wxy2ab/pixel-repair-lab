// One turn, one public objective. The caller creates a fresh ordinary
// driver when this one yields. Keep the whole function portable offline.
export function tempo(M,live,style='early'){
  if(!['early','rush'].includes(style))throw Error('Unknown tempo style')
  if(!M.v7Supported(live)||M.mapOf(live).rules.victory!=='leaders')return null
  const rush=style==='rush',d=M.distance,E=M.economy
  const {craft,lesson,item,build,funds}=M.v11Orders
  const {round,chapter,seat}=live
  function view(v){
    const s=M.v4Visible(v)
    if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return
    return M.v7Context(s)
  }
  const start=view(live)
  if(!start||start.threats.length)return null
  const {s,chief,range}=start
  if(chief.hp<range.get(chief).hp*(rush ? .5 : .7))return null
  const ready=u=>u.hp>0&&!u.guard&&!u.acted
  const ranged=start.line.filter(u=>ready(u)&&u.mp&&range.get(u).reach>=2)
  if(!ranged.length)return null
  const caps=M.townLimits(s),open=!caps.actions&&!caps.trade&&!caps.craft
  const makeWind={kind:'economy',op:'craft',type:'tailwind'}
  const wind=s.bag.tailwind??0
  const make=!open&&wind>=2&&!!E.quote(s,makeWind)
  const doses=wind+Number(make)
  const air=doses>=(rush?3:4)
  // An unlimited market can resupply a single fast shooter repeatedly.
  // Count the cost at current buy prices, keeping a reserve for the shot.
  const dew=s.bag.elixir??0
  if(!air&&(!open||!dew&&!E.has(s,0,'sanctum',1,3)))return null
  const stock=M.ecoStock(s,0),money=funds(s)
  const canBrew=!air&&craft(s,'elixir')
  const reserve=s.bag.skyhorn?0:rush?65:102
  let best
  for(const target of start.ranked){
    // v7Context supplies either a seen lord or the public starting keep.
    if(!target.goal)continue
    let count=0,lead
    for(const u of ranged){
      const r=range.get(u),gap=d(u,target.goal)-r.reach
      const n=Math.max(0,Math.ceil((gap-u.mp)/r.mp))
      if(!n)continue
      if(air){
        if(n>doses+Number(rush))continue
      }else{
        const missing=Math.max(0,n-dew)
        if(missing&&!canBrew)continue
        let cost=0
        for(const [k,amount] of Object.entries(E.recipes.elixir.cost)){
          const price=E.prices(s,k,0),held=Math.min(stock[k],amount*missing)
          cost+=held*price.sell+(amount*missing-held)*price.buy
        }
        if(n>(rush?5:4)||cost+reserve>money)continue
      }
      count++
      const score=gap/r.mp-.22*r.reach-.02*Math.max(...r.attacks.map(w=>w.strikes*w.damage))
      if(!lead||score<lead.score)lead={score,id:u.id}
    }
    if(!lead||air&&count<(rush?1:2))continue
    const rank=lead.score-(target.lord?1:0)
    if(!best||rank<best.rank)best={rank,side:target.side,id:lead.id,home:target.lord?null:target.goal}
  }
  if(!best)return null
  const moved=new Set()
  let left=112,done=false,windLeft=Math.min(5,doses),refills=0
  // A revealed empty keep is evidence to scout behind it. Aim once at
  // the nearest public map edge, never at an unseen unit or terrain.
  function scout({s,map}){
    const p=best.home
    if(!s.fog||!p)return
    const edge=(k,n)=>k<=4?0:k>=n-5?n-1:k
    const q={x:edge(p.x,map.w),y:edge(p.y,map.h),z:p.z??0}
    if(!M.explored(s,q))return {goal:q}
  }
  function advance(v,c,u,goal){
    const before=d(u,goal)
    let dest,top=0
    for(const p of M.moves(v,u.id,true,true)){
      const gain=before-d(p,goal)
      if(gain<=0)continue
      // Legal fog destinations are scout moves. Do not value unseen tiles.
      const known=!c.s.fog||M.explored(c.s,p)
      const score=gain+.01*(u.mp-p.cost)+(known ? .001 : 0)
      if(score>top){top=score;dest=p}
    }
    if(dest)return {kind:'move',id:u.id,x:dest.x,y:dest.y,z:dest.z??0}
  }
  function nextAction(v,c){
    const {s,line,range,chief,threats}=c
    const target=c.ranked.find(t=>t.side===best.side&&t.goal)??scout(c)
    if(!target)return
    const {goal,lord}=target
    const shot=lord&&M.v12Orders.volley({...c,ranked:[target]},v)
    if(shot){
      if(shot.kind!=='attack')return shot
      const u=line.find(u=>u.id===shot.id)
      if(!u||!M.preview(s,u.id,shot.target,shot.attack))return
      if(open){
        const a=lesson(s,u,'flurry')
        if(a)return a
        if(!u.gear||u.gear==='boots'){
          if(M.usable(s,u,'prism'))return item(u,'prism','equip')
          const b=craft(s,'prism')
          if(b)return b
        }
        if(!u.tonic){
          if(M.usable(s,u,'hawkbrew'))return item(u,'hawkbrew')
          const b=craft(s,'hawkbrew')
          if(b)return b
        }
      }
      return shot
    }
    if(lord){
      const u=line.find(u=>u.acted&&!u.guard&&range.get(u).reach>=2&&
        M.inReach(s,u,lord,range.get(u).reach))
      if(u){
        if(M.usable(s,u,'skyhorn'))return item(u,'skyhorn')
        if(open){
          const a=craft(s,'skyhorn')||build(s,'sanctum',4,1)
          if(a)return a
        }
      }
    }
    if(threats.length)return
    if(air){
      if(make&&windLeft>wind&&(s.bag.tailwind??0)===wind&&E.quote(s,makeWind))return {...makeWind}
      const squad=line.filter(ready).sort((a,b)=>range.get(b).reach-range.get(a).reach||d(a,goal)-d(b,goal))
      for(const u of squad){
        if(!u.mp||moved.has(u.id))continue
        moved.add(u.id)
        const a=advance(v,c,u,goal)
        if(a)return a
      }
      if(windLeft&&squad.some(u=>u.mp<range.get(u).mp)&&M.usable(s,chief,'tailwind')){
        windLeft--
        moved.clear()
        return item(chief,'tailwind')
      }
    }else{
      const u=line.find(u=>u.id===best.id&&ready(u))
      if(!u)return
      if(!u.gear&&M.usable(s,u,'boots'))return item(u,'boots','equip')
      if(u.mp&&!moved.has(u.id)){
        moved.add(u.id)
        const a=advance(v,c,u,goal)
        if(a)return a
      }
      if(u.mp<range.get(u).mp&&refills<(rush?7:5)){
        if(M.usable(s,u,'elixir')){
          moved.delete(u.id)
          refills++
          return item(u,'elixir')
        }
        const a=craft(s,'elixir')
        if(a)return a
      }
    }
    const pool=s.commands?.[0]
    if(!pool?.used&&pool?.points>=2)return {kind:'order',order:'ward',id:chief.id}
  }
  return {next(v=live){
    if(done)return null
    if(left-- > 0&&v.phase==='playing'&&!v.side&&v.round===round&&v.chapter===chapter&&v.seat===seat){
      const c=view(v),a=c&&nextAction(v,c)
      if(a)return a
    }
    done=true
    return null
  }}
}
