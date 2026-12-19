// Describe only what the active side could have known before each
// actual move. Linking later shots to these snapshots is retrospective.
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
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {screenAfter} from './mistvale-evolution-council-policy.mjs'
import {group,plans} from './mistvale-evolution-maneuver-policy.mjs'
import {setup,inspect} from './mistvale-evolution-council-response.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
const source='f007a5fc18e4d729401c876db46854b50c043c4dd4d31e8a8a061f095877f1fe'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',
  ...['council-screen-spacing','council-policy','council-response','council-games','maneuver-policy',
    'known-forts','runtime','contact-field'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const key=digest([source,revision])
const base=join(root,'training/mistvale/evolution/council-screen')
const point=u=>[u.x,u.y,u.z??0]
const near=phase=>phase.shields.some(u=>u.free&&u.toActor<=0)
export function before(M,v,a,held){
  const team=group(M,v,plans.volley)
  if(!team)return
  const {s,roles,foes,own}=team
  const u=own.find(t=>t.id===a.id)
  if(!u)return
  const d=M.distance,map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(c,x)=>M.explored(s,{x,y,z:0})?c:'m')):tiles
  const shields=roles.filter(t=>t.role==='screen'&&!t.u.acted&&t.u.mp>0&&!held.includes(t.u.id))
  const canFollow=p=>shields.filter(({u})=>d(p,u)<=u.mp+1).map(t=>t.u.id)
  const shooters=foes.filter(t=>t.r.attacks.some(a=>!a.magic&&a.reach>=2))
  const direct=shooters.filter(({u,r})=>d(a,u)>=2&&r.attacks.some(t=>!t.magic&&t.reach>=d(a,u))&&
    M.sight(s,u,a,mask))
  return {id:a.id,from:point(u),to:point(a),distance:d(a,u),current:canFollow(u),after:canFollow(a),
    fog:!!s.fog,explored:!s.fog||M.explored(s,a),seen:foes.map(t=>t.u.id),
    shooters:shooters.map(t=>t.u.id),direct:direct.map(t=>t.u.id)}
}
// Enumerate every currently visible ordinary shot for this unit, before
// consulting the later order. A second, positional-only board tests legal
// guard destinations after the shooter moves. It predicts no kills, fog
// discovery, retreat, supplies or other units clearing the way.
export function options(M,v,id,held){
  const team=group(M,v,plans.volley)
  assert.ok(team)
  const {s,own,foes,chief,roles}=team,d=M.distance
  const actor=own.find(t=>t.id===id),r=M.stats(actor)
  const enemies=s.units.filter(t=>t.side>0&&t.hp>0&&(!s.fog||M.explored(s,t)))
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(c,x)=>M.explored(s,{x,y,z:0})?c:'m')):tiles
  const eligible=roles.filter(({u,role})=>role==='screen'&&u.id!==id&&u.mp&&!u.acted&&
    !held.includes(u.id)&&!foes.some(a=>M.canScreen(a.u,chief,u)))
  const positions=[]
  for(const p of landings(M,s,id,{root:true})){
    if(p.special||p.z)continue
    const board=place(s,id,p),at=board.units.find(t=>t.id===id)
    const attacks=[]
    for(const {u} of foes){
      if(d(at,u)>r.reach||!M.sight(board,at,u,mask))continue
      for(const attack of r.attacks.keys()){
        if(M.preview(board,id,u.id,attack))attacks.push({target:u.id,attack})
      }
    }
    if(!attacks.length)continue
    const rays=foes.filter(({u,r})=>d(u,at)>=2&&r.attacks.some(a=>!a.magic&&a.reach>=d(u,at))&&
      M.sight(board,u,at,mask))
    const open=rays.filter(({u})=>!own.some(t=>t.id!==id&&M.canScreen(u,at,t)))
    const guards=[]
    for(const {u} of eligible){
      if(d(u,at)>u.mp+1)continue
      for(const q of landings(M,board,u.id)){
        if(q.special||q.z||d(at,q)!==1)continue
        const guard={...u,x:q.x,y:q.y,z:0}
        guards.push({id:u.id,at:point(guard),hold:q.hold,
          blocked:open.filter(t=>M.canScreen(t.u,at,guard)).map(t=>t.u.id)})
      }
    }
    const chosen=screenAfter(M,board,id,held.map(id=>({id})))?.action??null
    if(chosen)assert.ok(guards.some(t=>t.id===chosen.id&&digest(t.at)===digest(point(chosen))&&t.blocked.length))
    positions.push({at:point(at),attacks,guards,chosen,direct:rays.length,open:open.length})
  }
  return {visible:enemies.map(t=>t.id),positions}
}
function replay(M,src,data,pivot,entries){
  const {seat}=src.proof.row
  const game=open(src.proof.row.config)
  const list=entries.map(entry=>({entry,moves:[]}))
  const events=new Map(data.events.map(t=>[t.offset,t])),held=[]
  let remnant=false
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    for(let j=0;j<pivot.offset;j++){
      const [k,r,a]=data.trace[j]
      assert.equal(game.side,k)
      assert.equal(game.s.round,r)
      if(!remnant&&!game.s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true
        game.remnantTurns[k]++
      }
      if(k===seat&&r===pivot.round){
        for(const {entry,moves} of list)if(a.kind==='move'&&entry.id===a.id){
          const v=game.view()
          v.config.seed=0
          const observed=before(M,v,a,held)
          assert.ok(observed)
          moves.push({...observed,...options(M,v,a.id,held),j,stage:events.get(j)?.stage??'fallback'})
        }
        if(events.get(j)?.stage==='deploy')held.push(a.id)
      }
      game.act(a)
      if(a.kind==='end'||k!==game.side)remnant=false
    }
    return list.map(({entry:t,moves})=>{
      if(moves.length)assert.deepEqual(moves.at(-1).to,t.pivot.actor)
      const {id,kind,target,attack}=data.trace[t.offset][2]
      assert.deepEqual([kind,id],['attack',t.id])
      const lost=near(t.turn)&&!near(t.pivot)
      const departure=moves.find(m=>m.current.length&&!m.after.length)
      return {i:t.i,seat,id:t.id,target,attack,offset:t.offset,pivot:pivot.offset,reason:t.reason,
        lost,moves,departure:departure?.j??null}
    })
  }finally{game.dispose()}
}

