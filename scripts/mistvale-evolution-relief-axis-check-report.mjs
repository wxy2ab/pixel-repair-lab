// Join the corrected terminal games only after the entire training block
// is committed. Recreate both chronological learners from an empty state.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,load,arms} from './mistvale-evolution-relief-axis-check.mjs'
import {rank,fit,report as scores} from './mistvale-evolution-relief-compare.mjs'
import {farthest,stats} from './mistvale-evolution-relief-audit.mjs'
import {replay} from './mistvale-evolution-relief-reaction.mjs'
import {target} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {within} from './mistvale-evolution-tempo-direction.mjs'

const revision=version([import.meta.url,...['relief-axis-check','relief-audit','relief-compare',
  'relief-reaction','maneuver-intent-fit','tempo-direction'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const labels=['pressure','flank']
const get=(p,id)=>read(join(p,id+'.json'))
const count=(a,f)=>a.filter(f).length
const fold=f=>Object.fromEntries(arms.map(k=>[k,f(k)]))
const ends=f=>Object.fromEntries(labels.map(k=>[k,f(k)]))
const key='a74774885059a424e843fcaf22998b5e02e5be32ff41a2572dc59444dc39daf8'
const prev=join(root,'training/mistvale/evolution/relief/audit',key)
export function measured(seat,players,round,bids,turns,shots){
  const offset=turns.find(t=>t.actor===seat&&t.round===round)?.offset
  assert.ok(Number.isSafeInteger(offset))
  const ours=shots.filter(t=>t.actor===seat&&t.offset>=offset)
  const chief=ours.filter(t=>t.leader)
  const responses=ends(k=>{
    const side=(k==='pressure'?bids[0]:bids.at(-1)).side
    const actor=(seat+side)%players
    const window=t=>t.actor===actor&&t.offset>=offset&&within(seat,actor,t.round,round)
    const turnsSeen=turns.filter(window).length
    const hits=shots.filter(window)
    const label=target(hits,seat,actor,offset,round)
    return {actor,label,turnsSeen,attacks:hits.length,attackingUs:hits.filter(t=>t.defender===seat).length}
  })
  return {offset,responses,firstShot:ours[0]??null,firstLord:chief[0]??null,
    targets:[...new Set(ours.map(t=>t.defender))],lords:[...new Set(chief.map(t=>t.defender))]}
}
export function classification(items){
  const active=items.filter(t=>t.bids)
  const identical=(a,b)=>a.hash===b.hash
  const summary=rows=>({n:rows.length,won:fold(k=>count(rows,t=>t[k].win)),far:count(rows,t=>t.far.win),
    sameFar:count(rows,t=>identical(t.flank,t.far)),sameBudget:count(rows,t=>identical(t.flank,t.budget)),
    quiet:count(rows,t=>t.observed.budget.flank==='quiet'),
    quietToPress:count(rows,t=>t.observed.budget.flank==='quiet'&&t.observed.flank.flank==='press'),
    gain:count(rows,t=>t.flank.win&&!t.budget.win),loss:count(rows,t=>!t.flank.win&&t.budget.win),
    gainFar:rows.filter(t=>t.flank.win&&!t.far.win).map(t=>t.id),lossFar:rows.filter(t=>!t.flank.win&&t.far.win).map(t=>t.id)})
  const cases=active.flatMap(t=>labels.flatMap(k=>Object.values(t.details[k].responses)))
  const actual=ends(k=>{
    const records=active.map(t=>({...t.details[k],chosen:t.details[k].responses[k].actor}))
    return {firstShot:count(records,t=>t.firstShot),firstChosen:count(records,t=>t.firstShot?.defender===t.chosen),
      everChosen:count(records,t=>t.targets.includes(t.chosen)),firstLord:count(records,t=>t.firstLord),
      firstLordChosen:count(records,t=>t.firstLord?.defender===t.chosen),
      everLordChosen:count(records,t=>t.lords.includes(t.chosen))}
  })
  return {active:summary(active),altered:summary(active.filter(t=>!identical(t.flank,t.budget))),
    differFar:summary(active.filter(t=>!identical(t.flank,t.far))),actual,
    windows:cases.length,partial:count(cases,t=>t.turnsSeen<4),noTurn:count(cases,t=>!t.turnsSeen),
    quiet:count(cases,t=>t.label==='quiet'),quietWithShot:count(cases,t=>t.label==='quiet'&&t.attacks>0)}
}
export function run(verify=false){
  const db=setup(),source=get(db.dir,'summary'),index=get(db.dir,'index')
  assert.equal(digest(get(db.dir,'plan')),db.key)
  assert.equal(source.key,db.key)
  assert.equal(source.hash,digest(index))
  assert.equal(index.length,db.jobs.length*arms.length)
  const files=new Map(index.map(t=>[t.id+'/'+t.k,t.hash]))
  assert.equal(files.size,index.length)
  const old=get(prev,'rows'),before=get(prev,'summary')
  assert.equal(digest(get(prev,'plan')),key)
  assert.equal(before.key,key)
  assert.equal(before.hash,digest(old))
  assert.deepEqual(old.map(t=>t.id),db.jobs.map(t=>t.id))
  const details=[],online=[]
  let state={}
  for(const jobs of Map.groupBy(db.jobs,t=>t.job.terrain).values()){
    const block=[]
    for(const {job,id,t} of jobs){
      const {terrain,players,seat}=job,prior=old.find(t=>t.id===id)
      assert.equal(terrain,prior.terrain)
      const search=rank(state,players,true),live=rank(state,players,false)
      const records=fold(k=>{
        const data=load(db,id,k)
        assert.equal(files.get(id+'/'+k),digest(data.report))
        assert.deepEqual(prior[k],data.report.old)
        return data
      })
      const choice=k=>records[k].game.log.find(e=>e.assignment!=null)
      const a=choice('pressure'),b=choice('flank')
      assert.equal(a?.round,b?.round)
      assert.deepEqual(a?.bids,b?.bids)
      assert.deepEqual(a?.bids,prior.bids)
      assert.equal(a?.round,prior.round)
      const pair={id,terrain,players,live,search,...fold(k=>({score:records[k].report.score,assignment:choice(k)?.assignment??null}))}
      block.push(pair)
      const row={id,terrain,players,...fold(k=>pair[k].score),learned:pair[live].score}
      if(!a){
        for(const k of labels)assert.deepEqual(row[k],row.budget)
        details.push({...row,far:row.budget})
        continue
      }
      const {round,bids}=a
      assert.equal(a.assignment,bids[0].side)
      assert.equal(b.assignment,bids.at(-1).side)
      const audit=fold(k=>{
        const {turns,shots}=records[k].report
        return measured(seat,players,round,bids,turns,shots)
      })
      const prefix=k=>records[k].game.data.trace.slice(0,audit[k].offset)
      for(const k of labels)assert.deepEqual(prefix(k),prefix('budget'))
      const observed=fold(k=>ends(m=>audit[k].responses[m].label))
      for(const k of arms)if(!records[k].report.change)assert.deepEqual(observed[k],prior.observed[k])
      const far=labels.find(k=>choice(k).assignment===farthest(bids).side)
      assert.ok(far,'An unmatched distance control requires a separate game')
      assert.equal(prior.same,far)
      details.push({...row,round,bids,details:audit,prefix:digest(prefix('budget')),observed,far:row[far],same:far})
    }
    state=fit(state,block)
    online.push(...block)
  }
  const results=stats(details),reaction=replay(details),priorReaction=replay(old)
  const changes=details.filter((t,i)=>!isDeepStrictEqual(t.observed,old[i].observed)).map(t=>t.id)
  const plan={revision,source:digest(source),baseline:digest(before),prior:key,training:true}
  const stamp=digest(plan),dir=join(db.dir,'report',stamp)
  const summary={key:stamp,hash:digest(details),index:digest(online),reaction:digest(reaction),
    assignment:results,compare:scores(online),memory:state,current:reaction.summary,old:priorReaction.summary,
    changes,diagnostic:classification(details)}
  const locked=verify||existsSync(join(dir,'summary.json'))
  for(const [k,v] of Object.entries({plan,rows:details,online,reaction,summary}))write(dir,k,v,locked)
  console.log(JSON.stringify({dir,results,changed:changes,scores:summary.compare,report:summary.current,diagnostic:summary.diagnostic}))
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
