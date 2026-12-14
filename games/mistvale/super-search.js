// Search distillation. These inputs describe a legal move and attack,
// never a seed, a teacher score, an unexplored location or a lesson ID.
;(() => {
  'use strict'
  const M=globalThis.MV??={}
  const clamp=n=>Math.max(-1,Math.min(1,n))
  function searchInputs(s,pick){
    const {u,a,v,risk:r,terrain,odds}=pick
    const {stats,distance:d}=M
    const ours=stats(a),theirs=stats(v)
    const ally=s.units.filter(w=>!w.side&&w.id!==u.id&&w.z===a.z)
    const enemies=s.units.filter(w=>w.side&&w.z===a.z&&(!s.fog||M.explored(s,w)))
    const home=ally.find(w=>w.type==='leader')??a
    const lord=Number(a.type==='leader'),chief=Number(v.type==='leader')
    const others=ally.filter(w=>!w.acted&&w.mp+stats(w).reach>=d(w,v))
    const area=enemies.filter(w=>d(a,w)<=stats(w).reach+stats(w).mp&&w!==v)
    const now=area.filter(w=>M.inReach(s,w,a))
    const last=Number(s.round>=M.mapOf(s).limit)
    const threat=Number(d(v,home)<=theirs.mp+theirs.reach)
    const charges=ally.filter(w=>!w.acted)
    const cost=d(u,a)/Math.max(1,ours.mp)
    const ready=others.length, gang=others.filter(w=>M.inReach(s,w,v)).length
    const cover=ally.filter(w=>d(a,w)<=1).length
    const flank=Number(!!M.pincerPartner(a,v,s.units))
    const reach=odds.distance
    const pressure=area.reduce((n,w)=>n+Math.max(...stats(w).attacks.map(b=>b.damage*b.strikes))*.7,0)
    const close=r.dealt/Math.max(1,v.hp)
    const danger=r.taken/Math.max(1,a.hp)
    const support=ready/3
    const finish=last&&!charges.length?1:0
    const x=[
      r.dealt/35,r.taken/35,r.kill,r.loss,close,danger,lord,chief,lord*r.loss,chief*r.kill,
      lord*danger,chief*close,threat,threat*r.kill,support,support*close,gang/2,cover/3,flank,cost,
      terrain/45,reach/4,ours.reach/4,theirs.reach/4,Number(!odds.defender),Number(!!odds.first),
      odds.attacker.counter/40,odds.attacker.chance/100,Number(!!odds.attacker.magic),
      a.hp/ours.hp,v.hp/theirs.hp,a.hp/70,v.hp/70,(a.hp-r.taken)/50,(v.hp-r.dealt)/50,
      charges.length/3,area.length/3,now.length/2,pressure/65,(a.hp-r.taken-pressure)/55,
      last,finish,finish*chief*r.kill,chief*support,chief*r.dealt/35,chief*last,chief*last*r.kill,
      lord*pressure/65,lord*r.taken/35,Number(M.atLayer(s,a.z).tiles[a.y][a.x]==='v'),
      d(home,a)/7,(d(home,u)-d(home,a))/5,Number(!!theirs.heal),Number(!!ours.heal),
      Number(!!r.enemyRevive),Number(!!r.revive)
    ]
    return x.map(clamp)
  }

  function searchValue(x,m=M.searchModel){
    if(!m||m.width!==x.length||m.version!==1)return 0
    let score=0
    for(const row of m.hidden){
      let z=row[x.length]
      for(let i=0;i<x.length;i++)z+=row[i]*x[i]
      score+=row[x.length+1]*Math.tanh(z)
    }
    return Number.isFinite(score)?score:0
  }

  function searchBonus(s,pick){
    if(!M.searchModel||s.side||!pick.odds||s.fog&&(!M.explored(s,pick.a)||!M.explored(s,pick.v)))return 0
    const value=searchValue(searchInputs(s,pick))
    return M.searchModel.scale*Math.tanh(value/3)
  }
  Object.assign(M,{searchInputs,searchValue,searchBonus})
})()
