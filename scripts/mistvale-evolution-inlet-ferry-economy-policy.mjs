// Price a short procurement programme against the remaining town slots.
// All amounts and threats are recalculated after every paid action.
export const plans={
  veil:{start:6,until:11,path:'cloak',reserve:1,guard:true,tonic:true},
  course:{start:7,until:13,path:'vigor',reserve:1,guard:true,tonic:true},
  muster:{start:3,until:13,path:'vigor',reserve:0,bulk:true,guard:true},
  smith:{start:2,until:11,path:'cloak',reserve:0,temper:true,guard:false},
  salve:{start:6,until:12,path:'vigor',reserve:2,tonic:true,guard:false},
  college:{start:2,until:13,path:'flurry',reserve:0,bulk:true,guard:true},
  treasury:{start:4,until:13,path:'cloak',reserve:0,bulk:true,trade:true,guard:false},
  loose:{start:6,until:10,path:'cloak',reserve:0,guard:false},
  early:{start:1,until:10,path:'cloak',reserve:0,guard:true,temper:true},
  stock:{start:5,until:13,path:'vigor',reserve:0,tonic:true,trade:true,guard:true}
}
const live=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const materials=['wood','stone','metal','gem','crystal']
export function pressure(M,v,chief){
  const foes=v.units.filter(u=>u.side&&live(u)&&(!v.fog||M.explored(v,u)))
  const ranks=foes.map(u=>{
    const r=M.stats(u)
    return {gap:M.distance(u,chief),reach:r.reach,mp:r.mp,spell:r.attacks.some(w=>w.magic)}
  })
  const soon=ranks.filter(t=>t.gap<=3*t.mp+t.reach)
  return {close:soon.length,direct:ranks.filter(t=>t.gap<=t.mp+t.reach).length,
    magic:soon.filter(t=>t.spell).length}
}
function enlist(M,s,chief,allies,cash){
  if(cash<26||allies.length>=15)return
  const cells=M.recruitCells(s)
  if(!cells.length)return
  const front=allies.filter(u=>['line','armor'].includes(M.formation(u))).length
  const need=front*4<allies.length
  const offers=[]
  for(const type of M.recruitTypes(s)){
    const u=M.twilightUnit(s,{type,side:0}),r=M.stats(u)
    if(r.cost>cash-8)continue
    const peak=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
    const wall=['line','armor'].includes(M.formation(u))
    const score=(.8*r.hp+3*r.mp+peak+9*r.reach+26*Number(wall&&need)+8*Number(!!r.mobility.fly))/(4+r.cost)
    offers.push({type,score})
  }
  const best=offers.sort((a,b)=>b.score-a.score)[0]
  if(!best)return
  const p=[...cells].sort((a,b)=>M.distance(a,chief)-M.distance(b,chief))[0]
  return {kind:'recruit',type:best.type,x:p.x,y:p.y,z:p.z??0}
}
export function choose(M,v,q){
  const s=M.v4Visible(v),E=M.economy,O=M.v11Orders
  const own=s.units.filter(u=>!u.side&&live(u)),u=own.find(t=>t.type==='leader')
  if(!u)return
  const risk=pressure(M,s,u),cash=s.gold[0],stock=M.ecoStock(s,0)
  const cmd=(kind,item)=>({kind,id:u.id,item})
  const shield=()=>!u.gear&&M.usable(s,u,'cloak')&&cmd('equip','cloak')
  if(shield())return shield()
  if(q.guard&&risk.close&&!s.commands[0].used&&s.commands[0].points>=M.commandTypes.ward.cost&&M.recipients(s,u.id,'ward').length)
    return {kind:'order',order:'ward',id:u.id}
  if(q.tonic&&risk.close&&M.usable(s,u,'veilmist'))return cmd('use','veilmist')
  if(u.hp+12<=M.stats(u).hp&&M.usable(s,u,'potion'))return cmd('use','potion')
  if(q.bulk&&cash>=35){
    const add=enlist(M,s,u,own,cash)
    if(add)return add
  }
  if(M.townBlocked(s,'actions'))return
  if(q.reserve&&E.has(s,0,'sanctum',1,3)&&(s.bag.tailwind??0)<q.reserve&&!risk.direct&&s.round<=7){
    const wind=O.craft(s,'tailwind')
    if(wind)return wind
  }
  const cloak=()=>!u.gear&&(O.build(s,'forge',1)||O.craft(s,'cloak'))
  const vigor=()=>!u.training?.attribute&&(O.build(s,'academy',1)||O.lesson(s,u,'vigor'))
  if(q.tonic&&risk.magic&&!u.tonic&&E.has(s,0,'sanctum',1,2)){
    const mist=O.craft(s,'veilmist')
    if(mist)return mist
  }
  let a=q.path==='cloak'?cloak():vigor()
  if(a)return a
  if(q.temper&&u.gear==='cloak'&&!u.training?.temper){
    a=O.lesson(s,u,'temper')
    if(a)return a
  }
  if(q.path==='flurry'&&!u.training?.skill){
    a=O.build(s,'academy',2,1)||O.lesson(s,u,'flurry')
    if(a)return a
  }
  a=q.path==='cloak'?vigor():cloak()
  if(a)return a
  if(q.trade&&cash<19&&!M.townBlocked(s,'trade')){
    const flow=E.production(s,0)
    const type=materials.filter(k=>stock[k]>=8).sort((a,b)=>
      E.prices(s,b).sell*5+flow[b]-E.prices(s,a).sell*5-flow[a])[0]
    if(type){
      const action=O.act('sell',type,{amount:5})
      if(E.quote(s,action))return action
    }
  }
}
export function player(q){
  if(!q)throw Error('Unknown opening')
  return (M,ctx,base,record)=>v=>{
    if(v.config.victory!=='leaders'||v.round<q.start||v.round>q.until)return base(v)
    let turn,n=0
    return {next(live=v){
      if(!turn&&n++<9){
        const action=choose(M,live,q)
        if(action){
          record({stage:'procure',round:live.round,gold:live.gold[0],bag:{...live.bag},
            stock:{...M.ecoStock(live,0)},slots:M.townCounts(live).actions})
          ctx.notify({stage:'procure',round:live.round,action,why:q.path})
          return action
        }
      }
      turn??=base(live)
      return turn.next(live)
    }}
  }
}
