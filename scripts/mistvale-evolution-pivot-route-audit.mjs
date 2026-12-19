// Counterfactual labels, never policy inputs. Replay only the verified
// common prefix and the next three own-turn cycles. Use a real engine
// snapshot to keep exactly the same inventory, board and combat stream.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {inspect as original} from './mistvale-evolution-detach-route-games.mjs'
import {setup,id,source,inspect} from './mistvale-evolution-pivot-route-games.mjs'
import {run} from './mistvale-evolution-pivot-route-archive.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v136-forks.mjs','mistvale-evolution-pivot-route-archive.mjs'])
const arms=['raid','ward','sweep']
const snapshot=(g,seat,enemy)=>{
  const r=g.result()
  const others=r.lordHP.map((hp,k)=>k!==seat&&k!==enemy&&hp>0?1:0)
  return {round:r.rounds,own:r.lordHP[seat],theirs:r.lordHP[enemy],army:r.survivors[seat],
    losses:r.losses[seat],remnants:r.survivors[enemy],opposition:others.reduce((a,b)=>a+b,0)}
}
function act(g,[actor,round,a]){
  assert.equal(g.side,actor);assert.equal(g.s.round,round)
  assert.ok(g.act(a))
}
export function sample(proof,games,turn,side){
  const g=open(proof.row.config),seat=proof.row.seat
  const enemy=(seat+side)%proof.row.config.races.length
  try{
    const rng=g.s.rng=g.s.rng>>>0
    const prefix=games.sever.trace.slice(0,turn.through)
    assert.equal(digest(prefix),turn.hash)
    for(const line of prefix)act(g,line)
    assert.equal(g.side,seat);assert.equal(g.s.round,turn.round)
    const start=snapshot(g,seat,enemy)
    assert.equal(start.theirs,0)
    const marker=g.snapshot(),outcomes={}
    for(const [arm,data] of Object.entries(games)){
      assert.equal(data.combat,rng)
      assert.deepEqual(data.trace.slice(0,turn.through),prefix)
      g.restore(marker)
      assert.deepEqual(snapshot(g,seat,enemy),start)
      let complete=false
      for(let j=turn.through;j<data.trace.length;j++){
        const [actor,round]=data.trace[j]
        if(actor===seat&&round>=turn.round+3){
          assert.equal(round,turn.round+3);complete=true;break
        }
        act(g,data.trace[j])
        if(!g.s.units.some(u=>(u.side+g.side)%proof.row.config.races.length===seat&&u.hp>0))break
      }
      outcomes[arm]={complete,...snapshot(g,seat,enemy)}
    }
    return {enemy,start,outcomes}
  }finally{g.dispose()}
}
export function contrast(rows,arm){
  const pairs=rows.map(t=>[t.outcomes.sever,t.outcomes[arm]])
  const played=pairs.filter(([a,b])=>a.complete&&b.complete)
  const count=fn=>played.filter(([a,b])=>fn(a,b)).length
  const sum=fn=>played.reduce((n,[a,b])=>n+fn(a,b),0)
  return {n:pairs.length,paired:played.length,
    survived:pairs.filter(([a,b])=>!a.complete&&b.complete).length,
    fell:pairs.filter(([a,b])=>a.complete&&!b.complete).length,
    fewerLost:count((a,b)=>b.losses<a.losses),moreLost:count((a,b)=>b.losses>a.losses),
    losses:sum((a,b)=>b.losses-a.losses),army:sum((a,b)=>b.army-a.army),
    ownLeader:sum((a,b)=>b.own-a.own),remnants:sum((a,b)=>b.remnants-a.remnants),
    otherLords:sum((a,b)=>b.opposition-a.opposition)}
}
export function report(verify=false){
  const archive=run(arms.map(a=>a+'-0-25'),true),db=setup(),get=input()
  const rows=db.jobs.map(t=>{
    const src=source(get,t)
    const games={sever:original(db.base,t,src,'sever').game.data}
    const trials=arms.map(k=>inspect(db,t,src,k))
    const shared=trials[0].row.shared
    const side=trials[0].row.side
    for(const trial of trials){
      assert.deepEqual(shared,trial.row.shared)
      assert.equal(side,trial.row.side)
      games[trial.row.k]=trial.game.data
    }
    return {id:id(t),players:t.players,win:trials.filter(t=>t.row.score.win).map(t=>t.row.k),
      ...sample(src.proof,games,shared,side)}
  })
  const plan={revision,source:archive.key,attempts:archive.stats.attempts}
  const key=digest(plan),dir=join(db.dir,'audit',key)
  const summary={key,hash:digest(rows),contrasts:Object.fromEntries(arms.map(k=>[k,contrast(rows,k)]))}
  const locked=verify||existsSync(join(dir,'summary.json'))
  for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,locked)
  return {dir,summary}
}
if(import.meta.main)console.log(JSON.stringify(report(process.argv.includes('--verify'))))
