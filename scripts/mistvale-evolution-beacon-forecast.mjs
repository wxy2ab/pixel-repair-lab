// Empirical sensitivity of the first incoming attack to a changed
// friendly formation. Forecast from the same public state for both arms.
// Results are diagnostic only, never supplied to either controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {home as campaign,original,setup} from './mistvale-evolution-compass-games.mjs'
import {location,sequence} from './mistvale-evolution-compass-muster-series.mjs'
import {files,folder,home,ledger,validate} from './mistvale-evolution-beacon-data.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',
  ...[...files,'beacon-data','rendezvous-labels'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const out=join(home,'forecast',revision)
export function impact(M,events,decision,seat,forecast){
  const {round,offset}=decision,{zone}=forecast
  const a=events.find(e=>e.offset>=offset&&e.defender===seat&&e.round-round-Number(e.actor<seat)<4)
  if(!a)return null
  const distance=p=>a.to.z?null:M.distance(p,a.to)
  return {step:1+a.round-round-Number(a.actor<seat),actor:a.actor,from:a.from,to:a.to,kind:a.kind,
    expected:a.actor===forecast.actor,home:distance(zone.home),fixed:distance(zone.fixed),meeting:distance(zone.meeting)}
}
export function compare(M,a,b){
  const both=!!a&&!!b,same=both&&a.actor===b.actor
  const distance=both&&a.to.z===b.to.z?M.distance(a.to,b.to):null
  const near=same&&distance!==null&&distance<=4
  const pair=same&&a.from.id===b.from.id&&a.to.id===b.to.id
  const exact=pair&&distance===0&&a.step===b.step&&a.kind===b.kind&&
    a.from.z===b.from.z&&M.distance(a.from,b.from)===0
  return {a,b,both,same,near,pair,exact,distance}
}
export function analyze(rows){
  const count=f=>rows.filter(f).length
  const incoming=k=>{
    const hits=rows.map(t=>t[k]).filter(Boolean)
    const coverage=Object.fromEntries(['home','fixed','meeting'].map(p=>{
      const distances=hits.map(t=>t[p]).filter(Number.isFinite).sort((a,b)=>a-b)
      return [p,{n:distances.length,within4:distances.filter(d=>d<=4).length,
        median:distances[Math.floor(distances.length/2)]??null}]
    }))
    return {n:hits.length,expected:hits.filter(t=>t.expected).length,coverage}
  }
  return {n:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,
    a:incoming('a'),b:incoming('b'),both:count(t=>t.both),same:count(t=>t.same),
    near:count(t=>t.near),pair:count(t=>t.pair),exact:count(t=>t.exact),
    gained:count(t=>t.delta>0),lost:count(t=>t.delta<0)}
}
export function measure(index,verify){
  const {rows:inputRows,seal,plan}=ledger(index),db=setup(index)
  const dir=join(out,String(index)),locked=verify||existsSync(join(dir,'summary.json'))
  const source=read(join(location,String(index),'summary.json'))
  assert.equal(digest(source),read(join(location,String(index),'seal.json')).key)
  assert.equal(source.source,plan.ledger)
  assert.equal(source.proof,plan.proof)
  assert.equal(plan.base,db.key)
  const spec={revision,index,seal,base:db.key,horizon:4,radius:4}
  write(dir,'plan',spec,locked)
  if(locked&&!verify){
    const score=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
    assert.equal(score.key,digest(spec))
    assert.equal(score.hash,digest(rows))
    return rows
  }
  const M=runtime(),get=input(),undo=installKnownForts(M)
  try{
    const rows=inputRows.flatMap((t,j)=>{
      if(!t.decision)return []
      const {i,seat,terrain,players,decision,base,alternative}=t
      const task=db.tasks[j],src=get(task.t),first=original(task,src)
      const file=join(campaign,'muster',source.key,'games',i+'-'+seat+'.json.gz')
      const {moves,data}=packed(file),{zone,side,role}=moves[0]
      assert.equal(src.proof.row.split,'search')
      assert.equal(first.hash,base.hash)
      assert.equal(data.hash,alternative.hash)
      validate(first,data,seat,decision)
      const actor=(seat+side)%players
      const attacks=[first,data].map(trace=>{
        const events=clashes(M,{proof:src.proof,base:{...trace,win:trace.result.winner===seat}})
        return impact(M,events,decision,seat,{zone,actor})
      })
      return [{index,i,seat,players,terrain,actor,zone,role,round:decision.round,
        delta:Number(alternative.win)-Number(base.win),...compare(M,...attacks)}]
    })
    const summary={key:digest(spec),hash:digest(rows),results:analyze(rows)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify({dir,index,n:rows.length}))
    return rows
  }finally{undo()}
}
export async function run({count=6,verify=false,follow=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=sequence.length)
  const rows=[],until=Date.now()+86400000
  for(const index of sequence.slice(0,count)){
    while(follow&&!existsSync(join(folder,String(index),'seal.json'))){
      assert.ok(Date.now()<until)
      await delay(30000)
    }
    rows.push(...measure(index,verify))
  }
  const stats=items=>({all:analyze(items),multi:analyze(items.filter(t=>t.players>2))})
  const summary={revision,count,hash:digest(rows),...stats(rows),
    first:stats(rows.filter(t=>sequence.indexOf(t.index)<3)),
    later:stats(rows.filter(t=>sequence.indexOf(t.index)>=3))}
  write(out,'total-'+count,summary,verify)
  console.log(JSON.stringify({out,all:summary.all,multi:summary.multi}))
  return summary
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},follow:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,count:Number(v.count??6)})
}
