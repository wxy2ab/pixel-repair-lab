// Retrospective ablation on the same 56 incumbents. Keep the 133 initial
// labels and one probe per seat. Only penalize repeated picks WITHIN
// the batch. No first-wave or subsequent result is visible to diversify().
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {paused} from './mistvale-evolution-truce-pause.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {position,proposals} from './mistvale-evolution-truce-reserve.mjs'
const worker=new URL('./mistvale-evolution-truce-reserve.mjs',import.meta.url)
const revision=version([import.meta.url,worker.href,'mistvale-evolution-truce-pause.mjs'])
const source='d7c17392fc2d85eb4aab534cc0b8dfd41ed64edb379fbbb1c61fb3147283f4a7'
const id=t=>t.i+'/'+t.seat
export function diversify(menus){
  const counts={},out=[]
  for(const {key,menu} of menus){
    let best=-Infinity,pick
    for(const c of menu){
      const score=c.value/Math.sqrt(1+(counts[c.s.group]??0))
      if(score>best){best=score;pick=c}
    }
    if(!pick)throw Error('Empty menu')
    counts[pick.s.group]=(counts[pick.s.group]??0)+1
    out.push({key,pick})
  }
  return {counts,out}
}
if(import.meta.main){
  const prior=join(home,'reserve',source),old=get(prior,'plan')
  assert.equal(digest(old),source)
  const db=paused(),g=frames(),risk=survey(),fetch=input()
  const index=new Map(db.tasks.map(t=>[id(t),t])),scenes=new Map(g.rows.map(t=>[id(t),t]))
  const seen=new Map(),history=[]
  for(const t of db.rows){
    const frames=scenes.get(id(t)).frames
    seen.set(id(t),new Set(Object.values(t.trials).map(r=>r.cut.offset)))
    const cut=t.trials.reserve?.cut,p=cut&&frames.find(f=>f.p.round===cut.round)?.p
    if(p)history.push({s:position(cut,p,risk.models[t.index-1]),success:t.results.reserve.win})
  }
  const initial=get(prior,'economy-1-plan')
  assert.equal(digest(history),initial.history)
  const menus=initial.jobs.map(([key,best])=>{
    const t=index.get(key),data=baseline(t,fetch(t)).data
    const menu=proposals(t,data,scenes.get(key),risk.models[t.index-1],seen.get(key),history)
    assert.deepEqual(menu[0],best)
    return {key,menu,order:digest(['shuffle-1',key])}
  }).sort((a,b)=>a.order.localeCompare(b.order))
  const {counts,out}=diversify(menus)
  const plan={revision,source,initial:digest(initial),counts,out}
  const key=digest(plan),dir=join(home,'spread',key),verify=process.argv.includes('--verify')
  write(dir,'plan',plan,verify)
  const arm='balanced-first'
  console.log(JSON.stringify({key,counts}))
  const jobs=out.map(j=>({key,dir,arm,pick:j.pick,t:index.get(j.key),verify}))
  const rows=await batch(worker,'truce-reserve/'+old.revision,jobs,null,Number(process.env.TRUCE_WORKERS||3))
  const control=get(prior,'economy-1-results')
  assert.equal(digest(control),get(prior,'economy-1-summary').hash)
  const reference=new Map(control.map(t=>[id(t),t]))
  const gains=[],dropped=[]
  let different=0
  for(const row of rows){
    const prev=reference.get(id(row))
    assert.deepEqual(prev.results.base,row.results.base)
    const a=prev.results['economy-1'],b=row.results[arm]
    if(a.hash!==b.hash)different++
    if(!a.win&&b.win)gains.push(id(row))
    if(a.win&&!b.win)dropped.push(id(row))
  }
  const summary={key,counts,different,hash:digest(rows),gains,dropped,
    cost:rows.reduce((s,t)=>s+t.results[arm].actions,0),
    original:control.reduce((s,t)=>s+t.results['economy-1'].actions,0)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
