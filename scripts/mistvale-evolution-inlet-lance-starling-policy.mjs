// All player decisions use public inputs at the time of the decision.
// Opening routes do not inspect window features even when those exist.
export const arms=['base','guild','line','caravan','foundry']
export const later=['base','guild','line']
export const early=['caravan','foundry']
export const keys=['keep','window','opening','mixed','guarded']
const clip=x=>Math.min(2,Math.max(-2,x))
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
export const entries=(names,f)=>Object.fromEntries(names.map(k=>[k,f(k)]))
export function features({c,x,incumbent},window=null){
  const v=window??x,n=c.n,urgent=1/(1+Math.max(0,v.eta)),seen=v.knownSides/(n-1)
  const funds=v.shop_gold-v.shop_cheap,perTurn=Math.max(1,v.shop_income)
  const cover=v.army_front+v.army_shielded-v.army_ranged
  const z=[1,+(n===4),+(c.goal==='leaders'),c.first,c.city,+(c.slots===1),+(c.slots===2),
    (c.rich-2)/2,(c.size-2)/2,+(c.fog==='all'),+(c.fog==='off'),+c.train,+c.build,+c.trade,
    ...Array.from({length:6},(_,i)=>+(c.race===i)),...arms.map(k=>+(k===incumbent)),
    seen-.5,+(seen*(n-1)>1),urgent,(v.nearMeet-3)/4,(v.secondPath-v.nearPath)/15,
    (v.terrain_nearCover-8)/12,v.contactCover,v.villageAhead/3,v.unknown/500,
    (v.shop_gold-30)/45,(perTurn-5)/7,funds/(5*perTurn),v.shop_heroLack/(5*perTurn),
    +(funds>=v.shop_heroPrice),v.shop_heroOpen,v.shop_affordable/6,
    v.army_healing/8,cover/4,v.army_gear/5,(v.army_n-6)/6,
    (v.army_hp-200)/200,(v.army_bonus-v.army_penalty)/40,
    (v.matrix_buffs-v.matrix_debuffs)/6,v.matrix_ownGround/25,v.matrix_isolated/5,
    (v.matrix_favorable-v.matrix_adverse)/4,v.matrix_danger/30,v.matrix_support/6,
    v.shop_bag_tailwind/2,v.shop_bag_elixir/3,v.shop_bag_potion/4,
    v.enemy_n/10,v.enemy_ranged/5,v.threatDamage*urgent/12,
    urgent*seen,urgent*cover/3,seen*(v.shop_gold-v.shop_heroPrice)/35]
  if(window)z.push((v.army_n-x.army_n)/4,(v.army_hp-x.army_hp)/150,
    (v.shop_gold-x.shop_gold)/40,(v.shop_income-x.shop_income)/6,
    (v.knownSides-x.knownSides)/(n-1),(v.nearMeet-x.nearMeet)/3)
  if(!z.every(Number.isFinite))throw Error('Missing public observation')
  return z.map(clip)
}
export function playScore(head,x){
  if(!head)return 0
  if(head.w.length!==x.length)throw Error('Policy feature mismatch')
  return dot(head.w,x)
}
function best(model,phase,menu,z,incumbent,rule){
  let arm=incumbent,top=rule==='guarded'?.075:.035
  for(const a of menu){
    if(a===incumbent)continue
    const g=model[phase][a]
    if(!g||g.n<16)continue
    const score=playScore(g,z)
    if(score>top){arm=a;top=score}
  }
  return arm
}
export function start(model,{c,x,incumbent},rule=model.pick){
  if(rule==='keep'||rule==='window'||!x||c.n<3||!c.slots)return incumbent
  // Do not try to reverse a production opening after it has been made.
  const menu=early.includes(incumbent)?['base',...early]:early
  return best(model,'early',menu,features({c,x,incumbent}),incumbent,rule)
}
export function finish(model,{c,x,incumbent,now},rule=model.pick){
  if(!later.includes(incumbent)||rule==='keep'||rule==='opening'||!x||!now||c.n<3||!c.slots)return incumbent
  return best(model,'late',later,features({c,x,incumbent},now),incumbent,rule)
}
export function routes(model,v){
  const choice=entries(keys,k=>{
    const a=start(model,v,k)
    return a!==v.incumbent?a:finish(model,v,k)
  })
  choice.auto=choice[model.pick]
  return choice
}
