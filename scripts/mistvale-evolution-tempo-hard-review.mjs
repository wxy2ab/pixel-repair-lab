// Training retrospectives only. The player policy never imports this module.
// Totals include normal AI actions as well as the inserted commands.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {screening} from './mistvale-evolution-frontier-screen.mjs'
import {allocation} from './mistvale-evolution-tempo-hard-policy.mjs'
export function audit(M,job,data){
  const {config,seat}=job.proof.row,g=open(config),seen=new Set(),remnant=new Map(),rounds=[],moves=new Map()
  let active
  try{
    for(const [i,[k,r,a]] of data.trace.entries()){
      const s=g.s
      assert.equal(k,g.side);assert.equal(s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      const chief=s.units.find(t=>!t.side&&t.type==='leader')
      if(!chief&&remnant.get(k)!==r){g.remnantTurns[k]++;remnant.set(k,r)}
      if(k===seat&&active?.round!==r){
        const {hp,survivors,losses,lordHP}=g.result()
        const v=g.view();v.config.seed=0
        const publicState=M.v4Visible(v)
        const foes=publicState.units.filter(t=>t.side>0&&!t.guard&&t.hp>0&&(!s.fog||M.explored(publicState,t)))
        active={round:r,offset:i,hp,survivors,losses,lordHP,cash:s.gold[0],army:allocation(M,publicState),
          sales:0,paid:0,recruits:[],aid:0,attacks:[],incoming:[],ward:0,
          visible:[...Map.groupBy(foes,t=>(t.side+k)%config.races.length)].map(([side,us])=>({
            side,count:us.length,gap:chief?Math.min(...us.map(u=>M.distance(u,chief))):null,lord:us.some(u=>u.type==='leader')
          }))}
        rounds.push(active)
        moves.clear()
      }
      if(k===seat&&a.kind==='move')moves.set(a.id,i)
      if(active&&a.kind==='attack'){
        const target=s.units.find(t=>t.id===a.target)
        assert.ok(target)
        const defending=(k+target.side)%config.races.length
        if(k!==seat&&defending===seat)active.incoming.push({offset:i,seat:k,...screening(M,s,a,moves)})
        if(k===seat)active.attacks.push(defending)
      }
      const before=s.gold[0]
      g.act(a)
      if(k!==seat||a.kind==='end')continue
      if(a.kind==='recruit'){active.recruits.push(a.type);active.paid+=before-g.s.gold[0]}
      if(a.op==='sell')active.sales+=g.s.gold[0]-before
      if(a.kind==='use'&&a.item==='daybreak')active.aid++
      if(a.kind==='order'&&a.order==='ward')active.ward++
    }
    assert.deepEqual(g.result(),data.result)
    return rounds
  }finally{g.dispose()}
}
const count=us=>Object.fromEntries([...Map.groupBy(us,t=>t)].map(([k,v])=>[k,v.length]))
export function totals(frames){
  const attacks=frames.flatMap(t=>t.attacks),incoming=frames.flatMap(t=>t.incoming)
  const shots=incoming.filter(t=>t.physical),blocked=shots.filter(t=>t.covered)
  return {
    start:frames[0]?.round,actions:frames.length,
    ...Object.fromEntries(['sales','paid','aid','ward'].map(k=>[k,frames.reduce((n,t)=>n+t[k],0)])),
    mix:count(frames.flatMap(t=>t.recruits)),byTarget:count(attacks),byAttacker:count(incoming.map(t=>t.seat)),
    physical:shots.length,screen:blocked.length,after:blocked.filter(t=>t.after).length,
    ranged:shots.filter(t=>t.ranged).length,screenRanged:blocked.filter(t=>t.ranged).length,
  }
}
