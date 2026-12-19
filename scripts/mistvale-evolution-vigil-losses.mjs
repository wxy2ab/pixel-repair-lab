// Paired retrospective diagnostics on a sealed training remainder.
// Advance the engine with the commands already in each archive only.
import assert from 'node:assert/strict'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {trials} from './mistvale-evolution-vigil-sector-games.mjs'
import {movementTurn,warning,extended,mobility,repeat} from './mistvale-evolution-joint-mobility.mjs'
import {field} from './mistvale-evolution-vigil-field.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const receipt='9f484b76becd8b6903f449cd97bf5098fae9be7d0b4c9658de26ca973d3ed5e6'
const previousAudit='5b088c216ca486e66a4845a03faa8b18b580f474cdf49f0babccd58e8e74c462'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['joint-audit','joint-mobility','vigil-field','runtime','known-forts','fork-play']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const count=(xs,f)=>xs.filter(f).length
const ids=(xs,f)=>xs.filter(f).map(t=>t.id)
const hist=(xs,f)=>Object.fromEntries(Object.entries(Object.groupBy(xs,f)).map(([k,v])=>[k,v.length]))
const median=xs=>xs.length?xs.toSorted((a,b)=>a-b)[Math.floor((xs.length-1)/2)]:null
const position=u=>({id:u.id,type:u.type,x:u.x,y:u.y,z:u.z??0})
const after=(at,ref)=>at&&ref?at.clock-ref.clock:null
const compare=(a,b)=>a>b?'later':a<b?'earlier':'same'

export function inputs(){
  const {key,...body}=read(join(home,'recovery',receipt,'summary.json'))
  assert.equal(key,receipt)
  assert.equal(digest(body),key)
  const db=trials.readTrial('hard','vigil-sector')
  assert.deepEqual(body.ids,db.jobs.map(t=>t.id))
  const prior=join(home,'joint-audit',previousAudit)
  const old=read(join(prior,'rows.json')),summary=read(join(prior,'summary.json'))
  assert.equal(summary.key,previousAudit)
  assert.equal(summary.hash,digest(old))
  const jobs=db.jobs.filter(j=>body.remaining.includes(j.id)).map(job=>{
    const {row,data}=trials.unpack(job)
    assert.deepEqual(row,db.rows[job.j])
    const label=old.find(t=>t.id===job.id)
    assert.equal(label.source,job.base.hash)
    return {job,row,data,label}
  })
  assert.deepEqual(jobs.map(t=>t.job.id),body.remaining)
  assert.equal(jobs.length,46)
  assert.equal(new Set(jobs.map(t=>t.data.terrain)).size,jobs.length)
  const plan={receipt,revision,sector:db.summary.hash,prior:summary.hash,
    anchors:jobs.map(({job,row})=>[job.id,job.base.hash,row.link])}
  return {jobs,plan}
}

export function delta(base,data){
  const first=data.events[0]
  if(!first){
    assert.equal(data.hash,base.hash)
    assert.deepEqual(data.result,base.result)
    return {}
  }
  const offset=data.trace.findIndex((t,i)=>!isDeepStrictEqual(t,base.trace[i]))
  if(offset<0){
    assert.equal(data.hash,base.hash)
    return {first}
  }
  assert.ok(offset>=first.offset)
  return {first,offset}
}

