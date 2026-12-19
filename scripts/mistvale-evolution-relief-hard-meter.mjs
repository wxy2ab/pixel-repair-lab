// Retrospective only. Actors identify the public decisions. Full hit
// geometry and actual health of other sides are read during replay only.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {screening} from './mistvale-evolution-frontier-screen.mjs'
const mix=arr=>Object.fromEntries([...Map.groupBy(arr,t=>t)].map(([k,v])=>[k,v.length]))
export function economy(trace,seat,from,to){
  const a=trace.filter(([k,r])=>k===seat&&r>=from&&r<=to).map(t=>t[2])
  const type=q=>a.filter(t=>t.kind===q)
  return {heroes:type('hireHero').length,troops:type('recruit').length,mix:mix(type('recruit').map(t=>t.type)),
    growth:type('levelHero').length,bonds:type('bond').length,shots:type('attack').length,
    incense:type('use').filter(t=>t.item==='tailwind').length}
}
export function inspect(M,src,data){
  const {seat,config}=src.job.proof.row,n=config.races.length
  const g=open(config),remnant=new Map(),seen=new Set(),moves=new Map()
  const shields=new Map(data.events.filter(e=>e.reason==='shield').map(e=>[e.offset,e]))
  const frames=[],guards=[],lordShots=[]
  let frame
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      const s=g.s
      assert.equal(r,s.round);assert.equal(k,g.side)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!s.units.some(t=>t.type==='leader'&&!t.side)&&remnant.get(k)!==r){
        remnant.set(k,r);g.remnantTurns[k]++
      }
      const find=id=>s.units.find(t=>t.id===id)
      if(k===seat&&frame?.round!==r){
        const {hp,survivors,lordHP,losses}=g.result()
        const ours=s.units.filter(t=>!t.side&&t.hp>0&&!t.guard)
        const v=g.view();v.config.seed=0
        const publicState=M.v4Visible(v),metal=s.eco?M.ecoStock(publicState,0).metal:null
        const offers=r>=30&&r<=40&&ours.some(t=>t.type==='leader')?
          M.heroOffers(publicState).filter(t=>!t.hired):[]
        const hiring=offers.length?{unhired:offers.length,legal:offers.filter(t=>!t.reason).length,
          requireMoreMetal:offers.filter(t=>(t.cost.metal??0)>metal).length}:null
        frame={round:r,offset,hp,survivors,lordHP,losses,gold:s.gold[0],metal,hiring,heroes:ours.filter(t=>t.hero).length,
          front:ours.filter(t=>['armor','line'].includes(M.formation(t))).length,pay:0,sales:0,
          enemy:[],attacks:[],tailwind:0,guards:[]}
        frames.push(frame);moves.clear()
      }
      if(k===seat){
        if(a.kind==='move')moves.set(a.id,offset)
        if(a.kind==='use'&&a.item==='tailwind')frame.tailwind++
        for(const q of frame.guards){
          if(a.kind==='move'&&a.id===q.guard)q.left++
          if(a.kind==='move'&&a.id===q.beneficiary)q.retreat++
        }
        const e=shields.get(offset)
        if(e){
          const prev=data.trace[offset-1]
          assert.equal(prev[0],seat);assert.equal(prev[1],r)
          assert.equal(prev[2].kind,'attack');assert.equal(prev[2].id,e.protect)
          assert.equal(a.kind,'move')
          assert.ok(find(a.id)&&!find(a.id).acted&&find(a.id).mp>0)
          const q={offset,round:r,guard:a.id,beneficiary:e.protect,x:a.x,y:a.y,lanes:e.lanes,
            left:0,retreat:0,body:[],aimed:[]}
          frame.guards.push(q);guards.push(q)
        }
      }
      let leader
      if(frame&&a.kind==='attack'){
        const t=find(a.target),defending=(t.side+k)%n
        assert.ok(t)
        if(k!==seat&&defending===seat){
          const q=screening(M,s,a,moves)
          const row={offset,k,...q}
          frame.enemy.push(row)
          for(const g of frame.guards){
            if(a.target===g.guard)g.body.push(row)
            if(a.target===g.beneficiary)g.aimed.push({...row,matched:g.lanes.includes(a.id),
              alive:!!find(g.guard),ownCover:q.guard.includes(g.guard)})
          }
        }else if(k===seat){
          frame.attacks.push(defending)
          if(t.type==='leader'){
            const odds=M.preview(s,a.id,t.id,a.attack)
            const u=find(a.id)
            leader={round:r,offset,defending,hp:t.hp,unit:a.id,x:u.x,y:u.y,target:a.target,
              damage:odds.attacker.damage,strikes:odds.attacker.strikes,chance:odds.attacker.chance,
              estimate:M.expected(odds.attacker),counter:M.expected(odds.defender)}
            lordShots.push(leader)
          }
        }
      }
      const cash=s.gold[0]
      g.act(a)
      if(leader)leader.after=find(leader.target)?.hp??0
      if(k===seat&&['recruit','hireHero'].includes(a.kind))frame.pay+=cash-g.s.gold[0]
      if(k===seat&&a.op==='sell')frame.sales+=g.s.gold[0]-cash
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  const aimed=guards.flatMap(t=>t.aimed)
  return {frames,guards,lordShots,protection:{n:guards.length,movedAgain:guards.filter(t=>t.left||t.retreat).length,
    exposed:guards.filter(t=>t.aimed.length).length,hitGuard:guards.filter(t=>t.body.length).length,
    attacksOnGuard:guards.flatMap(t=>t.body).length,aimed:aimed.length,physical:aimed.filter(t=>t.physical).length,
    covered:aimed.filter(t=>t.ownCover).length,matched:aimed.filter(t=>t.ownCover&&t.matched).length},
    investment:Array.from({length:n},(_,k)=>economy(data.trace,k,22,36))}
}
