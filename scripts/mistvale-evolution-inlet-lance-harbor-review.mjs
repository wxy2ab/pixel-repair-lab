// Read the frozen DEV run only after its full seal. No training exports.
import assert from 'node:assert/strict'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root,status,final} from './mistvale-evolution-inlet-lance-harbor-arena.mjs'

const eq=assert.deepEqual
export function ceiling(rows){
  const wins=rows.filter(t=>t.results.shoal.win).length
  const bounds={}
  for(const flag of ['offered','switched']){
    const active=rows.filter(t=>t[flag])
    const losses=active.filter(t=>!t.results.shoal.win).length
    bounds[flag]={seats:active.length,losses,maxWins:wins+losses}
  }
  return {n:rows.length,wins,...bounds}
}
export function review(check=status,read=get){
  const s=check()
  if(!s.complete||s.stop||s.done!==360||s.games!==1440)throw Error('Incomplete independent panel')
  const r=read(root,'report'),seal=read(root,'seal'),rows=read(root,'rows')
  const {maps,plan,policy}=read(root,'assignment'),proofs=maps.map((m,j)=>read(root,'done-'+j))
  eq([r.seal,plan,plan.split,digest(maps),digest(policy),plan.targets],
    [seal,read(root,'plan'),'dev',plan.maps,plan.frozen,[.7,.5,.4]])
  eq(seal,{plan:digest(plan),maps:360,proof:digest(proofs),rows:digest(rows)})
  const groups=Map.groupBy(rows,t=>t.i)
  eq(groups.size,360)
  const all=maps.map((m,j)=>{
    const a=groups.get(m.i),proof=proofs[j]
    eq(proof,{key:seal.plan,j,i:m.i,count:a.length+1,links:digest(a.map(t=>t.links))})
    return {proof,rows:a}
  })
  eq(r,{seal,...final(maps,all,plan)})
  const bounds=r.players.map(p=>{
    const b=ceiling(rows.filter(t=>t.players===p.players))
    eq([b.n,b.wins,b.switched.seats,b.offered.seats],[p.n,p.b,p.switched,p.offered])
    return {players:p.players,...b}
  })
  return {report:r,bounds}
}
if(import.meta.main)console.log(JSON.stringify(review(),null,2))