function power(info,seat){
  const {hp,losses,survivors}=info
  return {hp:hp[seat],strongest:Math.max(...hp.filter((_,i)=>i!==seat)),
    losses:losses[seat],units:survivors[seat]}
}
function incoming(M,g,actor,target,a,log){
  const u=g.s.units.find(t=>t.id===a.id),gap=M.distance(u,target)
  const context=log.evidence(u),shot=a.kind==='attack'?M.preview(g.s,u.id,target.id,a.attack).attacker:null
  const eligible=!!shot&&!shot.magic&&gap>=2
  const guards=g.s.units.filter(t=>t.side===target.side&&t.hp>0&&M.distance(t,target)===1&&
    ['armor','line'].includes(M.formation(t)))
  const effective=eligible?guards.filter(v=>M.canScreen(u,target,v)):[]
  const reach=shot?M.stats(u).attacks[a.attack].reach:M.skills[a.skill].reach
  const move={...context,launchGap:M.distance(context.from,target),bound:(u.guard?0:M.stats(u).mp)+reach}
  return {actor,attacker:position(u),lord:position(target),hp:target.hp,gap,
    channel:!shot?'skill':shot.magic?'magic':gap<2?'adjacent':'physicalRanged',
    eligible,adjacent:guards.map(position),screens:effective.map(t=>t.id),
    damage:shot?.damage??null,strikes:shot?.strikes??null,tactics:shot?.tactics??[],
    refilled:mobility(move),extended:extended(move),repeat:repeat(move),
    launchGap:move.launchGap,bound:move.bound}
}
export function replay(M,job,data,changes={}){
  const {seat,config}=job.proof.row,{trace}=data
  const result=terminal(data,seat)
  assert.equal(result.win,false)
  const g=open(config),{s}=g
  try{
    assert.equal(s.rng=s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    const id=s.units.find(t=>t.side===seat&&t.type==='leader').id
    const chief=()=>s.units.find(t=>t.id===id&&t.hp>0)
    const m={},cycles=[],hits=[]
    let clock=0,first=true,remnant=false,log,info=g.result()
    const seen=new Set(),events=data.events??[]
    const escorts=events.find(t=>t.stage==='escort'),direction=events.find(t=>t.protection)
    for(const [offset,[actor,round,a]] of trace.entries()){
      assert.equal(s.phase,'playing')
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
      const lord=chief()
      if(first){
        log=movementTurn(s.units)
        if(actor===seat){
          clock=round
          if(lord){
            const v=g.view()
            v.config.seed=0
            const {legs,shrineLegs,guards,visible,near}=warning(M,v)
            const x=field(M,v)?.x
            const cycle={clock,round,offset,legs,shrineLegs,guards,visible,near,
              warning:x??null,hp:lord.hp,army:power(info,seat),lost:0}
            cycles.push(cycle)
            if(x)m.warning??={clock,offset,round}
          }
        }
      }
      const at={offset,clock,round,actor,kind:a.kind}
      const snapshot=()=>({...at,army:power(info,seat)})
      if(offset===changes.first?.offset)m.order={...snapshot(),stage:changes.first.stage}
      if(offset===escorts?.offset)m.escort=snapshot()
      if(offset===direction?.offset)m.direction=snapshot()
      if(offset===changes.offset){
        assert.equal(actor,seat)
        m.change={...snapshot(),before:job.base.trace[offset][2],after:a}
      }
      const offensive=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'
      const attacker=(offensive||a.kind==='move')&&s.units.find(t=>t.id===a.id)
      let hit
      if(offensive){
        const target=s.units.find(u=>u.id===a.target)
        const victim=(actor+target.side)%config.races.length
        if(actor===seat||victim===seat)m.contact??={...snapshot(),initiated:actor===seat}
        if(actor!==seat&&a.target===id){
          hit={...at,...incoming(M,g,actor,target,a,log)}
          hits.push(hit)
          m.target??=at
        }
      }
      if(offset>m.contact?.offset&&actor===seat&&lord&&a.kind!=='end')m.reply??=at
      if(attacker)log.record(attacker,a,offset)
      const resolve=log.before(s.units,a,offset)
      const hp=lord?.hp,eventsNow=g.act(a)
      resolve?.()
      const next=g.result(),lost=next.losses[seat]-info.losses[seat]
      if(hit)hit.hpAfter=next.lordHP[seat]
      if(lost>0){
        m.loss??=at
        const cycle=cycles.at(-1)
        if(lord&&cycle?.clock===clock){
          cycle.lost+=lost
          if(cycle.lost>=3)m.heavy??=at
        }
      }
      if(lord){
        if(lord.hp<hp)m.hurt??=at
        if(!chief()){
          const cause=hit?'direct':a.id===id?'selfOrCounter':a.kind==='end'?'between':'other'
          m.fall={...at,cause,hp,remaining:next.survivors[seat],confirmed:eventsNow.some(t=>t.kind==='death'&&t.id===id)}
        }
      }
      if(next.outAt[seat]!=null)m.out??=at
      info=next
      first=a.kind==='end'||actor!==g.side
      if(first)remnant=false
    }
    assert.notEqual(s.phase,'playing')
    assert.deepEqual(info,data.result)
    assert.equal(m.out?.round??null,info.outAt[seat])
    if(m.fall?.cause==='direct')assert.equal(m.fall.offset,hits.at(-1).offset)
    return {result,outAt:info.outAt[seat],alive:info.survivors[seat],leader:info.lordHP[seat],
      remnant:info.remnantTurns[seat],ahead:count(info.outAt,t=>t!=null&&
        (info.outAt[seat]==null||t<info.outAt[seat])),m,cycles,hits}
  }finally{g.dispose()}
}

const balance=t=>t.army.hp*2<t.army.strongest
const before=(t,ref)=>!!(t&&ref&&t.offset<ref.offset)
export function timing(t,ref){
  if(!t)return 'missing'
  if(!ref)return 'noReference'
  return before(t,ref)?'earlier':t.clock===ref.clock?'sameCycle':'later'
}
export function bucket(delta){
  if(delta==null)return 'unknown'
  if(delta<0)return 'before'
  if(delta<=2)return String(delta)
  if(delta<=5)return '3-5'
  if(delta<=10)return '6-10'
  return '11+'
}
const fatal=r=>r.m.fall?.cause==='direct'?r.hits.at(-1):null
function screen(hit){
  if(!hit)return 'other'
  if(!hit.eligible)return hit.channel
  return hit.screens.length?'screened':hit.adjacent.length?'wrongDirection':'noGuard'
}
export function summarize(rows,name){
  const list=rows.map(t=>({id:t.id,...t[name]}))
  const n=f=>count(list,f)
  const atContact=list.filter(r=>r.m.contact)
  const both=list.filter(r=>r.m.contact&&r.m.fall)
  const atChange=list.filter(r=>r.m.change),orders=list.filter(r=>r.m.order)
  const lag=(r,k)=>after(r.m[k],r.m.change)
  const control=arr=>({
    seats:arr.length,byFall:hist(arr,r=>bucket(lag(r,'fall'))),
    byOut:hist(arr,r=>bucket(lag(r,'out'))),
    medianUntilFall:median(arr.map(r=>lag(r,'fall')).filter(v=>v!=null)),
    medianUntilOut:median(arr.map(r=>lag(r,'out')).filter(v=>v!=null))
  })
  const eligible=list.filter(r=>fatal(r)?.eligible)
  const lostFirst=list.filter(r=>r.m.contact&&r.m.fall?.clock===r.m.contact.clock)
  return {seats:list.length,opponentWon:n(r=>r.result.winner!=null),timeout:n(r=>r.result.timeout),
    survived:n(r=>r.alive>0),lordSurvived:n(r=>r.leader>0),eliminated:n(r=>r.outAt!=null),
    remnantActed:n(r=>r.remnant>0),outAfterLord:hist(list,r=>bucket(after(r.m.out,r.m.fall))),
    medians:Object.fromEntries(['contact','heavy','order','change','target','fall','out'].map(k=>
      [k,median(list.flatMap(r=>r.m[k]?[r.m[k].clock]:[]))])),
    contact:{recorded:atContact.length,opponentFirst:count(atContact,r=>!r.m.contact.initiated),
      lossBefore:n(r=>before(r.m.loss,r.m.contact)),heavyBefore:n(r=>before(r.m.heavy,r.m.contact)),
      leaderBefore:n(r=>before(r.m.fall,r.m.contact)),outBefore:n(r=>before(r.m.out,r.m.contact)),
      lordHurtBefore:n(r=>before(r.m.hurt,r.m.contact)),belowHalfHP:count(atContact,r=>balance(r.m.contact)),
      heavyFirstCycle:n(r=>r.m.heavy&&r.m.heavy.clock===r.m.contact?.clock),
      fallDelay:hist(both,r=>bucket(after(r.m.fall,r.m.contact))),
      fallSameCycle:lostFirst.map(t=>t.id),noOrderBetweenFirstAndFall:ids(both,r=>!r.m.reply),
      noNewTurnAfterFirstTarget:n(r=>r.m.target&&r.m.fall?.clock===r.m.target.clock),
      noEarlierHPDrop:n(r=>r.m.hurt&&r.m.fall?.clock===r.m.hurt.clock)},
    orders:{count:orders.length,first:hist(orders,r=>r.m.order.stage),missing:ids(list,r=>!r.m.order),
      beforeContact:count(orders,r=>before(r.m.order,r.m.contact)),
      orderUnderHalf:count(orders,r=>balance(r.m.order)),
      byOut:hist(orders,r=>bucket(after(r.m.out,r.m.order))),
      escort:n(r=>r.m.escort),directional:n(r=>r.m.direction),
      firstWasAlreadyDefault:ids(orders,r=>r.m.order.offset!==r.m.change?.offset)},
    changes:{...control(atChange),contactTiming:hist(atChange,r=>timing(r.m.change,r.m.contact)),
      alreadyLost:count(atChange,r=>r.m.change.army.losses>0),
      alreadyHeavy:count(atChange,r=>before(r.m.heavy,r.m.change)),
      alreadyUnderHalf:count(atChange,r=>balance(r.m.change)),
      beforeContact:control(atChange.filter(r=>before(r.m.change,r.m.contact))),
      afterContact:control(atChange.filter(r=>before(r.m.contact,r.m.change))),
      throughTwo:ids(atChange,r=>lag(r,'out')!=null&&lag(r,'out')>=0&&lag(r,'out')<=2),
      exactByOut:hist(atChange,r=>lag(r,'out'))},
    fatal:{cause:hist(list,r=>r.m.fall?.cause??'none'),cover:hist(list,r=>screen(fatal(r))),
      eligible:eligible.length,refilled:n(r=>fatal(r)?.refilled),extended:n(r=>fatal(r)?.extended),
      repeat:n(r=>fatal(r)?.repeat),earlyWarningMissing:ids(list,r=>!r.m.warning),
      noOpeningEnemies:ids(list,r=>r.cycles.at(-1)?.visible===0),
      noOpeningWarning:ids(list,r=>!r.cycles.at(-1)?.warning),
      finalArmyUnderHalf:n(r=>r.cycles.length&&balance(r.cycles.at(-1))),
      heavyBefore:n(r=>before(r.m.heavy,r.m.fall)),
      heavyByPreviousCycle:n(r=>r.m.heavy&&r.m.heavy.clock<r.m.fall?.clock)}}
}
export function pair(rows){
  const dual=k=>hist(rows,t=>{
    const a=t.base.m[k],b=t.sector.m[k]
    return a&&b?compare(b.clock,a.clock):'unknown'
  })
  return {base:summarize(rows,'base'),sector:summarize(rows,'sector'),
    shifts:{first:dual('contact'),leader:dual('fall'),out:dual('out'),
      rank:hist(rows,t=>t.sector.ahead>t.base.ahead?'improved':t.sector.ahead<t.base.ahead?'worse':'same'),
      medianOutDelta:median(rows.flatMap(t=>t.sector.m.out&&t.base.m.out?[t.sector.m.out.clock-t.base.m.out.clock]:[]))}}
}
export function audit(verify=false){
  const {jobs,plan}=inputs(),key=digest(plan),dir=join(home,'vigil-losses',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=jobs.map(({job,data,label},i)=>{
      try{
        const base=replay(M,job,job.base),sector=replay(M,job,data,delta(job.base,data))
        for(const [k,j] of [['contact','first'],['fall','fall'],['target','target'],['loss','loss']]){
          assert.equal(base.m[k]?.offset,label.markers[j]?.offset)
          assert.equal(base.m[k]?.clock,label.markers[j]?.clock)
        }
        if((i+1)%10===0)console.log(i+1)
        const {seat,config}=job.proof.row
        return {id:job.id,seat,players:config.races.length,fog:config.fog,victory:config.victory,
          terrain:job.base.terrain,base,sector}
      }catch(e){console.error(job.id);throw e}
    })
    const stats=pair(rows)
    const groups=Object.fromEntries(['eliminate','leaders'].map(k=>[k,pair(rows.filter(t=>t.victory===k))]))
    const summary={key,hash:digest(rows),stats,groups,definitions:{
      scope:'Only the 46 remaining training failures from this receipt. No independent test or new policy decisions.',
      clock:'One opportunity starts at the first command of our turn and includes all rival replies up to our next turn. Zero is the same opportunity. Raw world rounds and command offsets are also saved.',
      contact:'First directed attack or offensive skill involving this seat, including misses. Not passive proximity, neutral or collateral effects. Earlier comparisons use strict command order, not world round.',
      collapse:'Record first loss, three or more unit deaths in an opportunity through lord death, actual lord disappearance, and seat elimination separately. A weak army is not a certain loss.',
      order:'First tagged intervention. Change is the first actual command unequal to control. Breakdowns after change exclude unchanged games. No new turn can still allow more orders within a turn.',
      rank:'Count rivals eliminated in a strictly earlier world round. Delaying a defeat need not improve rank.',
      exposure:'The fatal command only. Physical ranged attacks at gap >=2 can receive a screen. Adjacent armored or line defenders must also be one step nearer to the shooter.',
      mobility:'An observed item raised MP before the actor moved and attacked. Extended also exceeds nominal movement and reach. No claim that any item was necessary.',
      strength:'Compare total HP to half of the largest single opposing army at that instant. Omniscient hindsight only.',
      medians:'Lower middle value on recorded observations. Empty groups return null.'
    }}
    write(dir,'plan',plan,verify)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(dir)
    console.log(JSON.stringify(stats))
    return {rows,summary,dir}
  }finally{restore()}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
