// Compare two sealed live controllers. No game driver is called. The
// second-line decision is the only admissible point of first divergence.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {pairs} from './mistvale-evolution-duty-budget.mjs'
import {folder as march} from './mistvale-evolution-march-fit.mjs'
import {checkMaps} from './mistvale-evolution-march-review.mjs'
import {branch} from './mistvale-evolution-duty-tandem-check.mjs'
import {trials as first} from './mistvale-evolution-duty-first-games.mjs'
import {trials as tandem} from './mistvale-evolution-duty-tandem-games.mjs'
import {frozen} from './mistvale-evolution-rendezvous-learn.mjs'

const reference='ed609539288f07ac52ab23d93fab96c9cbce708ded49b10bd7a6fbe42de95ae4'
const anchor='2e1461b799985782237aa1bdea65f7040cba2adbba94d5fbd83a1ce895b5bde7'
const revision=version([import.meta.url,...['duty-tandem-games','duty-tandem-check','duty-first-games',
  'duty-trial','march-review','duty-budget','campaign-stats','rendezvous-play','rescue'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const secondary=e=>e.stage.startsWith('tandem')
const ratio=(n,d)=>d?n/d:null
const count=(xs,f)=>xs.filter(f).length

function placement(events,start,trace,seat){
  const {round,offset,plan}=events[start],primary=events[0].plan
  assert.ok(start>=2&&events[0].stage==='rear'&&events[1].stage==='guard')
  const used=events.slice(0,start).map(e=>e.action.id)
  assert.ok(!used.includes(plan.gun)&&!used.includes(plan.guard))
  assert.equal(new Set([primary.gun,primary.guard,plan.gun,plan.guard]).size,4)
  assert.equal(new Set([primary.rear,primary.front,plan.rear,plan.front].map(p=>p.x+'/'+p.y)).size,4)
  assert.equal(plan.actions.length,2)
  const stages=['tandemRear','tandemGuard','tandemFire','tandemCounter']
  const extra=events.slice(start)
  let prev=-1
  for(const [j,e] of extra.entries()){
    const stage=stages.indexOf(e.stage)
    assert.ok(stage>prev&&(j<2?stage===j:stage>=2),'Invalid second-line order')
    assert.equal(e.offset,offset+j)
    assert.equal(e.action.id,stage%2===0?plan.gun:plan.guard)
    if(stage<2){
      assert.deepEqual(e.action,plan.actions[stage])
      assert.deepEqual(e.action,{kind:'move',id:e.action.id,...(stage?plan.front:plan.rear)})
    }else{
      assert.equal(e.action.kind,'attack')
      assert.deepEqual(e.action,e.shot.action)
    }
    prev=stage
  }
  const complete=extra.length>=2
  if(complete)assert.ok(extra[1].common&&extra[1].estimate.danger<=4)
  // An explicit follow-up may be skipped even if the normal AI attacks
  // later. Keep all of that turn's ordinary attacks separately.
  const attacks=[]
  if(complete)for(let k=offset+2;k<trace.length;k++){
    const [actor,n,cmd]=trace[k]
    if(actor!==seat||n!==round||cmd.kind==='end')break
    if(cmd.kind==='attack'&&[plan.gun,plan.guard].includes(cmd.id))
      attacks.push({offset:k,id:cmd.id,target:cmd.target})
  }
  return {round,offset,gun:plan.gun,guard:plan.guard,complete,
    fire:extra.some(e=>e.stage==='tandemFire'),counter:extra.some(e=>e.stage==='tandemCounter'),attacks}
}

export function inspect(a,b,seat){
  assert.equal(a.terrain,b.terrain)
  assert.equal(a.combat,b.combat)
  assert.ok(!a.events.some(secondary))
  let last=-1
  for(const e of b.events){
    assert.ok(e.offset>last)
    assert.deepEqual(b.trace[e.offset],[seat,e.round,e.action])
    last=e.offset
  }
  const attempts=[]
  for(const events of Map.groupBy(b.events,e=>e.round).values()){
    const start=events.findIndex(secondary)
    if(start<0)continue
    assert.equal(events[start].stage,'tandemRear')
    attempts.push(placement(events,start,b.trace,seat))
  }
  const change=branch([a,b],seat)
  assert.equal(!!change,a.hash!==b.hash)
  if(!attempts.length){
    assert.deepEqual(a,b,'No second-line action permits no change')
  }else{
    const {offset}=attempts[0]
    assert.deepEqual(a.trace.slice(0,offset),b.trace.slice(0,offset))
    assert.deepEqual(a.events.filter(e=>e.offset<offset),b.events.filter(e=>e.offset<offset))
  }
  return {attempts,change}
}

export function describe(rows){
  const attempts=rows.flatMap(t=>t.attempts),complete=attempts.filter(p=>p.complete)
  const active=rows.filter(t=>t.attempts.length)
  const changed=rows.filter(t=>t.change)
  const both=p=>[p.gun,p.guard].every(id=>p.attacks.some(a=>a.id===id))
  const fired=count(complete,p=>p.fire||p.counter)
  return {seats:rows.length,active:active.length,untouched:rows.length-active.length,
    unchanged:rows.length-changed.length,activeUnchanged:active.length-changed.length,changed:changed.length,
    completedSeats:count(active,t=>t.attempts.some(p=>p.complete)),
    directedAttackSeats:count(active,t=>t.attempts.some(p=>p.fire||p.counter)),
    attempts:attempts.length,completed:complete.length,interrupted:attempts.length-complete.length,
    completion:ratio(complete.length,attempts.length),
    directed:{rear:count(complete,p=>p.fire),guard:count(complete,p=>p.counter),
      both:count(complete,p=>p.fire&&p.counter),either:fired,rate:ratio(fired,complete.length)},
    sameTurn:{either:count(complete,p=>p.attacks.length),both:count(complete,both)},
    gained:changed.filter(t=>!t.results.first.win&&t.results.tandem.win).map(t=>t.id),
    lost:changed.filter(t=>t.results.first.win&&!t.results.tandem.win).map(t=>t.id)}
}

export function compare(rows){
  const live=report(rows,['shared','first','tandem']),offline=pairs(rows,['first','tandem'])
  const execution=describe(rows),diff=live.all.pairs.tandemVsFirst
  for(const k of ['gained','lost'])assert.equal(execution[k].length,diff[k])
  assert.equal(execution.changed,diff.changed)
  return {live,offline,execution}
}

function group(index,refs,controls){
  const name='dev-'+index
  const a=first.readTrial(name,'first'),b=tandem.readTrial(name,'tandem')
  assert.deepEqual({...a.plan,mode:'tandem',revision:b.plan.revision},b.plan)
  assert.equal(a.plan.source,refs.book)
  assert.equal(a.plan.policy,refs.games.policy)
  assert.equal(digest(a.summary),refs.games.first)
  assert.equal(controls.length,108)
  const rows=controls.map((t,j)=>{
    const x=first.unpack(a.jobs[j]),y=tandem.unpack(b.jobs[j])
    assert.equal(t.group,name)
    assert.deepEqual(x.row,a.rows[j])
    assert.deepEqual(y.row,b.rows[j])
    assert.deepEqual(x.row.results.trial,t.results.first)
    assert.equal(x.row.link,t.links.first)
    for(const r of [x.row,y.row]){
      assert.deepEqual([r.j,r.id,r.i,r.seat,r.players,r.terrain],[j,name+'-'+t.i,t.i,t.seat,t.players,t.terrain])
      assert.deepEqual(r.results.control,t.results.shared)
    }
    const {i,seat,players,terrain}=t
    const details=inspect(x.data,y.data,seat)
    return {id:i+'/'+seat,group:name,i,seat,players,terrain,...details,
      links:{control:t.links.control,first:x.row.link,tandem:y.row.link},
      results:{shared:t.results.shared,first:t.results.first,tandem:y.row.results.trial}}
  })
  const stats=compare(rows)
  assert.equal(stats.execution.attempts,b.summary.stages.tandemRear??0)
  assert.equal(stats.execution.completed,b.summary.stages.tandemGuard??0)
  assert.equal(stats.execution.directed.rear,b.summary.stages.tandemFire??0)
  assert.equal(stats.execution.directed.guard,b.summary.stages.tandemCounter??0)
  return {rows,stats,source:{first:refs.games.first,tandem:digest(b.summary)}}
}

export function review({verify=false}={}){
  const load=k=>read(join(march,'evaluation',reference,k+'.json'))
  const base=load('plan'),summary=load('summary'),controls=load('rows')
  assert.equal(digest(base),reference)
  assert.equal(digest(summary),anchor)
  assert.equal(summary.plan,reference)
  assert.equal(digest(controls),summary.hash)
  assert.deepEqual(base.fresh,[17,18])
  assert.equal(controls.length,216)
  const used=new Set(frozen().plan.terrains)
  const sources={},groups={},rows=[]
  for(const i of base.fresh){
    const name='dev-'+i,subset=controls.filter(t=>t.group===name)
    checkMaps(i,subset,used)
    const result=group(i,base.sources[name],subset)
    sources[name]=result.source
    groups[name]=result.stats
    rows.push(...result.rows)
  }
  const plan={revision,reference,anchor,sources,
    method:'Live uses all matched seats. Offline compares shared+first vs shared+tandem after both games finish. An attempt starts on tandemRear and completes on tandemGuard. Directed counts the explicit second-line ordinary attack orders, not hits. SameTurn also includes subsequent ordinary attacks by these two units before handoff. Untouched has no second-line order and is identical throughout.'}
  const key=digest(plan),folder=join(tandem.dir,'review',key)
  const result={plan:key,hash:digest(rows),...compare(rows),groups}
  for(const k of ['shared','first'])assert.deepEqual(result.live.all.arms[k],summary.live.all.arms[k])
  assert.deepEqual(result.offline.costs.first,summary.offline.costs.first)
  write(folder,'plan',plan,verify)
  write(folder,'rows',rows,verify)
  write(folder,'summary',result,verify)
  return {folder,rows,summary:result}
}
if(import.meta.main){
  const {folder,summary:s}=review(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log(folder)
  console.log(JSON.stringify({live:s.live.all,offline:s.offline.stats.all,costs:s.offline.costs,execution:s.execution}))
}
