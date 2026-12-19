// Retrospective only. Check actual targeting and screen procs separately
// from the outcome of the terminal game. Never used to make live moves.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {attack} from './mistvale-evolution-beacon-cover-report.mjs'
import {receipt,setup,readRow,stats} from './mistvale-evolution-sentry-lab.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-beacon-cover-report.mjs'])
const arms=['base','solo','joint']
export function observe(M,proof,d,data){
  const {seat,config}=proof.row,g=open(config),n=config.races.length
  const {offset,pick}=d,shooter=pick.attack.id,guard=pick.guard.id
  const attacks=[],orders=[]
  const unit=id=>g.s.units.find(t=>t.id===id&&t.hp>0)
  const snapshot=()=>{
    const r=g.result(),v=unit(guard),u=unit(shooter)
    return {loss:r.losses[seat],hp:r.hp[seat],guard:v?.hp??0,shooter:u?.hp??0,
      posted:v?.x===pick.guard.x&&v?.y===pick.guard.y,adjacent:!!v&&!!u&&M.distance(u,v)===1}
  }
  let initial,end,orphan=false
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(const [j,[actor,round,a]] of data.trace.entries()){
      if(end&&(actor===seat||g.result().outAt[seat]!==null))break
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;g.remnantTurns[actor]++
      }
      if(j===offset){
        assert.equal(actor,seat)
        initial=snapshot()
      }
      if(j>=offset&&actor===seat){
        if(a.kind==='end')end=snapshot()
        else if(a.id===guard)orders.push(a)
      }
      let hit
      if(end&&actor!==seat&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const target=unit(a.target)
        if(target&&(target.side+actor)%n===seat)hit={...attack(M,g.s,a),before:target.hp}
      }
      assert.ok(g.act(a))
      if(a.kind==='end'||g.side!==actor)orphan=false
      if(hit)attacks.push({...hit,loss:hit.before-(unit(hit.target)?.hp??0)})
    }
    const next=snapshot()
    return {initial,end:end??null,next,orders,attacks,atShooter:attacks.filter(t=>t.target===shooter).length,
      atGuard:attacks.filter(t=>t.target===guard).length,
      screen:attacks.filter(t=>t.target===shooter&&t.guards.includes(guard)).length,
      ally:attacks.filter(t=>t.target!==shooter&&t.guards.includes(guard)).length,
      deaths:next.loss-initial.loss,replyLoss:end?next.loss-end.loss:null,netHP:end?end.hp-next.hp:null}
  }finally{g.dispose()}
}
export function counters(rows){
  return Object.fromEntries(arms.map(arm=>{
    const list=rows.map(r=>r.obs[arm])
    const sum=f=>list.reduce((s,t)=>s+Number(f(t)),0)
    return [arm,{n:rows.length,wins:rows.filter(t=>t[arm].win).length,ends:sum(t=>!!t.end),
      posted:sum(t=>!!t.end?.posted),adjacent:sum(t=>!!t.end?.adjacent),
      attacked:sum(t=>t.orders.some(a=>a.kind==='attack')),
      atShooter:sum(t=>t.atShooter),atGuard:sum(t=>t.atGuard),screen:sum(t=>t.screen),ally:sum(t=>t.ally),
      shooterDead:sum(t=>!t.next.shooter),guardDead:sum(t=>!t.next.guard),
      deaths:sum(t=>t.deaths),netHP:sum(t=>t.netHP??0),replyLoss:sum(t=>t.replyLoss??0)}]
  }))
}
export function run(index,verify=false){
  const db=setup(index),src=read(join(db.dir,'summary.json'))
  const all=db.tasks.map(t=>readRow(db,t))
  assert.equal(src.hash,digest(all))
  assert.deepEqual(src.all,stats(all))
  const M=runtime(),undo=installKnownForts(M)
  try{
    const rows=all.filter(t=>t.decision).map(t=>{
      const task=db.tasks[t.j]
      const {proof,base}=db.load(task)
      const obs={base:observe(M,proof,t.decision,base)}
      for(const arm of ['solo','joint']){
        obs[arm]=!t.links[arm]?obs.base:observe(M,proof,t.decision,receipt(db,task,arm).value.data)
        assert.deepEqual(obs[arm].initial,obs.base.initial)
      }
      return {...t,obs}
    })
    const effective=rows.filter(t=>t.cover)
    const summary={revision,index,source:digest(src),hash:digest(rows),all:counters(rows),
      effective:counters(effective),changed:counters(effective.filter(t=>t.decision.pick.x.changed)),
      same:counters(effective.filter(t=>!t.decision.pick.x.changed)),
      flips:rows.filter(t=>t.joint.win!==t.solo.win||t.base.win!==t.joint.win)
        .map(t=>[t.i,t.seat,t.decision.round,t.cover,...arms.map(k=>t[k].win)])}
    const dir=join(db.dir,'responses',revision)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({dir,index,all:summary.all,flips:summary.flips}))
    return {summary,rows}
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{indices:{type:'string'},verify:{type:'boolean'}}})
  for(const i of (v.indices??'10').split(','))run(Number(i),v.verify)
}
