// Browser-compatible. Only the current public offer, price, and the
// player's weights cross the boundary. No replay ids or optimization heads.
export function ledgerVector(p,mode){
  const b=p.board,a=p.original,q=p.choices[mode],r=a.unit
  if(!q)throw Error('Unquoted action')
  const hero=Number(a.action.kind==='hireHero'),open=Number(b.cap===0)
  const troop=q.unit||r,free=b.gold-a.cost.gold
  const x=[1,open*2-1,b.players-3,Number(b.cap===1),+b.fog,hero*2-1,
    (b.round-7)/6,(b.army-8)/6,b.heroes/4,(b.ranged*2-b.army)/4,b.guards/2,b.healers/2,
    b.ready/6,b.enemies/6,b.fronts/2,b.danger/2,(b.near-8)/10,1-b.hp,b.evade/45,
    (free-4)/12,(a.cost.gold-14)/6,(b.stocks.crystal-3)/4,(b.stocks.gem-3)/4,
    b.mobility/2,b.potion,b.points/4,b.remaining/3,
    (r.hp-35)/12,(r.reach-1)/2,r.heal/4,(r.damage-20)/10,
    (troop.hp-r.hp)/18,(troop.reach-r.reach)/2,(troop.mp-r.mp)/3,
    (troop.heal-r.heal)/5,(troop.damage-r.damage)/12,
    Number(q.action?.kind==='hireHero'),Number(q.action?.type==='tailwind'),
    (a.cost.gold-(q.cost.gold??0))/15,open*hero,open*(b.players-3)]
  if(!x.every(Number.isFinite))throw Error('Invalid live decision inputs')
  return x.map(v=>Math.max(-1,Math.min(1,v)))
}
export function rate(w,x){
  if(!w||x.length!==w.length)throw Error('Incorrect model dimensions')
  const v=w.reduce((s,k,j)=>s+k*x[j],0)
  if(!Number.isFinite(v))throw Error('Invalid prediction')
  return v
}
export function advise(player,p){
  let action='base',score=0
  const gains={}
  if(p)for(const name of ['draft','save','supply']){
    if(!p.choices[name]||!player[name])continue
    const {w,minimum}=player[name]
    const value=rate(w,ledgerVector(p,name))
    gains[name]=value
    if(value>minimum&&value>score){action=name;score=value}
  }
  return {action,gains}
}
export function select(player,p){return advise(player,p).action}
