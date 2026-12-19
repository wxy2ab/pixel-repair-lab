// A read-only census of every 3/4-seat game in the first 132 sealed controls.
// Reapply recorded commands once, without invoking any controller.
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source,control,root} from './mistvale-evolution-inlet-lance-control.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const count=(a,f)=>a.filter(f).length
const distinct=a=>new Set(a).size

// Decision features: use only the acting seat's public view. An envelope
// ignores paths, occlusion, sprint items and buffs, so is a risk estimate.
export function pressure(M,v){
  const field=v.units.filter(u=>u.hp>0&&!u.z&&!u.guard&&!u.transport&&
    (!u.side||!v.fog||M.explored(v,u)))
  const own=field.filter(u=>!u.side),foes=field.filter(u=>u.side)
  const chief=own.find(u=>u.type==='leader')
  const envelope=new Map(field.map(u=>{
    const stats=M.stats(u)
    return [u,stats.mp+stats.reach]
  }))
  const reaches=(a,b)=>M.distance(a,b)<=envelope.get(a)
  const rivals=foes.filter(e=>own.some(u=>reaches(e,u)))
  const rivalsBySide=Map.groupBy(rivals,u=>u.side)
  const soldiers=own.filter(u=>u!==chief)
  const exposed=soldiers.filter(u=>rivals.some(e=>reaches(e,u)))
  const threaten=soldiers.filter(u=>foes.some(e=>reaches(u,e)))
  const cross=count(soldiers,u=>distinct(rivals.filter(e=>reaches(e,u)).map(e=>e.side))>=2)
  const chiefs=foes.filter(u=>u.type==='leader')
  return {army:soldiers.length,lord:chief?1:0,fronts:rivalsBySide.size,risks:rivals.length,
    twoFront:cross,exposed:exposed.length,active:threaten.length,
    visible:foes.length,wing:chief?count(soldiers,u=>M.distance(u,chief)<=2):0,
    home:chief?count(foes,e=>reaches(e,chief)):0,
    rush:count(soldiers,u=>chiefs.some(e=>reaches(u,e))),
    edge:threaten.length-rivals.length}
}

// The following data only labels the recorded line. In particular the
// engine's spectator view, past combat identities and verdict aren't features.
function game(M,j){
  const src=source(j),{m}=src,{data:d}=control(src),g=open(m.config)
  const n=m.players,rule=m.config.victory
  eq([m.i,n],[468000+j,2+j%3])
  assert.ok([3,4].includes(n)&&['leaders','eliminate'].includes(rule))
  const shots=[],outs=[],fallen=[],frames=m.seats.map(()=>[])
  let prior=-1,orphan=false,lastOut=m.seats.map(()=>null),lastLoss=m.seats.map(()=>0)
  try{
    eq([g.s.rng>>>=0,digest(M.mapOf(g.view()).tiles)],[d.combat,m.terrain])
    for(const [i,[s,r,a]] of d.trace.entries()){
      if(s!==g.side||r!==g.s.round||g.s.phase!=='playing')throw Error('Divergent archive '+j+'/'+i)
      const turn=n*r+s,absent=!g.s.units.some(u=>!u.side&&u.type==='leader')
      if(absent&&(turn!==prior||!orphan))g.remnantTurns[s]++
      if(turn!==prior&&!outs.length){
        const v=g.view()
        v.config.seed=0
        frames[s][r]={r,i,loss:lastLoss[s],...pressure(M,v)}
      }
      orphan=absent
      prior=turn
      // Keep object identities across the engine's side rotation. A lord
      // death in leaders mode removes the rest of that army without losses.
      const attack=a.kind==='attack'||a.kind==='skill'
      const before=attack?new Map(g.s.units.map(u=>[u.id,{u,s:(u.side+s)%n}])):null
      const size=g.s.units.length
      const events=g.act(a)
      assert.ok(events)
      const tagged=[]
      if(attack){
        for(const e of events){
          if(!['strike','skill'].includes(e.kind)||!e.damage)continue
          const from=before.get(e.id),to=before.get(e.target)
          if(!from||!to||from.s===to.s)continue
          if(!to.u.hp)tagged.push({s:from.s,v:to.s,chief:to.u.type==='leader'})
          if(from.s===s&&e.id===a.id){
            if(shots.at(-1)?.i!==i||shots.at(-1).v!==to.s)
              shots.push({r,i,s,v:to.s})
          }
        }
      }
      if(g.s.units.length>=size)continue
      const post=g.result()
      lastLoss=post.losses
      for(const {s:k,v,chief} of tagged)if(chief&&!fallen.some(x=>x.v===v))fallen.push({i,r,s:k,v})
      for(const v of m.seats)if(lastOut[v]===null&&post.outAt[v]!==null){
        const causes=tagged.filter(x=>x.v===v&&(rule==='eliminate'||x.chief))
        const killer=distinct(causes.map(x=>x.s))===1?causes[0].s:null
        outs.push({i,r,s:killer,v,loss:post.losses,hp:post.hp,army:post.survivors,lords:post.lordHP})
      }
      lastOut=post.outAt
    }
    eq(g.result(),d.result)
    eq(lastOut,d.result.outAt)
    eq(lastLoss,d.result.losses)
    return {j,n,rule,mode:m.config.mode,limited:!!m.config.townLimits?.actions,...ledger(d.trace,n),
      w:d.result.winner,rounds:d.result.rounds,shots,outs,fallen,frames}
  }finally{g.dispose()}
}

