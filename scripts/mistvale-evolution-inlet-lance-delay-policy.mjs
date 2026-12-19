// Portable round-five policy. Inputs come from two actual public views,
// never from the rollout, a map id, a trajectory hash or a future snapshot.
export const menu=['base','guild','line']
export const eligible=v=>!!v.c.slots&&menu.includes(v.incumbent)&&!!v.x&&!!v.now
const dot=(w,x)=>w.reduce((s,a,i)=>s+a*x[i],0)
const terrain=['contactCover','villageAhead','roadAhead','terrain_nearCover','bridgePath',
  'terrain_goodMeeting','terrain_flanks','nearHome','nearMeet','unknown']
const army=['army_n','army_ranged','army_shielded','army_front','army_healing','army_bonus',
  'army_penalty','army_gear','army_lordHp','army_hp','army_spread','enemy_n','enemy_ranged',
  'enemy_healing','enemy_hp','enemy_front','distance','eta','threatDamage','threatReach']
const matrix=['ownGround','enemyGround','isolated','healing','leaderHeal','buffs','debuffs',
  'favorable','adverse','risk','danger','support','reach'].map(k=>'matrix_'+k)
const town=['gold','income','heroOpen','heroLack','cheap','slots','buildings','affordable',
  'shooters','support','stock_gem','stock_crystal','stock_metal','stock_wood','stock_stone'].map(k=>'shop_'+k)
const field=[...terrain,...army,...matrix,...town]
const changed=['army_n','army_ranged','army_hp','army_healing','army_shielded','army_lordHp',
  'enemy_n','enemy_ranged','enemy_hp','unknown','distance','nearMeet','matrix_ownGround',
  'matrix_buffs','matrix_debuffs','matrix_isolated','shop_gold','shop_income','shop_heroLack']
export function observe({c,x,now:t}){
  const rules={duel:+(c.n===2),four:+(c.n===4),leaders:+(c.goal==='leaders'),
    single:+(c.slots===1),double:+(c.slots===2),first:+c.first,city:+c.city,rich:c.rich,
    trade:c.trade,train:c.train,build:c.build,size:c.size,fog:+(c.fog==='all'),clear:+(c.fog==='off')}
  for(let k=0;k<6;k++)rules['race'+k]=+(c.race===k)
  const raw={...rules}
  for(const k of field){raw['open/'+k]=x[k];raw['late/'+k]=t[k]}
  for(const k of changed)raw['change/'+k]=t[k]-x[k]
  const reserve=Math.max(0,t.shop_gold-t.shop_cheap)
  const need=Math.max(0,t.army_ranged-t.army_front-t.army_shielded)
  const income=Math.max(1,t.shop_income)
  const exposed=Math.max(0,t.matrix_isolated+t.matrix_adverse-t.matrix_healing)
  const pressure=t.enemy_n>0?1/(1+Math.max(0,t.eta)):0
  // These are opportunity costs, not a claim that an unseen enemy is absent.
  Object.assign(raw,{'role/need':need,'role/risk':exposed*pressure,
    'role/cover':need*t.contactCover,'role/threat':pressure*t.threatDamage,
    'role/hireDelay':t.shop_heroLack/income,
    'role/afterRecruit':Math.max(0,t.shop_heroPrice-reserve)/income,
    'role/urgent':pressure*t.shop_heroLack/income,'role/reinforce':need*+(t.shop_affordable>0),
    'role/backline':t.shop_shooters*Math.max(0,t.army_front-t.army_ranged),
    'role/heal':t.shop_support*exposed,'role/strength':t.army_hp/(1+t.army_n),
    'role/race':t.army_damage/(1+t.army_hp),'role/seen':t.knownSides/Math.max(1,c.n-1)})
  if(!Object.values(raw).every(Number.isFinite))throw Error('Incomplete public decision view')
  return raw
}
export function vector({keys,mean,scale},raw){
  return [1,...keys.map((k,i)=>{
    const z=(raw[k]-mean[i])*scale[i]
    if(!Number.isFinite(z))throw Error('Bad delay feature '+k)
    return Math.max(-3,Math.min(3,z))
  })]
}
export function score(policy,raw){
  const x=policy.keys.length?vector(policy,raw):[1]
  return Object.fromEntries(menu.map(a=>{
    const w=policy.w[a]
    if(w.length!==x.length)throw Error('Bad policy dimension')
    const s=dot(w,x)
    if(!Number.isFinite(s))throw Error('Bad policy score')
    return [a,s]
  }))
}
export function choose(s,incumbent,margin){
  let arm=incumbent
  for(const a of menu)if(s[a]>s[arm])arm=a
  return s[arm]-s[incumbent]>margin?arm:incumbent
}
export function decide(policy,v){
  if(!eligible(v))return v.incumbent
  return choose(score(policy,policy.keys.length?observe(v):{}),v.incumbent,policy.margin)
}
