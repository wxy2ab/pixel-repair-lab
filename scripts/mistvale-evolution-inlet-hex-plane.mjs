// Ground layer of a protected FFA view. Keep the channel order stable for
// both the offline learner and browser inference.
export const channels=Object.freeze([
  'known','pass','water','road','bridge','forest','hill','village','keep','castle',
  'supply','owner','defense','fort',
  'side','lord','front','ranged','flanker','hero','health','hp','reach','speed',
  'ready','physical','magic','heal','buff','debuff','evade','armor'
])
const c=channels.length
const C=Object.fromEntries(channels.map((name,i)=>[name,i]))
const terrain={r:C.road,b:C.bridge,f:C.forest,h:C.hill,v:C.village,k:C.keep,c:C.castle}
const scale=(value,denom)=>Number.isFinite(value/denom)?Math.max(-1,Math.min(1,value/denom)):0
const allegiance=side=>side===0?1:side>0?-1:0

// Odd columns, not rows, shift down. Clockwise N NE SE S SW NW, like M.neighbors.
export function adjacency(w,h){
  if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1)throw RangeError('Invalid ground dimensions')
  const table=new Int32Array(w*h*6)
  function at(x,y){return x>=0&&x<w&&y>=0&&y<h?y*w+x:-1}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=(y*w+x)*6,r=y+(x&1)
    table[j]=at(x,y-1)
    table[j+1]=at(x+1,r-1)
    table[j+2]=at(x+1,r)
    table[j+3]=at(x,y+1)
    table[j+4]=at(x-1,r)
    table[j+5]=at(x-1,r-1)
  }
  return table
}

function unitFeatures(M,s,u,a,j){
  const rank=M.stats(u),role=M.formation(u)
  const mods=M.skillEffects(s,u)
  const tonic=u.tonic&&M.tonicCombat?.(s,u),gear=u.gear&&M.gearCombat?.(u)
  const bonus=k=>(mods[k]??0)+(tonic?.[k]??0)+(gear?.[k]??0)
  const day=M.favoredTime(s,u),charge=u.order==='charge'?2:0
  let buff=charge*4+(u.order==='ward'?15:0),debuff=0
  for(const effect of mods.list){
    if(effect.power<0)debuff-=effect.power
    else buff+=effect.power
  }
  for(const value of Object.values(tonic||{})){
    if(value>0)buff+=value
    else if(value<0)debuff-=value
  }
  // Peak direct weapon volley before opponent resistance, hit and crit rolls.
  // Avoid cityBonus and other functions that could consult rival economies.
  let physical=0,magic=0
  for(const w of rank.attacks){
    const raw=w.damage+(day?Math.round(w.damage*.25):0)+charge
    const extra=bonus('damage')+bonus('allDamage')+bonus(w.magic?'magicDamage':'physicalDamage')
    const volley=raw*w.strikes*(1+Math.max(-50,Math.min(60,extra))/100)
    if(w.magic)magic=Math.max(magic,volley)
    else physical=Math.max(physical,volley)
  }
  a[j+C.side]=u.wild!=null?-.5:allegiance(u.side)
  a[j+C.lord]=u.type==='leader'?a[j+C.side]:0
  a[j+C.front]=+(role==='armor'||role==='line')
  a[j+C.ranged]=+(role==='bow'||role==='spell')
  a[j+C.flanker]=+(role==='rider'||role==='wing'||!!rank.mobility?.fly)
  a[j+C.hero]=+!!u.hero
  a[j+C.health]=scale(u.hp,rank.hp)
  a[j+C.hp]=scale(u.hp,100)
  a[j+C.reach]=scale(rank.reach,5)
  a[j+C.speed]=scale(rank.mp,12)
  a[j+C.ready]=u.acted||u.wild!=null?0:.1+.9*scale(u.mp,rank.mp)
  a[j+C.physical]=scale(physical,64)
  a[j+C.magic]=scale(magic,64)
  a[j+C.heal]=scale(rank.heal,18)
  a[j+C.buff]=scale(buff,60)
  a[j+C.debuff]=scale(debuff,60)
  // terrainInfo reads the adjacent banks of a water tile. Suppress this
  // derived feature until all six potential bank positions are public.
  if(a[j+C.water]!==.25)a[j+C.evade]=scale(M.evasion(s,u,mods),60)
  const defense=k=>Math.max(-30,Math.min(55,(rank[k]??0)+bonus(k)+bonus('guard')))
  a[j+C.armor]=scale(defense('physicalDefense')+defense('magicDefense'),110)
}

export function plane(M,v){
  const map=M.mapOf(v),{w,h,tiles}=map.layers?.[0]??map
  const values=new Float32Array(w*h*c)
  const inside=p=>p&&!p.z&&p.x>=0&&p.x<w&&p.y>=0&&p.y<h
  const index=p=>p.y*w+p.x
  const known=p=>inside(p)&&!!values[index(p)*c+C.known]
  const ground={}
  // Cache only within one frame. Fog masks and occupied cells can change
  // even between two successive actions in the same turn.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p={x,y,z:0}
    if(v.fog&&!M.explored(v,p))continue
    const code=tiles[y][x],j=index(p)*c
    const info=ground[code]??=M.terrainInfo(v,x,y)
    values[j+C.known]=1
    values[j+C.pass]=code==='w'?0:scale(1,info.cost)
    values[j+C.defense]=scale(info.defense,60)
    if(terrain[code]!=null)values[j+terrain[code]]=1
    if(code==='w')values[j+C.water]=.25
    if(code==='v')values[j+C.owner]=allegiance(v.villages?.[M.villageKey(p)])
    const fort=v.eco?.forts?.['0:'+x+','+y]
    if(fort)values[j+C.fort]=allegiance(fort.side)*scale(fort.level,3)
  }
  const alive=u=>known(u)&&u.hp>0
  const units=v.units.filter(alive)
  const lord=units.find(u=>u.side===0&&u.type==='leader')
  if(!lord)return null
  for(let i=0;i<w*h;i++){
    const j=i*c+C.water
    if(!values[j])continue
    let count=0,complete=true
    for(const q of M.neighbors(i%w,Math.floor(i/w),0)){
      if(!inside(q))continue
      if(!known(q)){complete=false;break}
      if(values[index(q)*c+C.water])count++
    }
    if(complete)values[j]=count>=4?1:.5
  }
  const {plots=[],sources=[]}=map.economy??{}
  for(let k=0;k<plots.length;k++)if(known(plots[k])){
    const j=index(plots[k])*c
    values[j+C.supply]=.25
    values[j+C.owner]=allegiance(v.eco?.sites?.[k]?.side)
  }
  for(let k=0;k<sources.length;k++)if(known(sources[k])){
    const j=index(sources[k])*c
    values[j+C.supply]=.5
    values[j+C.owner]=allegiance(v.eco?.owners?.[k])
  }
  for(let k=0;k<(map.loot?.length??0);k++){
    const p=map.loot[k]
    if(known(p)&&!v.taken?.includes(k))values[index(p)*c+C.supply]=.75
  }
  if(known(map.treasure)&&!v.opened)values[index(map.treasure)*c+C.supply]=1
  // Recompute auras from visible ground units alone, including projections.
  const s=Object.create(v,{units:{value:units}})
  for(const u of units)unitFeatures(M,s,u,values,index(u)*c)
  for(const u of M.wildUnits?.(v)??[])if(alive(u)){
    const j=index(u)*c
    if(!values[j+C.side])unitFeatures(M,s,u,values,j)
  }
  return {w,h,c,values,anchor:index(lord)}
}