export async function collect(){
  eq(digest(get(root,'closed-131')),'4f72248aae84390eafd3d00cf663b4823db984b0e5c04d994073f4163da0df37')
  const M=native(),undo=installKnownForts(M),rows=[]
  try{
    for(let j=0;j<132;j++)if(j%3){
      const start=process.cpuUsage()
      rows.push(game(M,j))
      const {user,system}=process.cpuUsage(start)
      await sleep((user+system)/1000) // one thread, rest one CPU-second per CPU-second used
    }
    eq(rows.length,88)
    return rows
  }finally{undo()}
}

export function ledger(trace,n){
  const moved=Array(n).fill(0),calls=[]
  for(const [i,[s,r,a]] of trace.entries()){
    if(r<5&&a.kind==='move')moved[s]++
    // In createFFA each team gets its lord then five units in physical order.
    if(a.kind==='attack'&&a.target%6===1&&a.target<=6*n)
      calls.push({r,i,s,v:(a.target-1)/6})
  }
  const lead=calls[0]
  assert.ok(lead)
  const third=calls.some(x=>x.i>lead.i&&x.r<=lead.r+2&&x.s!==lead.s&&x.s!==lead.v&&x.v===lead.s)
  return {moved,lead:{...lead,third}}
}

const split=(a,f,fn)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,b])=>[k,fn(b)]))
const division=rows=>({seats:rows.length,wins:count(rows,t=>t.w),maps:distinct(rows.map(t=>t.j))})
function contact(a){
  const b=a.map(t=>({j:t.j,i:t.lead.s,w:t.w===t.lead.s,hit:t.w===t.lead.v,third:t.lead.third}))
  const stat=q=>({...division(q),victimWins:count(q,t=>t.hit)})
  return {all:stat(b),nextTwo:split(b,t=>t.third,stat),seat:split(b,t=>t.i===0,stat)}
}
function closing(a){
  const b=a.flatMap(t=>{
    const o=t.outs[0]
    if(!o||o.s==null||t.outs[1]?.i===o.i)return []
    const {s,v,r}=o
    const versus=(k)=>o[k].filter((x,i)=>i!==s&&i!==v)
    const recent=t.shots.filter(x=>x.i<o.i&&x.r>=r-2&&x.s!==s&&x.s!==v)
    return [{j:t.j,s,v,r,w:t.w===s,timeout:t.w===null,
      third:recent.some(x=>x.v===s),split:recent.some(x=>x.v===v),
      many:o.loss[s]>Math.max(...versus('loss')),
      least:o.loss[s]<Math.min(...versus('loss')),
      healthier:o.hp[s]>Math.max(...versus('hp')),
      larger:o.army[s]>Math.max(...versus('army')),
      lostLord:o.lords[s]===0}]
  })
  const stat=x=>({maps:x.length,killerWins:count(x,t=>t.w),timeout:count(x,t=>t.timeout),
    othersWin:count(x,t=>!t.timeout&&!t.w)})
  return {maps:a.length,missing:count(a,t=>!t.outs.length),unknown:count(a,t=>t.outs[0]?.s===null),
    simultaneous:count(a,t=>t.outs[0]&&t.outs[1]?.i===t.outs[0].i),all:stat(b),
    early:split(b,t=>t.r<=10,stat),seat:split(b,t=>t.s===0,stat),
    loss:split(b,t=>t.many?'most':t.least?'least':'other',stat),hp:split(b,t=>t.healthier,stat),
    army:split(b,t=>t.larger,stat),noLord:split(b,t=>t.lostLord,stat),
    interference:split(b,t=>t.third,stat),assisted:split(b,t=>t.split,stat)}
}
function checkpoint(a,r){
  const live=a.filter(t=>t.frames.every(f=>f[r]))
  const rows=live.flatMap(t=>t.frames.map((f,k)=>({j:t.j,w:t.w===k,k,...f[r]})))
  return {r,maps:live.length,loss:split(rows,t=>t.loss===0?'none':t.loss<=2?'light':'heavy',division)}
}

