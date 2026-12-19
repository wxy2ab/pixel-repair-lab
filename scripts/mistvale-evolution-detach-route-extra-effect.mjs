// Offline outcome labels only. No outcome, enemy status, or prior
// trajectory appears in finish() or in its public movement policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {setup as initial,id,source,inspect as old} from './mistvale-evolution-detach-route-games.mjs'
import {setup,inspect} from './mistvale-evolution-detach-route-extra.mjs'
import {run} from './mistvale-evolution-detach-route-extra-archive.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-detach-route-extra-archive.mjs'])
// Inspect the same enemy leader at the end of the volley's first turn.
// Do not carry a terminal position into a later turn in either arm.
export function replay(row,data,round,target){
  if(!data.trace.some(([actor,r])=>actor===row.seat&&r===round))return null
  const g=open(row.config),seat=row.seat
  const attacks=new Set(data.events.filter(e=>e.stage==='salvo-hit'&&e.round===round&&e.action.target===target).map(e=>e.offset))
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(combat,data.combat)
    const enemy=g.s.units.find(t=>t.type==='leader'&&t.id===target)?.side
    assert.ok(Number.isInteger(enemy)&&enemy!==seat)
    const state=()=>{
      const q=g.result()
      return {ours:q.lordHP[seat],theirs:q.lordHP[enemy],team:q.survivors[seat],opponent:q.survivors[enemy],
        oursLost:q.losses[seat],theirsLost:q.losses[enemy]}
    }
    let start,end
    const hits=[]
    for(const [offset,[actor,r,a]] of data.trace.entries()){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,r)
      if(start&&(r!==round||actor!==seat))break
      if(!start&&r===round&&actor===seat)start=state()
      if(start&&a.kind==='end'){end=state();break}
      const hit=attacks.has(offset)
      const before=hit?state():null
      g.act(a)
      if(hit){
        const after=state()
        assert.ok(before.theirs>0)
        hits.push({offset,id:a.id,hp:before.theirs,next:after.theirs})
      }
    }
    assert.ok(start)
    assert.equal(hits.length,attacks.size)
    end??=state()
    return {enemy,start,end,hits}
  }finally{g.dispose()}
}
export function describe(xs){
  const n=fn=>xs.filter(fn).length
  const paired=xs.filter(t=>t.before?.start.theirs>0)
  return {shots:xs.length,combined:n(t=>new Set(t.after.hits.map(h=>h.id)).size>=2),
    direct:n(t=>t.after.hits.some(h=>!h.next)),byEnd:n(t=>!t.after.end.theirs),
    stillFighting:n(t=>!t.after.end.theirs&&t.after.end.opponent>0),
    noTurn:n(t=>!t.before),alreadyDown:n(t=>t.before?.start.theirs===0),
    paired:paired.length,extra:paired.filter(t=>t.before.end.theirs&&!t.after.end.theirs).map(t=>t.id),
    missed:paired.filter(t=>!t.before.end.theirs&&t.after.end.theirs).map(t=>t.id),
    wins:n(t=>t.score.win)}
}
export function report(batches,verify){
  const ledger=run(batches,true),get=input(),orig=initial(),db=setup()
  const jobs=new Map(db.jobs.map(t=>[id(t),t]))
  const labels=[]
  for(const a of ledger.attempts.filter(t=>t.salvo>0)){
    const t=jobs.get(a.id),src=source(get,t)
    const frame=inspect(db,t,src,a.k),other=old(orig,t,src,a.reference)
    const {round,action:{target}}=frame.game.data.events.find(t=>t.stage==='salvo-hit')
    const inspectTurn=trial=>replay(src.proof.row,trial.game.data,round,target)
    const before=inspectTurn(other),after=inspectTurn(frame)
    assert.ok(after?.hits.length)
    assert.ok(!before||after.enemy===before.enemy)
    labels.push({id:a.id,k:a.k,score:a.score,round,target,reference:a.reference,comparable:a.comparable,before,after})
  }
  const plan={revision,source:ledger.key,attempts:ledger.stats.attempts}
  const key=digest(plan),dir=join(db.dir,'effect',key)
  const summary={key,source:ledger.key,hash:digest(labels),all:describe(labels),single:describe(labels.filter(t=>t.comparable))}
  const locked=verify||existsSync(join(dir,'summary.json'))
  for(const [k,v] of Object.entries({plan,rows:labels,summary}))write(dir,k,v,locked)
  return {dir,summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{batches:{type:'string',default:'pressure-0-40,pressure-40-60,pressure-60-76'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(report(v.batches.split(','),v.verify)))
}
