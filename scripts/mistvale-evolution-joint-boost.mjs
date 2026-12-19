// Economic branch for public leader races. Move a column over successive
// turns, then decide how many refills it can afford without counting unseen
// caches. A shop order is always one quoted purchase, sale or craft.
export function boost(M,ctx,model,style='bank'){
  const bank=style==='bank'
  const E=M.economy,d=M.distance,{craft,lesson,item,build,funds,move}=M.v11Orders
  const ready=u=>!u.acted&&!u.guard&&u.hp>0&&!u.z&&!u.transport
  function formation(c,goal){
    const {s,range,line}=c
    return line.filter(u=>ready(u)&&range.get(u).reach>=2&&u.hp>=.5*range.get(u).hp).map(u=>{
      const r=range.get(u),gap=d(u,goal)-r.reach
      const n=Math.max(0,Math.ceil((gap-u.mp)/r.mp))
      const power=Math.max(...r.attacks.filter(w=>w.reach>=2).map(w=>(w.damage+2)*w.strikes))
      const value=.26*power+r.reach+.35*r.mp-.43*gap-2*n
      return {u,gap,n,value}
    }).sort((a,b)=>b.value-a.value)
  }
  function cost(s,type,n){
    const stock=M.ecoStock(s,0)
    let total=0
    for(const [k,x] of Object.entries(E.recipes[type].cost)){
      if(k==='gold'){total+=x*n;continue}
      const p=E.prices(s,k),held=Math.min(stock[k],x*n)
      total+=held*p.sell+(x*n-held)*p.buy
    }
    return total
  }
  function approach(v,c,u,goal,fast){
    const {s,range,foes,map}=c,before=d(u,goal)
    let dest,best=0
    // A legal scout move may reveal new cells. Value only known terrain.
    for(const p of M.moves(v,u.id,false)){
      if(p.z||d(p,goal)>=before)continue
      const known=!s.fog||M.explored(s,p)
      if(known&&(M.defensePreview?.(s,u,p)||M.wildAt?.(s,p)))continue
      const terrain=known?M.groundPower(u,map.tiles[p.y][p.x]):0
      const danger=foes.filter(t=>d(t,p)<=range.get(t).reach).length
      const value=before-d(p,goal)+.012*terrain+.02*(u.mp-p.cost)-danger*(fast?.1:2)
      if(value>best){dest=p;best=value}
    }
    return dest&&move(u,dest)
  }
  return live=>{
    const {round,seat}=live,s=M.v4Visible(live)
    if(!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader')||M.mapOf(s).rules.victory!=='leaders')
      return ctx.fallback(live)
    const cap=M.townLimits(s),limited=!!(cap.actions||cap.trade||cap.craft)
    const init=M.v7Context(s)
    const target=init.ranked.find(t=>t.goal)
    if(!target)return ctx.fallback(live)
    const moved=new Set()
    let driver,spent=0,refills=0,horns=0,done=false,opening=true
    function next(v){
      const s=M.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader'))return
      const c=M.v7Context(s),{chief,range,threats}=c
      const t=c.ranked.find(f=>f.side===target.side&&f.goal)
      if(!t)return
      const {goal,lord}=t,pool=s.commands?.[0]
      const prep=(u,type,slot='use',keep=0)=>{
        if(M.usable(s,u,type))return item(u,type,slot)
        if(!s.bag[type])return craft(s,type,keep)
      }
      const urgent=threats.some(u=>d(chief,u)<=range.get(u).reach+2)
      if(urgent&&chief.hp<.7*range.get(chief).hp){
        const heal=prep(chief,'potion')
        if(heal)return heal
      }
      const shot=lord&&M.v12Orders.volley({...c,ranked:[t]},v)
      if(shot){
        if(shot.kind!=='attack')return shot
        const u=c.line.find(u=>u.id===shot.id)
        if(!u||!M.preview(s,u.id,shot.target,shot.attack))return
        const gear=!u.gear||u.gear==='boots'
        const canRepeat=s.bag.skyhorn||E.has(s,0,'sanctum',1,4)&&!limited
        const reserve=s.bag.skyhorn?0:canRepeat&&lord.hp>20?cost(s,'skyhorn',1):0
        const extra=lesson(s,u,'flurry',reserve)||(gear&&prep(u,'prism','equip',reserve))||
          (!u.tonic&&prep(u,'hawkbrew','use',reserve))
        return extra||shot
      }
      if(lord&&horns<3){
        const spent=c.line.filter(u=>u.acted&&!u.guard&&M.inReach(s,u,lord,range.get(u).reach))
        let best=null,value=0
        for(const u of spent)for(const w of range.get(u).attacks){
          if(d(u,lord)>w.reach)continue
          const f=M.forecast(s,u,lord,w)
          const score=M.expected(f.attacker)-.3*M.expected(f.defender)
          if(score>value){best=u;value=score}
        }
        if(best){
          const order=M.usable(s,best,'hourglass')?item(best,'hourglass'):
            prep(best,'skyhorn')||build(s,'sanctum',4,1)
          if(order){if(order.kind==='use')horns++;return order}
        }
      }
      if(urgent){
        if(pool&&!pool.used&&pool.points>=2)return {kind:'order',order:'ward',id:chief.id}
        return
      }
      const squad=formation(c,goal)
      if(!squad.length)return
      const {n}=squad[0],u=squad[0].u
      if(n>5||round<2)return
      const wind=s.bag.tailwind??0,dew=s.bag.elixir??0
      const reserve=s.bag.skyhorn?0:cost(s,'skyhorn',1)+14
      const full=E.has(s,0,'sanctum',1,4)
      if(!limited&&E.has(s,0,'sanctum',1,3)&&!full&&round>=5){
        const order=build(s,'sanctum',4,1)
        if(order)return order
      }
      if(limited&&round>=4&&wind<4&&refills===0&&squad.length>=3){
        const order=craft(s,'tailwind')||build(s,'sanctum',3,1)
        if(order)return order
      }
      const finish=refills>0||(limited?wind>=Math.max(bank?4:1,n):full&&n<=4&&
        funds(s)>=reserve+cost(s,'elixir',Math.max(0,n-dew)))
      if(bank&&!finish&&(limited?wind<2:round<4))return
      const group=limited?squad.slice(0,6):squad.slice(0,finish?1:3)
      for(const {u:a,gap} of group){
        if(!a.mp||moved.has(a.id)||gap<=0)continue
        if(!finish&&gap<=5)continue
        moved.add(a.id)
        const order=approach(v,c,a,goal,finish)
        if(order)return order
      }
      if(!finish||refills>=6)return
      if(limited){
        if(wind&&M.usable(s,chief,'tailwind')){
          refills++;moved.clear()
          return item(chief,'tailwind')
        }
      }else if(moved.has(u.id)&&u.mp<range.get(u).mp){
        const order=prep(u,'elixir')
        if(order?.kind==='use'){refills++;moved.clear()}
        return order
      }
    }
    return {next(v=live){
      if(v.round!==round||v.seat!==seat||v.phase!=='playing'||v.side)return null
      if(!done&&spent<96){
        const action=next(v)
        if(action){
          if(action.kind==='economy'&&!E.quote(M.v4Visible(v),action))throw Error('Unquoted expenditure')
          const stage='boost-'+(action.item??action.op??action.kind)
          ctx.notify?.({round,stage,opening,action,refills,horns,objective:target.side})
          opening=false
          spent++
          return action
        }
        done=true
      }
      driver??=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
