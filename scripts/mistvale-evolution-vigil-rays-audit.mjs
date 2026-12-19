// Replay archived commands. All omniscient labels here are retrospective
// and unavailable to both sector and precontact players.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {readTrial,unpack} from './mistvale-evolution-vigil-rays-games.mjs'

const count=(xs,f)=>xs.filter(f).length
const hist=(xs,f)=>Object.fromEntries(Object.entries(Object.groupBy(xs,f)).map(([k,v])=>[k,v.length]))
const change=d=>d>0?'later':d<0?'earlier':'same'
const xy=p=>[p.x,p.y,p.z??0]
const marker=(r,k)=>r.m[k]?.clock??null
export function replay(M,job,data){
  const {seat,config}=job.proof.row,g=open(config),s=g.s
  try{
    assert.equal(s.rng=s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    const lord=s.units.find(t=>t.side===seat&&t.type==='leader').id
    const unit=id=>s.units.find(u=>u.id===id&&u.hp>0)
    const events=new Map(data.events.map(e=>[e.offset,e]))
    const seen=new Set(),hits=[],posts=[],m={}
    let clock=0,first=true,remnant=false,active=[],initial=0,info=g.result()
    for(const [offset,[actor,round,a]] of data.trace.entries()){
      assert.equal(g.side,actor)
      assert.equal(s.round,round)
      if(!seen.has(actor)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(actor)
      }
      if(!remnant&&!s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true
        g.remnantTurns[actor]++
      }
      if(first&&actor===seat){
        clock=round
        initial=info.losses[seat]
        active=[]
      }
      const e=events.get(offset)
      if(e?.stage==='earlyPost'){
        const assignment={clock,phase:e.x.phase,guard:a.id,target:e.x.target,lord:e.x.lord,shield:e.x.shield,ordered:xy(a)}
        posts.push(assignment)
        active.push(assignment)
      }
      if(actor===seat&&a.kind==='end')for(const assignment of active){
        const guard=unit(assignment.guard),target=unit(assignment.target)
        assignment.held=!!guard&&!M.distance(guard,{x:assignment.ordered[0],y:assignment.ordered[1],z:assignment.ordered[2]})
        assignment.adjacent=!!(guard&&target&&M.distance(guard,target)===1)
        assignment.ward=target?.order==='ward'
      }
      const at={clock,round,offset}
      const attack=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'
      const target=attack&&unit(a.target)
      const rival=target&&(target.side+actor)%config.races.length
      const involved=attack&&(actor===seat||rival===seat)
      if(involved)m.contact??={...at,initiated:actor===seat,losses:info.losses[seat]}
      let hit
      if(attack&&actor!==seat&&rival===seat&&(target.id===lord||active.some(t=>t.target===target.id))){
        const u=unit(a.id),gap=M.distance(u,target)
        const shot=a.kind==='attack'?M.preview(s,u.id,target.id,a.attack).attacker:null
        const eligible=!!shot&&!shot.magic&&gap>=2
        const adjacent=s.units.filter(v=>v.side===target.side&&v.hp>0&&M.distance(target,v)===1&&
          ['line','armor'].includes(M.formation(v)))
        const screens=eligible?adjacent.filter(v=>M.canScreen(u,target,v)).map(v=>v.id):[]
        if(shot)assert.equal(!!screens.length,shot.tactics.some(t=>t.label.en==='Screen'))
        hit={...at,actor,unit:u.type,from:xy(u),target:target.id,lord:target.id===lord,
          channel:!shot?'skill':shot.magic?'magic':gap===1?'adjacent':'physicalRanged',
          to:xy(target),hp:target.hp,ward:target.order==='ward',adjacent:adjacent.map(v=>v.id),
          screens,posts:active.filter(t=>t.target===target.id).map(t=>t.guard),chance:shot?.chance??null}
        hits.push(hit)
      }
      const alive=unit(lord)
      g.act(a)
      const next=g.result(),lost=next.losses[seat]-initial
      if(hit)hit.hpAfter=unit(hit.target)?.hp??0
      if(alive&&lost>=3)m.heavy??={...at,lost}
      if(alive&&!unit(lord))m.fall={...at,direct:!!hit?.lord}
      if(next.outAt[seat]!=null)m.out??=at
      if(clock===job.contact&&!m.atContactEnd&&actor===seat&&a.kind==='end')m.atContactEnd={...at,hp:next.lordHP[seat]}
      info=next
      first=a.kind==='end'||actor!==g.side
      if(first)remnant=false
    }
    assert.notEqual(s.phase,'playing')
    assert.deepEqual(info,data.result)
    return {m,hits,posts}
  }finally{g.dispose()}
}

export function stats(rows){
  function shift(name){
    return hist(rows,t=>{
      const now=marker(t.trial,name),was=marker(t.sector,name)
      return now==null||was==null?'unpaired':change(now-was)
    })
  }
  const posts=rows.flatMap(t=>t.trial.posts).filter(t=>t.held!=null)
  const watched=rows.flatMap(t=>t.trial.hits.filter(h=>h.posts.length))
  const lethal=rows.filter(t=>t.trial.m.fall?.direct).map(t=>t.trial.hits.find(h=>h.offset===t.trial.m.fall.offset))
  const first=rows.filter(t=>marker(t.base,'contact')===marker(t.base,'fall'))
  return {seats:rows.length,changedBeforeActualContact:count(rows,t=>t.change&&t.change.offset<t.trial.m.contact?.offset),
    priorOpeningLosses:first.map(t=>t.id),shiftFromSector:{contact:shift('contact'),heavy:shift('heavy'),fall:shift('fall'),out:shift('out')},
    postsAtOwnEnd:{total:posts.length,held:count(posts,p=>p.held),adjacent:count(posts,p=>p.adjacent),
      stillCoveringPosition:count(posts,p=>p.held&&p.adjacent),lord:count(posts,p=>p.lord)},
    immediateReplies:{targeted:watched.length,warded:count(watched,h=>h.ward),
      eligible:count(watched,h=>h.channel==='physicalRanged'),screenedByPost:count(watched,h=>h.posts.some(id=>h.screens.includes(id)))},
    lethal:{direct:lethal.length,warded:count(lethal,h=>h.ward),screened:count(lethal,h=>h.screens.length),channel:hist(lethal,h=>h.channel)}}
}
export function audit(verify=false){
  const db=readTrial(),prior=join(home,'vigil-losses',db.plan.source)
  const old=read(join(prior,'rows.json')),summary=read(join(prior,'summary.json'))
  assert.equal(summary.hash,digest(old))
  assert.equal(summary.key,db.plan.source)
  const previous=join(home,'vigil-precontact','1a1c15c1f94c9ad07636e25127ec81bc0545f6d9835cafa5aa54e5aab9a46fc8')
  const controls=read(join(previous,'rows.json'))
  assert.equal(digest(controls),read(join(previous,'summary.json')).hash)
  const plan={precontact:digest(controls),source:db.key,prior:summary.hash,games:db.summary.hash,
    revision:version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs'])}
  const key=digest(plan),folder=join(home,'vigil-rays-audit',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const urgent=t=>['1-92','1-119','2-76','4-81','6-39'].includes(t.id)
    const focus=[]
    const rows=db.jobs.toSorted((a,b)=>Number(urgent(b))-Number(urgent(a))).map(job=>{
      const j=job.j
      const {row,data}=unpack(job),control=old[j]
      assert.deepEqual(row,db.rows[j])
      assert.equal(control.id,job.id)
      assert.equal(control.sector.result.hash,row.results.control.hash)
      const trial=replay(M,job,data)
      assert.equal(controls[j].id,job.id)
      const record={j,id:job.id,outcomes:{precontact:controls[j].results.trial,rays:row.results.trial},change:row.change,sector:{m:control.sector.m},base:{m:control.base.m},trial}
      if(urgent(job)){
        focus.push(record)
        if(focus.length===5)console.log(JSON.stringify({priority:stats(focus)}))
      }
      return record
    }).sort((a,b)=>a.j-b.j)
    const results={key,hash:digest(rows),stats:stats(rows),priority:stats(focus),
      finalAdjustments:rows.flatMap(t=>t.trial.posts).filter(p=>p.phase==='final').length,
      pairedEarlierRivals:hist(rows,({outcomes:o})=>Math.sign(o.rays.ahead-o.precontact.ahead)),
      pairedOutWorld:hist(rows,({outcomes:o})=>o.rays.at!=null&&o.precontact.at!=null?Math.sign(o.rays.at-o.precontact.at):'unpaired'),
      definitions:{
      scope:'Original losses and paired ordinary sector commands are sealed controls. All new statistics use archived trial commands only.',
      timing:'One cycle runs from our first command until the next own turn. Missing paired events are unpaired. Heavy is at least three deaths in one cycle through own lord loss.',
      posts:'Only deployments with a recorded end command. Held means still on the original hex. Adjacent is relative to the assigned target at that end.',
      immediate:'Rival attacks or attacking skills directed at the assigned target after deployment and before the next own turn. One command may contain several strikes. Ward reports order state rather than an avoided hit.',
      lethal:'The direct command that removed a lord. Screen is checked against the combat preview. A change in survival time does not establish which order caused it.'
    }}
    write(folder,'plan',plan,verify)
    write(folder,'rows',rows,verify)
    write(folder,'summary',results,verify)
    console.log(folder)
    console.log(JSON.stringify(results.stats))
    return {rows,results}
  }finally{restore()}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
