// Read-only replay of the four training blocks of the forced-alert arm.
// A screen check occurs at the next command boundary only for an emitted
// attack in the takeover turn. Ordinary fallback attacks do not set fired.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {landings,begin} from './mistvale-evolution-contact-field.mjs'
import {group,plans,exposure} from './mistvale-evolution-maneuver-policy.mjs'
import {screenAfter} from './mistvale-evolution-council-policy.mjs'
import {setup,ledger,inspect} from './mistvale-evolution-council-response.mjs'
import {input} from './mistvale-evolution-council-games.mjs'

const source='f68149fb289e3459e2f6b439fdb1ddd21d0979b2f17399e5e40b455e346ae7b6'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',
  ...['council-policy','council-response','council-games','maneuver-policy','known-forts',
    'runtime','contact-field','rescue'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const key=digest([source,revision])
const dir=join(root,'training/mistvale/evolution/council-screen',key)
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const counts=(a,f)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,x])=>[k,x.length]))
const at=(s,id)=>s.units.find(t=>t.id===id&&t.hp>0)
const point=u=>[u.x,u.y,u.z??0]
const formed=(M,u)=>['line','armor'].includes(M.formation(u))

// Exact public inequalities from screenAfter. Retain the failed gates
// separately instead of inferring an opportunity from the lack of action.
export function breakdown(M,view,id,held){
  const answer=screenAfter(M,view,id,held)
  const team=group(M,view,plans.volley)
  const out={answer:answer??null,id}
  function reject(reason){assert.equal(answer,undefined);return {...out,reason}}
  if(!team)return reject('no-team')
  const {s,chief,roles,own,foes}=team,d=M.distance
  const target=own.find(t=>t.id===id)
  if(!target)return reject('no-recipient')
  out.target=point(target)
  out.role=roles.find(t=>t.u.id===id).role
  out.front=formed(M,target)
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(tile,x)=>M.explored(s,{x,y,z:0})?tile:'m')):tiles
  const eligible=({u,r})=>r.attacks.some(a=>!a.magic&&a.reach>=2)
  const potential=foes.filter(eligible)
  const range=({u,r})=>{
    const gap=d(u,target)
    return gap>=2&&r.attacks.some(a=>!a.magic&&a.reach>=gap)
  }
  const inRange=potential.filter(range)
  const visible=inRange.filter(t=>M.sight(s,t.u,target,mask))
  const open=visible.filter(t=>!own.some(u=>M.canScreen(t.u,target,u)))
  const guards=roles.filter(t=>t.role==='screen'&&t.u.id!==id)
  const mobile=guards.filter(t=>!t.u.acted&&t.u.mp>0)
  const available=mobile.filter(t=>!held.some(r=>r.id===t.u.id))
  const close=available.filter(t=>d(t.u,target)<=t.u.mp+1)
  const free=close.filter(t=>!foes.some(a=>M.canScreen(a.u,chief,t.u)))
  const adjacent=free.flatMap(({u})=>landings(M,s,u.id,{root:true})
    .filter(p=>!p.hold&&!p.special&&!p.z&&d(p,target)===1)
    .map(p=>({u,p,guard:{...u,x:p.x,y:p.y,z:0}})))
  const directions=[]
  for(const {u,p,guard} of adjacent){
    const blocked=open.filter(a=>M.canScreen(a.u,target,guard))
    if(!blocked.length)continue
    const risk=Math.max(0,exposure(M,team,p)-exposure(M,team,u))
    const score=sum(blocked,t=>t.power)+.3*M.groundPower(guard,tiles[p.y][p.x])-.5*risk-.3*p.cost
    directions.push({id:u.id,at:point(guard),score,enemy:blocked.map(t=>t.u.id)})
  }
  Object.assign(out,{foes:foes.length,physical:potential.length,range:inRange.length,
    visible:visible.length,protected:visible.length-open.length,open:open.length,
    enemy:foes.map(({u})=>({id:u.id,at:point(u),direct:visible.some(t=>t.u.id===u.id)})),
    screens:guards.length,mobile:mobile.length,available:available.length,close:close.length,free:free.length,
    adjacent:adjacent.map(({u,guard})=>({id:u.id,at:point(guard)})),directions})
  // Secondary diagnostic only. Test known legal next-turn firing squares
  // on each projected side separately. No hidden units or new orders.
  const projections=new Map(),extended=new Set(),possible=new Set()
  if(!out.front)for(const {u,r} of potential){
    if(d(u,target)>r.mp+r.reach)continue
    if(!projections.has(u.side))projections.set(u.side,begin(M,s,u.side,s.round))
    const board=projections.get(u.side)
    for(const p of landings(M,board,u.id)){
      if(p.hold||p.special||p.z)continue
      const moved={...u,x:p.x,y:p.y,z:0}
      if(!range({u:moved,r})||!M.sight(s,moved,target,mask))continue
      if(own.some(t=>M.canScreen(moved,target,t)))continue
      extended.add(u.id)
      if(adjacent.some(({guard})=>M.canScreen(moved,target,guard)))possible.add(u.id)
    }
  }
  out.afterMove=[...extended]
  out.afterMoveCovered=[...possible]
  if(out.front)return reject('already-front')
  if(!potential.length)return reject('no-physical-shooter')
  if(!inRange.length)return reject('out-of-range')
  if(!visible.length)return reject('occluded')
  if(!open.length)return reject('already-screened')
  if(!guards.length)return reject('no-screen')
  if(!mobile.length)return reject('spent')
  if(!available.length)return reject('held')
  if(!close.length)return reject('too-far')
  if(!free.length)return reject('protecting-chief')
  if(!adjacent.length)return reject('no-adjacent-landing')
  if(!directions.length)return reject('wrong-facing')
  const [best]=directions.sort((a,b)=>b.score-a.score)
  if(best.score<=0)return reject('negative-value')
  assert.deepEqual([answer.action.id,point(answer.action),answer.score],[best.id,best.at,best.score])
  return {...out,reason:'guard'}
}