function aggregate(list){
  const n=f=>list.filter(f).length
  const events=list.filter(({m})=>m)
  const count=f=>events.filter(({m,t})=>f(m,t)).length
  const shots=predicate=>{
    const any=fn=>count((m,t)=>m.positions.some(p=>p.attacks.some(a=>predicate(t,a))&&fn(p,m)))
    return {attack:any(()=>true),adjacent:any(p=>p.guards.length),
      adjacentMove:any(p=>p.guards.some(g=>!g.hold)),covered:any(p=>p.open<p.direct),
      aligned:any(p=>p.guards.some(g=>g.blocked.length)),chosen:any(p=>p.chosen),
      noOpen:any(p=>!p.open),exactSquare:any((p,m)=>digest(p.at)===digest(m.to))}
  }
  return {n:list.length,observed:events.length,lost:n(({t})=>t.lost),
    fog:count(m=>m.fog),fallback:count(m=>m.stage==='fallback'),hasEnemy:count(m=>m.seen.length),
    hasShooter:count(m=>m.shooters.length),directAtDestination:count(m=>m.direct.length),
    sameTargetVisible:count((m,t)=>m.visible.includes(t.target)),sameReady:count((m,t)=>m.seen.includes(t.target)),
    same:shots((t,a)=>a.target===t.target&&a.attack===t.attack),
    switchAttack:shots((t,a)=>a.target===t.target),anyTarget:shots(()=>true)}
}
export function windows(rows){
  const entries=(filter,selector)=>rows.filter(filter).map(t=>({t,m:selector(t)}))
  const first=list=>[...Map.groupBy(list.filter(t=>t.m),t=>t.t.i+'-'+t.t.seat).values()]
    .map(a=>a.sort((l,r)=>l.m.j-r.m.j)[0])
  const firstMove=entries(()=>true,t=>t.moves[0])
  const departure=entries(()=>true,t=>t.moves.find(m=>m.j===t.departure))
  const data={firstMove,firstSeat:first(firstMove),departure,departureSeat:first(departure),
    far:entries(t=>t.reason==='too-far',t=>t.moves[0]),
    farDeparture:entries(t=>t.reason==='too-far',t=>t.moves.find(m=>m.j===t.departure))}
  for(const k of [3,4,5,6]){
    const a=entries(()=>true,t=>t.moves.find(m=>m.distance>=k))
    data['long'+k]=a
    data['longSeat'+k]=first(a)
  }
  return Object.fromEntries(Object.entries(data).map(([k,a])=>[k,aggregate(a)]))
}
export function run({verify=false}={}){
  const db=setup([4,5,6,7]),get=input()
  const summary=read(join(base,'spacing',source,'summary.json')),rows=read(join(base,'spacing',source,'rows.json'))
  const parent=read(join(base,summary.source,'summary.json')),seats=read(join(base,summary.source,'rows.json'))
  assert.deepEqual([summary.key,summary.hash,summary.parent,parent.source,parent.hash,parent.partial],
    [source,digest(rows),digest(parent),db.key,digest(seats),false])
  const M=runtime(),undo=installKnownForts(M)
  try{
    const list=db.tasks.flatMap((task,j)=>{
      const entries=rows.filter(t=>t.i===task.t.i&&t.seat===task.t.seat)
      if(!entries.length)return []
      const src=get(task.t)
      assert.deepEqual([task.t.i,task.t.seat,inspect(task,src).link],[seats[j].i,seats[j].seat,seats[j].link])
      const {data,decisions}=packed(task.file)
      return replay(M,src,data,decisions[1],entries)
    })
    assert.equal(list.length,rows.length)
    const stats={key,revision,source,parent:digest(summary),hash:digest(list),windows:windows(list)}
    const dir=join(base,'prior',key)
    const locked=verify||existsSync(join(dir,'summary.json'))
    write(dir,'rows',list,locked)
    write(dir,'summary',stats,locked)
    console.log(JSON.stringify({key,hash:stats.hash,firstMove:stats.windows.firstMove,
      departure:stats.windows.departure,longSeat3:stats.windows.longSeat3}))
    return stats
  }finally{undo()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values)
