// Retrospective only. A high score for a hypothetical line is distinct
// from an actual Screen tactic or participation in a fight.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {attack} from './mistvale-evolution-beacon-cover-report.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book,home} from './mistvale-evolution-wardpair-games.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-beacon-cover-report.mjs',
  'mistvale-evolution-wardpair-games.mjs','mistvale-evolution-pivot-source.mjs'])
export function indexAfter(round,k,start,seat){
  return round-start-Number(k<seat)
}
const unit=(s,id)=>s.units.find(u=>u.id===id&&u.hp>0)
const at=u=>u?[u.x,u.y]:null
export function inspect(M,g,t,trace){
  const {players,seat,point:{offset,pair,lanes,round}}=t
  const f=pair.front,b=pair.back
  const involved=id=>id===f||id===b
  const attacks=[],positions=[]
  for(const [k,r,a] of trace.slice(offset)){
    const j=indexAfter(r,k,round,seat)
    if(j>=4)break
    assert.ok(j>=0)
    assert.equal(k,g.side)
    assert.equal(r,g.s.round)
    const s=g.s
    if(k===seat&&a.kind==='end'){
      const front=unit(s,f),back=unit(s,b)
      positions.push({j,front:at(front),back:at(back),cover:front&&back?
        lanes.reduce((v,t)=>v+t.w*Number(M.canScreen(t.axis,back,front)),0):0})
    }
    if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
      const target=unit(s,a.target),actor=unit(s,a.id)
      if(target&&actor&&target.side&&(k===seat||(k+target.side)%players===seat)){
        const incoming=k!==seat
        const hit=attack(M,s,a)
        const side=incoming?(k+players-seat)%players:target.side
        const lane=lanes.find(t=>t.side===side)
        const enemy=incoming?actor:target
        const distance=lane?M.distance(lane.gate,enemy):null
        const own=incoming?target:actor
        const guard=incoming&&hit.guards.includes(f)
        attacks.push({...hit,j,k,incoming,side,distance,guard,paired:guard||involved(own.id),
          firstLane:lanes[0].side===side,front:at(unit(s,f)),back:at(unit(s,b))})
      }
    }
    assert.ok(g.act(a))
  }
  return {positions,attacks}
}
const arms=['base','pair','short','release']
function study(M,source,db,t,task){
  const {i,seat,point}=t
  const src=source(task),original=baseline(task,src).data.trace
  const prefix=original.slice(0,point.offset),g=open(src.proof.row.config)
  const cases={}
  try{
    for(const [,,a] of prefix)assert.ok(g.act(a))
    const checkpoint=g.snapshot()
    for(const arm of arms){
      let trace=original
      if(arm!=='base'){
        g.restore(checkpoint)
        const {link,request,game}=packed(join(db.dir,arm,i+'-'+seat+'.json.gz'))
        assert.equal(link,t.trials[arm].link)
        assert.equal(link,digest([request,game]))
        trace=game.data.trace
        assert.deepEqual(trace.slice(0,point.offset),prefix)
      }
      cases[arm]={...inspect(M,g,t,trace),win:t.results[arm].win}
    }
  }finally{g.dispose()}
  return {i,seat,players:t.players,point,cases}
}
export function summarize(rows,k){
  const g=rows.map(t=>({...t.cases[k],back:t.point.pair.back,front:t.point.pair.front,
    players:t.players,lanes:t.point.lanes.length,first:t.cases[k].attacks.find(a=>a.incoming)}))
  const count=f=>g.filter(f).length
  const seats=f=>count(t=>t.attacks.some(a=>f(a,t)))
  const hits=f=>g.reduce((n,t)=>n+t.attacks.filter(a=>f(a,t)).length,0)
  return {n:g.length,wins:count(t=>t.win),adjacentLine:count(t=>t.positions.some(p=>p.cover>0)),
    firstAny:count(t=>t.attacks.length),firstPair:count(t=>t.attacks[0]?.paired),
    incoming:count(t=>t.first),topSide:count(t=>t.first?.firstLane),
    anySide:count(t=>t.first?.distance!=null),near:count(t=>t.first?.distance!=null&&t.first.distance<=3),
    forced:count(t=>t.first&&t.lanes===t.players-1),
    targetedAtFirst:count(t=>t.first?.paired),participated:seats(a=>a.paired),
    frontAttacks:seats((a,t)=>!a.incoming&&a.actor===t.front),backAttacks:seats((a,t)=>!a.incoming&&a.actor===t.back),
    aimedFront:seats((a,t)=>a.incoming&&a.target===t.front),aimedBack:seats((a,t)=>a.incoming&&a.target===t.back),
    backShots:hits((a,t)=>a.incoming&&a.target===t.back&&a.physical),
    guarded:hits((a,t)=>a.guard&&a.target===t.back),other:hits((a,t)=>a.guard&&a.target!==t.back)}
}
export function run(verify=false){
  const blocks=[33,34,35].map(book)
  const plan={revision,sources:blocks.map(t=>[t.key,t.summary.hash])}
  const key=digest(plan),dir=join(home,'contact',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),restore=installKnownForts(M),source=input(),rows=[]
  try{
    for(const db of blocks){
      for(const [j,t] of db.rows.entries())if(t.point)rows.push(study(M,source,db,t,db.tasks[j]))
      console.log(db.plan.n,rows.length)
    }
  }finally{restore()}
  const stats=sample=>Object.fromEntries(arms.map(k=>[k,summarize(sample,k)]))
  const report={key,hash:digest(rows),all:stats(rows),
    multi:stats(rows.filter(t=>t.players>2)),selective:stats(rows.filter(t=>t.players-1>t.point.lanes.length))}
  write(dir,'rows',rows,verify)
  write(dir,'summary',report,verify)
  console.log(JSON.stringify({key,all:report.all,selective:report.selective.pair}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
