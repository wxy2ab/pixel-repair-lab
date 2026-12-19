// Quote a two-unit reinforcement package using the same cash, materials
// and keep cells for both hires. Only the first action is issued. On the
// next call all prices, threats and offers are read again from the player.
const goods=['wood','stone','metal','gem','crystal']
const ground=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const styles={
  staff:{first:'hall',heroes:12,capacity:12,until:10,stock:1},
  stores:{first:'market',heroes:1,capacity:14,until:13,stock:2}
}
function role(M,u,r){
  return {wall:+['line','armor'].includes(M.formation(u)),shot:+(r.reach>=2),med:+(r.heal>0)}
}
function force(M,s,own,chief){
  const visible=u=>!s.fog||M.explored(s,u)
  const foes=s.units.filter(u=>u.side&&ground(u)&&visible(u)).sort((a,b)=>M.distance(a,chief)-M.distance(b,chief)).slice(0,6)
  const danger=foes.some(u=>M.distance(u,chief)<=M.stats(u).mp+M.stats(u).reach)
  const urgent=own.some(u=>u.hp*2<=M.stats(u).hp)
  const ready=own.filter(u=>u.hp*2>M.stats(u).hp&&u!==chief)
  const count={wall:0,shot:0,med:0}
  for(const u of ready){
    const q=role(M,u,M.stats(u))
    for(const k of Object.keys(count))count[k]+=q[k]
  }
  const terrain=[],map=M.mapOf(s),tiles=map.layers?.[0]?.tiles??map.tiles
  for(const u of [...ready,...foes]){
    if(tiles[u.y]?.[u.x])terrain.push(tiles[u.y][u.x])
    for(const p of M.neighbors(u.x,u.y,0)){
      const row=tiles[p.y]
      if(row&&p.x>=0&&p.x<row.length&&visible(p))terrain.push(row[p.x])
    }
  }
  return {foes,danger,urgent,count,terrain,n:ready.length}
}
function offer(M,s,q,f,type,cost,hero){
  const u=M.twilightUnit(s,{type,side:0}),r=hero?.rank??M.stats(u)
  const {terrain,foes}=f
  let advantage=0
  for(const code of terrain){
    advantage+=M.groundPower(u,code)
    if(code==='w')advantage+=r.mobility.fly||r.mobility.water==='aquatic'?15:-8
  }
  const power=Math.max(0,...r.attacks.map(w=>{
    const vs=foes.reduce((n,t)=>n+M.matchup(w,t),0)/Math.max(1,foes.length)
    return w.strikes*w.damage*(1+vs/100)
  }))
  const price=cost.gold+goods.reduce((n,k)=>n+(cost[k]??0)*M.economy.prices(s,k).sell,0)
  const value=.38*r.hp+power+.94*r.mp+1.7*r.reach+advantage/Math.max(1,terrain.length)
    +(hero?q.heroes:0)-price*.74
  return {type,cost,hero:hero?.id,value,...role(M,u,r)}
}
// A pair competes with every affordable single. Reward completing a
// screen/healer pair once. A second healer should not claim the same gap.
export function packageBid(offers,count,n,stock,cash,slots,danger){
  const walls=Math.max(danger?2:1,Math.ceil(n/4))-count.wall
  const shots=Math.ceil((n+1)/3)-count.shot
  const meds=Math.ceil(Math.max(1,count.wall)/3)-count.med
  const fill=(t,gap)=>Math.min(t,Math.max(0,gap))
  let best=0,pick
  for(const a of offers){
    if(a.cost.gold>cash)continue
    for(const b of slots>=2?[null,...offers]:[null]){
      if(b&&a.hero&&a.hero===b.hero)continue
      if(a.cost.gold+(b?.cost.gold??0)>cash)continue
      if(goods.some(k=>(a.cost[k]??0)+(b?.cost[k]??0)>stock[k]))continue
      const wall=a.wall+(b?.wall??0),shot=a.shot+(b?.shot??0),med=a.med+(b?.med??0)
      const fit=fill(wall,walls)*(danger?22:13)+fill(shot,shots)*12+fill(med,meds)*17
      const support=wall&&med?7:wall&&shot?5:0
      const score=a.value+.86*(b?.value??0)+fit+support-(a.type===b?.type?6:0)
      if(score>best){best=score;pick={a,b,score}}
    }
  }
  return pick
}
function enlist(M,s,q,f,chief,own,kits){
  if(own.length>=q.capacity||s.gold[0]<6)return
  const cells=M.recruitCells(s).filter(c=>!s.fog||M.explored(s,c))
  if(!cells.length)return
  const reserve=!f.danger&&!kits&&s.round>1
  const stock={...M.ecoStock(s,0)}
  if(reserve){
    const kit=M.economy.recipes.potion.cost
    for(const k of goods)stock[k]=Math.max(0,stock[k]-(kit[k]??0))
  }
  const cash=s.gold[0]-(reserve?Math.max(0,10-M.income(s,0)):0)
  const offers=[]
  for(const type of M.recruitTypes(s)){
    const gold=M.stats(M.twilightUnit(s,{type,side:0})).cost
    if(gold<=cash)offers.push(offer(M,s,q,f,type,{gold}))
  }
  if(M.economy.has(s,0,'hall'))for(const h of M.heroOffers(s)){
    if(!h.reason&&h.cost.gold<=cash&&(!s.fog||M.explored(s,h.cell)))offers.push(offer(M,s,q,f,h.type,h.cost,h))
  }
  const bid=packageBid(offers,f.count,f.n,stock,cash,Math.min(q.capacity-own.length,cells.length),f.danger)
  if(!bid)return
  const {a,b}=bid
  const target=f.foes[0]??own.reduce((z,u)=>M.distance(u,chief)>M.distance(z,chief)?u:z,chief)
  const dir=f.danger&&!a.wall?-1:1
  const p=[...cells].sort((u,v)=>dir*(M.distance(u,target)-M.distance(v,target)))[0]
  const action=a.hero?{kind:'hireHero',hero:a.hero}:{kind:'recruit',type:a.type,x:p.x,y:p.y,z:p.z??0}
  return {action,price:a.cost,next:b?.hero??b?.type??null}
}
export function decide(M,v,style){
  const q=styles[style]
  if(!v.eco||v.side!==0||v.round>q.until)return
  const s=M.v4Visible(v),own=s.units.filter(u=>!u.side&&ground(u))
  const chief=own.find(t=>t.type==='leader')
  if(!chief)return
  const f=force(M,s,own,chief),O=M.v11Orders,E=M.economy
  const kits=(s.bag.potion??0)+(s.bag.elixir??0)
  let action
  const initial=s.round<=3&&!f.danger
  if(initial)action=O.build(s,q.first,1)
  if(!action&&(f.urgent||!initial&&f.foes.length)&&kits<q.stock){
    if(E.has(s,0,'sanctum'))action=O.craft(s,'potion')
    else if(!f.danger)action=O.build(s,'sanctum',1)
  }
  if(!action&&style==='stores'&&initial)action=O.build(s,'market',2,1,14)
  if(!action){
    const add=enlist(M,s,q,f,chief,own,kits)
    if(add)return add
  }
  if(!action&&!f.danger&&s.round<=6){
    if(style==='staff')action=O.build(s,'market',1)
    else if(!f.count.med||f.count.shot*3<f.n)action=O.build(s,'hall',1)
  }
  if(action){
    const quote=E.quote(s,action)
    if(quote)return {action,price:quote.cost??{},next:null}
  }
}
export function invest(style){
  if(!Object.hasOwn(styles,style))throw Error('Unknown investment')
  return (M,ctx,base,record)=>v=>{
    if(!v.eco||v.round>styles[style].until)return base(v)
    let turn,n=0
    return {next(live=v){
      if(!turn&&n++<6){
        const bid=decide(M,live,style)
        if(bid){
          const {action,price,next}=bid
          record({stage:'jetty-invest',style,round:live.round,price,next,action,cash:live.gold[0]})
          ctx.notify({stage:'jetty-invest',why:style,round:live.round,action})
          return action
        }
      }
      turn??=base(live)
      return turn.next(live)
    }}
  }
}