function lords(a){
  const rows=a.flatMap(t=>{
    const [f,next]=t.fallen
    if(!f)return []
    assert.notEqual(next?.i,f.i)
    const gone=t.outs.find(x=>x.v===f.v)
    assert.ok(gone&&gone.i>=f.i)
    return [{n:t.n,r:f.r,w:t.w===f.s,victim:t.w===f.v,first:t.outs[0].s===f.s,
      lag:gone.r-f.r,double:next?.s===f.s,quick:next?.s===f.s&&next.i<gone.i}]
  })
  const base=x=>({maps:x.length,wins:count(x,t=>t.w),victimWins:count(x,t=>t.victim)})
  return {all:base(rows),byPlayers:split(rows,t=>t.n,base),early:split(rows,t=>t.r<=10,base),
    sameEliminator:count(rows,t=>t.first),lagRounds:split(rows,t=>t.lag,x=>x.length),
    firstTwo:split(rows,t=>t.n,b=>split(b,t=>t.double?t.quick?'beforeCleanup':'afterCleanup':'other',base))}
}
// All comparisons on mixed boards are for analysis only. An acting policy
// must not query another seat's view, score, or future interventions.
function mixed(rows,key,sameRound=false){
  const bins=Map.groupBy(rows,t=>sameRound?t.j+'/'+t.r:t.j)
  return [...bins.values()].filter(b=>distinct(b.map(key))>1).flat()
}
function tempo(a){
  const rows=a.flatMap(t=>t.moved.map((m,s)=>({j:t.j,w:t.w===s,n:t.n,m,s})))
  const mobile=u=>u.m>=5,stats=x=>split(x,mobile,division)
  return {all:stats(rows),otherSeats:stats(rows.filter(t=>t.s!==0)),mixed:stats(mixed(rows,mobile)),
    byPlayers:split(rows,t=>t.n,stats)}
}
function rendezvous(a){
  const seats=a.flatMap(t=>t.frames.map((f,s)=>({j:t.j,n:t.n,mode:t.mode,s,w:t.w===s,
    ...f.find(v=>v?.fronts>0)})))
  const seen=seats.filter(u=>u.r),live=seen.filter(u=>u.lord)
  const pressure=t=>t.home>0,group=q=>split(q,pressure,division)
  return {seats:division(seats),seen:division(seen),alreadyLordless:division(seen.filter(u=>!u.lord)),
    live:group(live),byPlayers:split(live,t=>t.n,group),otherSeats:group(live.filter(u=>u.s!==0)),
    byMode:split(live,t=>t.mode,group),mixed:group(mixed(live,pressure)),
    matchedRound:group(mixed(live,pressure,true)),safeByArmy:split(live.filter(u=>!u.home),t=>t.army>=10,division)}
}
export function report(rows){
  eq(rows.map(t=>t.j),Array.from({length:132},(_,j)=>j).filter(j=>j%3))
  return split(rows,t=>t.rule,a=>({
    maps:a.length,timeout:count(a,t=>t.w===null),
    byPlayers:split(a,t=>t.n,b=>({maps:b.length,firstSeat:count(b,t=>t.w===0),firstOut:closing(b).all})),
    opening:tempo(a),firstContact:rendezvous(a),firstLordAttack:contact(a),firstLordDeath:lords(a),
    firstOut:closing(a),byMode:split(a,t=>t.mode,b=>closing(b).all),
    byCap:split(a,t=>t.limited,b=>closing(b).all),
    early:[6,8,10].map(r=>checkpoint(a,r))
  }))
}
if(import.meta.main){
  eq(process.argv.slice(2),[])
  console.log(JSON.stringify(report(await collect())))
}