function reply(M,s,seat,k,a,offset){
  if(k===seat||a.kind!=='attack')return
  const to=at(s,a.target),from=at(s,a.id)
  if(!to||!from||to.side<=0||to.side>=s.gold.length||(k+to.side)%s.gold.length!==seat)return
  if(M.distance(from,to)<2)return
  const odds=M.preview(s,a.id,a.target,a.attack)
  assert.ok(odds)
  if(odds.attacker.magic)return
  const protectedBy=s.units.filter(u=>M.canScreen(from,to,u)).map(t=>t.id)
  const screen=odds.attacker.tactics.filter(t=>t.label.en==='Screen')
  assert.equal(screen.length,Number(protectedBy.length>0))
  return {offset,actor:k,id:a.id,target:a.target,from:point(from),to:point(to),protectedBy}
}
export function replay(M,proof,data,pivot){
  const {row:{config,seat}}=proof,{round}=pivot
  assert.equal(traceHash(data.trace),data.hash)
  const game=open(config),s=game.s
  const events=new Map(data.events.map(e=>[e.offset,e]))
  const held=[],shots=[],replies=[]
  let remnant=false,guarded=false,attacks=0,skills=0
  try{
    assert.equal(s.rng=s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    for(const [offset,[actor,r,a]] of data.trace.entries()){
      assert.equal(actor,game.side)
      assert.equal(r,s.round)
      assert.equal(s.phase,'playing')
      if(r>round+Number(actor<seat))break
      if(!remnant&&!s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true
        game.remnantTurns[actor]++
      }
      const e=events.get(offset)
      if(r===round&&e&&(e.stage==='deploy'||e.stage==='guard'))held.push({round:r,id:a.id})
      if(offset>=pivot.offset&&actor===seat&&r===round){
        attacks+=Number(a.kind==='attack')
        skills+=Number(a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')
      }
      if(offset>pivot.offset){
        const t=reply(M,s,seat,actor,a,offset)
        if(t)replies.push(t)
      }
      game.act(a)
      if(a.kind==='end'||actor!==game.side)remnant=false
      if(!e||r!==round||offset<pivot.offset||a.kind!=='attack')continue
      assert.equal(actor,seat)
      assert.deepEqual(e.action,a)
      const shot={offset,round,stage:e.stage,assigned:e.role,held:held.map(t=>t.id),id:a.id}
      const next=data.trace[offset+1]
      if(guarded)shot.reason='used'
      else if(next?.[0]!==seat||next[1]!==round)shot.reason='no-next-command'
      else{
        const view=game.view()
        view.config.seed=0
        const detail=breakdown(M,view,a.id,held)
        Object.assign(shot,detail)
        const issued=events.get(offset+1)
        if(detail.answer){
          assert.deepEqual(issued,{offset:offset+1,round,...detail.answer})
          guarded=true
        }else assert.notEqual(issued?.stage,'guard')
      }
      shots.push(shot)
    }
    assert.equal(sum(data.events,t=>t.stage==='guard'),Number(guarded))
    const actual=replies.flatMap(r=>{
      const shot=shots.find(t=>t.id===r.target)
      if(!shot)return []
      const seen=shot.enemy?.find(t=>t.id===r.id)
      return [{...r,previousShot:shot.offset,visible:!!seen,direct:!!seen?.direct,
        moved:!!seen&&digest(seen.at)!==digest(r.from),
        targetMoved:!!shot.target&&digest(shot.target)!==digest(r.to),
        projected:!!shot.afterMove?.includes(r.id)}]
    })
    return {round,offset:pivot.offset,attacks,skills,shots,replies,actual}
  }finally{game.dispose()}
}
function record(M,task,get){
  const {t,key,file}=task
  const {parent,decisions,data,link}=packed(file)
  assert.equal(link,digest([key,parent,decisions,data]))
  assert.equal(decisions.length===2,!!data)
  const root={index:t.index,i:t.i,seat:t.seat,link,offered:decisions.length>0}
  if(!data)return root
  const source=get(t)
  const check=inspect(task,source)
  assert.equal(check.link,link)
  assert.ok(decisions.every(d=>d.accepted))
  const action=replay(M,source.proof,data,decisions[1])
  assert.equal(check.guards,sum(action.shots,t=>t.reason==='guard'))
  return {...root,changed:check.changed,action}
}
function totals(shots){
  const n=f=>sum(shots,f)
  return {n:shots.length,physical:n(t=>t.physical>0),inRange:n(t=>t.range>0),
    direct:n(t=>t.visible>0),rays:n(t=>t.visible??0),protected:n(t=>t.protected>0),
    protectedRays:n(t=>t.protected??0),open:n(t=>t.open>0),screen:n(t=>t.screens>0),
    mobile:n(t=>t.mobile>0),available:n(t=>t.available>0),close:n(t=>t.close>0),free:n(t=>t.free>0),
    adjacent:n(t=>!!t.adjacent?.length),directAndMobile:n(t=>t.open>0&&t.available>0),
    directAndAdjacent:n(t=>t.open>0&&!!t.adjacent?.length),aligned:n(t=>!!t.directions?.length),
    projected:n(t=>!!t.afterMove?.length),projectedWithCover:n(t=>!!t.afterMoveCovered?.length),
    guard:n(t=>t.reason==='guard')}
}
export function stats(records){
  const rows=records.filter(t=>t.action)
  const all=rows.flatMap(t=>t.action.shots),raw=rows.flatMap(t=>t.action.replies)
  const checked=all.filter(t=>'answer' in t)
  const actual=rows.flatMap(t=>t.action.actual)
  const rear=checked.filter(t=>t.front===false)
  const exposed=rear.filter(t=>t.open>0)
  return {seats:records.length,adopted:sum(records,t=>t.offered),takeover:rows.length,
    changed:sum(rows,t=>t.changed),withShot:sum(rows,t=>t.action.shots.length>0),
    totalAttacks:sum(rows,t=>t.action.attacks),attackSkills:sum(rows,t=>t.action.skills),
    controlled:all.length,role:counts(all,t=>t.assigned),reasons:counts(all,t=>t.reason),
    checked:totals(checked),rear:totals(rear),exposedRear:totals(exposed),
    physicalReplies:raw.length,toControlled:actual.length,alreadyBlocked:sum(actual,t=>t.protectedBy.length>0),
    shooterVisible:sum(actual,t=>t.visible),wasDirect:sum(actual,t=>t.direct),
    shooterMoved:sum(actual,t=>t.moved),targetMoved:sum(actual,t=>t.targetMoved),
    foreseeable:sum(actual,t=>t.projected)}
}

export function run({partial=false,verify=false}={}){
  const db=setup([4,5,6,7])
  assert.equal(db.key,source)
  assert.deepEqual(read(join(db.dir,'plan.json')),db.plan)
  assert.equal(db.tasks.length,432)
  const sealed=existsSync(join(db.dir,'summary.json'))
  assert.ok(partial||sealed,'Use --partial until the 432-seat panel has been sealed')
  const panel=sealed?ledger(db):null
  const tasks=db.tasks.filter(t=>existsSync(t.file))
  const locked=verify||existsSync(join(dir,'summary.json'))
  const M=runtime(),undo=installKnownForts(M),get=input()
  try{
    const records=tasks.map(({file,t,...rest})=>{
      const name=t.i+'-'+t.seat,job=join(dir,'seats',name+'.json')
      if(!verify&&existsSync(job)){
        const receipt=read(job)
        assert.equal(receipt.hash,digest(receipt.record))
        assert.equal(receipt.record.link,packed(file).link)
        assert.deepEqual([receipt.record.index,receipt.record.i,receipt.record.seat],[t.index,t.i,t.seat])
        return receipt.record
      }
      const item=record(M,{file,t,...rest},get)
      write(join(dir,'seats'),name,{record:item,hash:digest(item)},locked)
      return item
    })
    const all=stats(records)
    const summary={source,key,revision,partial:!sealed,hash:digest(records),
      parent:panel?digest(panel.summary):null,all,
      blocks:Object.fromEntries([...Map.groupBy(records,t=>t.index)].map(([k,a])=>[k,stats(a)]))}
    if(sealed){
      assert.equal(all.seats,432)
      assert.equal(all.takeover,panel.summary.trigger)
      assert.equal(all.checked.guard,panel.summary.guards)
      assert.equal(all.changed,panel.summary.changed)
      // ledger().rows is a join on staged seats and carries their old
      // link. Check both the new link in the raw response ledger and its parent.
      const responses=read(join(db.dir,'rows.json'))
      assert.equal(digest(responses),panel.summary.hash)
      for(const [j,r] of records.entries()){
        assert.equal(r.link,responses[j].link)
        assert.equal(responses[j].parent,panel.rows[j].link)
        assert.equal(!!r.action,panel.rows[j].decisions.length===2)
      }
      write(dir,'rows',records,locked)
      write(dir,'summary',summary,locked)
    }else write(join(dir,'interim'),summary.hash,summary,locked)
    console.log(JSON.stringify({dir,partial:!sealed,all}))
    return summary
  }finally{undo()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},partial:{type:'boolean'}}}).values)
