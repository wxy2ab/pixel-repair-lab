// Outcomes for research only. Positive differences mean joint saved HP
// or kills on the same firing turn relative to the solo continuation.
import assert from 'node:assert/strict'
const count=(a,f)=>a.filter(f).length
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
export const group=(xs,f,g)=>Object.fromEntries([...Map.groupBy(xs,f)].map(([name,items])=>[name,g(items)]))
export function redirects(a,b,visible,shooter,guard){
  // Restrict both initial and final targets to the same visible attacker.
  // One observation per attacker, even if the unit fired two shots.
  const first=xs=>{
    const seen=new Map()
    for(const e of xs)if(visible.includes(e.actor)&&!seen.has(e.actor))seen.set(e.actor,e.target)
    return seen
  }
  const left=first(a),right=first(b)
  const moved=(u,v)=>[...left].filter(([id,target])=>target===u&&right.get(id)===v).map(([id])=>id)
  return {toGuard:moved(shooter,guard),toShooter:moved(guard,shooter)}
}
export function row(t){
  const {index,i,seat,terrain,players,base,decision,extra}=t
  const {pick}=decision,shooter=pick.attack.id,guard=pick.guard.id
  const {x,visible}=extra
  const measure=k=>{
    const o=t.obs[k],attacks=extra[k],hits=o.attacks
    assert.equal(o.atShooter,count(hits,q=>q.target===shooter))
    assert.equal(o.atGuard,count(hits,q=>q.target===guard))
    assert.equal(o.screen,count(hits,q=>q.target===shooter&&q.guards.includes(guard)))
    const loss=id=>sum(hits.filter(q=>q.target===id),t=>t.loss)
    return {win:t[k].win,ended:!!o.end,shot:attacks.length>0,output:sum(attacks,t=>t.loss),
      kills:count(attacks,t=>t.dead),guardDown:+!o.next.guard,shooterDown:+!o.next.shooter,
      atShooter:o.atShooter,atGuard:o.atGuard,screen:o.screen,ally:o.ally,
      sole:count(hits,q=>q.target===shooter&&q.guards.length===1&&q.guards[0]===guard),
      physical:count(hits,q=>q.target===shooter&&q.physical),
      posted:+!!o.end?.posted,adjacent:+!!o.end?.adjacent,
      shooterLoss:loss(shooter),guardLoss:loss(guard),taken:sum(hits,t=>t.loss),
      replyNet:o.netHP,replyDeaths:o.replyLoss,deaths:o.deaths}
  }
  const a=measure('solo'),b=measure('joint')
  const shift=redirects(t.obs.solo.attacks,t.obs.joint.attacks,visible,shooter,guard)
  const paired=a.ended&&b.ended
  const y={won:+b.win-Number(a.win),shooter:a.shooterLoss-b.shooterLoss,
    guard:a.guardLoss-b.guardLoss,team:a.taken-b.taken,output:b.output-a.output,
    deaths:a.deaths-b.deaths,net:paired?a.replyNet-b.replyNet:null,
    attack:+b.shot-Number(a.shot),redirect:shift.toGuard.length>0,paired}
  if(!t.cover)assert.deepEqual(a,b)
  return {index,i,seat,terrain,players,x,archivedPrice:t.price,posted:t.cover,base:base.win,
    shooter,guard,role:pick.role,a,b,y,shift,proof:{parent:base.hash,solo:t.solo.hash,joint:t.joint.hash,links:t.links}}
}
export function metrics(rows){
  const each=k=>{
    const a=rows.map(t=>t[k])
    return Object.fromEntries(['win','ended','shot','output','kills','guardDown','shooterDown','atShooter','atGuard',
      'screen','ally','sole','physical','posted','adjacent','shooterLoss','guardLoss','taken','deaths']
      .map(f=>[f,sum(a,t=>t[f])]))
  }
  const a=each('a'),b=each('b'),valid=rows.filter(t=>t.y.paired)
  const byMap=[...Map.groupBy(rows,t=>t.terrain).values()].map(v=>sum(v,t=>t.y.won))
  return {n:rows.length,maps:byMap.length,posted:count(rows,t=>t.posted),base:count(rows,t=>t.base),a,b,
    gain:count(rows,t=>t.y.won>0),loss:count(rows,t=>t.y.won<0),net:b.win-a.win,
    mapsPositive:count(byMap,v=>v>0),mapsNegative:count(byMap,v=>v<0),
    attackLost:count(rows,t=>t.y.attack<0),attackGained:count(rows,t=>t.y.attack>0),
    redirect:count(rows,t=>t.y.redirect),reverse:count(rows,t=>t.shift.toShooter.length),
    diverted:sum(rows,t=>t.shift.toGuard.length),lessShooter:count(rows,t=>t.y.shooter>0),
    output:b.output-a.output,shooter:a.shooterLoss-b.shooterLoss,guard:a.guardLoss-b.guardLoss,team:a.taken-b.taken,
    pairs:valid.length,netHP:sum(valid,t=>t.y.net),deaths:a.deaths-b.deaths,
    reduce:count(rows,t=>t.y.deaths>0),extra:count(rows,t=>t.y.deaths<0)}
}
