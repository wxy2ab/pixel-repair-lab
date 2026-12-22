// The whole board of a free-for-all in a few numbers per seat, for the value
// network of round 5 (mistvale_rl_league_value.py).
//
// This record is not masked. It is taken inside a playout, and a playout knows
// its own board. Never give it to a seat of a real game.
//
// `s` is the live state of createFFA and `config` the setup of the match. The
// engine turns the seats so that the seat to move is side 0. The record lists
// the seats in their physical order, so two records of the same board agree
// whoever is to move, except for the fields `seat` and `turn`.

export const boardFields=Object.freeze(['round','left','limit','players','living','seat','city','eliminate',
  'fogAll','fogSome','size','richness','actions','phase'])
export const seatFields=Object.freeze([
  // Seats without a unit have left the game: every field is 0 except `race`.
  'alive','leader','leaderHp','leaderMax','leaderLevel','units','hp','maxHp',
  // The largest total damage of one volley, by all units and by those that hit from two cells or more.
  'power','volley','heroes','heroLevels','ranged','fast','flying','healers','geared','promoted',
  'gold','income','wood','stone','metal','gem','crystal','command',
  'capital','buildings','project','heritage','complete','villages','sources',
  // Around the own leader: distance of the nearest foe, volley of the foes that reach it in one turn, own hp
  // within three cells.
  'foeNear','danger','guard',
  // Around the nearest enemy leader: distance of the closest own unit, volley that reaches it, its hp.
  'goalNear','strike','goalHp',
  // Turns until this seat moves, and its faction.
  'turn','race'])
export const G=boardFields.length,F=seatFields.length
export const goods=Object.freeze(['wood','stone','metal','gem','crystal'])

export function ledger(M,s,config){
  const map=M.mapOf(s),{rules}=map,n=s.gold.length
  const teams=Array.from({length:n},()=>[])
  for(const u of s.units){
    if(!(u.hp>0))continue
    const r=M.stats(u),hits=r.attacks.map(a=>[a.damage*a.strikes,a.reach])
    teams[u.side].push({u,r,power:Math.max(0,...hits.map(a=>a[0])),
      volley:Math.max(0,...hits.filter(a=>a[1]>=2).map(a=>a[0])),span:r.mp+r.reach})
  }
  const leaders=teams.map(t=>t.find(x=>x.u.type==='leader'))
  const sum=(xs,f)=>xs.reduce((a,x)=>a+f(x),0),count=(xs,f)=>xs.reduce((a,x)=>a+(f(x)?1:0),0)
  const near=(xs,p)=>xs.reduce((d,x)=>Math.min(d,M.distance(x.u,p)),99)
  const seats=[]
  for(let seat=0;seat<n;seat++){
    const side=(seat-s.seat+n)%n,own=teams[side],lord=leaders[side]
    const race=config.races[seat]
    if(!own.length){seats.push([...new Array(F-1).fill(0),race]);continue}
    const foes=teams.flatMap((t,k)=>k===side?[]:t),stock=M.ecoStock(s,side)
    const goals=leaders.filter((x,k)=>x&&k!==side)
      .map(x=>({x,d:near(own,x.u)})).sort((a,b)=>a.d-b.d)
    const goal=goals[0],project=M.projectLevel(s,side),buildings=M.ecoCount(s,side)
    seats.push([
      1,+!!lord,lord?.u.hp??0,lord?.r.hp??0,lord?.u.hero?.level??0,own.length,sum(own,x=>x.u.hp),sum(own,x=>x.r.hp),
      sum(own,x=>x.power),sum(own,x=>x.volley),count(own,x=>x.u.hero),sum(own,x=>x.u.hero?.level??0),
      count(own,x=>x.r.reach>=3),count(own,x=>x.r.mp>=6),count(own,x=>x.r.mobility?.fly),count(own,x=>x.r.heal>0),
      count(own,x=>x.u.gear),count(own,x=>x.u.branch),
      s.gold[side],M.income(s,side),...goods.map(k=>stock[k]??0),s.commands?.[side]?.points??0,
      M.capitalLevel(s,side),buildings,project,s.eco?.heritage?.[side]?.level??0,
      +(!rules.city||buildings>=rules.buildings&&(rules.project==='off'||project>=3)),
      count(Object.values(s.villages),k=>k===side),count(s.eco?.owners??[],k=>k===side),
      lord?near(foes,lord.u):0,lord?sum(foes,x=>M.distance(x.u,lord.u)<=x.span?x.power:0):0,
      lord?sum(own,x=>x!==lord&&M.distance(x.u,lord.u)<=3?x.u.hp:0):0,
      goal?.d??99,goal?sum(own,x=>M.distance(x.u,goal.x.u)<=x.span?x.power:0):0,goal?.x.u.hp??0,
      side,race])
  }
  const {mode,victory,fog,size,richness,townLimits}=config
  const board=[s.round,map.limit-s.round,map.limit,n,seats.filter(x=>x[0]).length,s.seat,+(mode==='city'),
    +(victory==='eliminate'),+(fog==='all'),+(fog==='partial'),size,richness,townLimits?.actions??0,(s.round-1)%4]
  const row=[...board,...seats.flat()]
  if(board.length!==G||seats.some(x=>x.length!==F)||!row.every(Number.isFinite))throw Error('Invalid board record')
  return row
}
