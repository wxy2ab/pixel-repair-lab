// Offline repeated search only. No controller, simulation, development set,
// stored seat id, future action or untried outcome enters rank().
import assert from 'node:assert/strict'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {modes,walk as original,leader,reveal} from './mistvale-evolution-bay-schedule.mjs'

export const groups={...families,raid:['spear','pair','funded'],guard:['bulwark','veil','ward']}
export const bay=Object.values(families).flat(),delta=[...groups.raid,...groups.guard],all=[...bay,...delta]
export const family=Object.fromEntries(Object.entries(groups).flatMap(([f,arms])=>arms.map(a=>[a,f])))
export const newer=['rank18','rank12','rank6','hold18','switch18','static18']
export const methods=[...modes,...newer]
const pool=mode=>mode==='rank12'?bay:mode==='rank6'?delta:all

// All of these quantities are available from the unmodified archived game.
export function opening(t){
  const {index,players,one,four}=t
  return {index,players,one,four,done:[reveal(t,'base')]}
}
export function historical(t){
  const {index,players,one,four}=t
  const byArm=Object.fromEntries(['base',...all].map(a=>[a,reveal(t,a)]))
  const seen=new Map()
  for(const e of Object.values(byArm)){
    if(seen.has(e.hash))assert.deepEqual({...seen.get(e.hash),arm:e.arm},e)
    seen.set(e.hash,e)
  }
  return {index,players,one,four,byArm}
}
function similarity(s,h){
  const x=s.four??s.one,y=h.four??h.one
  const gap=(k,d)=>Math.min(1,Math.abs(x[k]-y[k])/d)
  const distance=.34*gap('doses',3)+.30*gap('pairs',3)+.28*gap('contact',9)+
    .20*gap('protectors',2)+.22*gap('frontHp',100)+.24*gap('cash',140)+.20*gap('raiders',3)
  return (s.players===h.players?1:.16)*(x.city===y.city?1:.76)*(x.fog===y.fog?1:.76)*
    (Boolean(s.four)===Boolean(h.four)?1:.35)*Math.exp(-distance*.72)
}
function response(a,b){
  // Do not match particular combat seeds, hashes, outcomes of other seats
  // on the same map, or actions that would be taken on future branches.
  return (a.win===b.win?1:.15)*(a.signal===b.signal?1:.42)*(a.early===b.early?1:.82)*
    (a.exposed===b.exposed?1:.88)*(Math.abs(a.pressure-b.pressure)<=2?1:.85)*
    (a.win&&b.win?(Math.abs(a.rounds-b.rounds)<4?1:.67)*
      (Math.abs(a.losses-b.losses)<3?1:.71):1)
}
export function rank(history,s,mode='rank18'){
  assert.ok(newer.includes(mode))
  const domain=pool(mode),picked=s.done.map(t=>t.arm)
  assert.ok(picked[0]==='base'&&picked.slice(1).every(a=>domain.includes(a)))
  assert.equal(new Set(picked).size,picked.length)
  const paid=mode==='static18'?s.done.slice(0,1):s.done
  const used=paid.map(t=>t.arm),incumbent=leader(paid)
  const choices=domain.filter(a=>!used.includes(a))
  const hits=Object.fromEntries(choices.map(a=>[a,0]))
  const repeats={...hits},familyNet={}
  let mass=0,weight2=0
  for(const h of history){
    assert.ok(h.index<s.index,'Same or later fold')
    if(h.byArm.base.win!==paid[0].win)continue
    const previous=used.map(a=>h.byArm[a])
    const best=leader(previous)
    let evidence=1
    for(let k=0;k<paid.length;k++)evidence*=response(paid[k],previous[k])
    const w=similarity(s,h)*evidence**(1/Math.sqrt(paid.length))*(best.win===incumbent.win?1:.15)
    mass+=w
    weight2+=w*w
    const unique=new Set(),before=new Set(previous.map(t=>t.hash))
    for(const a of choices){
      const candidate=h.byArm[a]
      if(improved(best,candidate))unique.add(candidate.hash)
      if(before.has(candidate.hash))repeats[a]+=w
    }
    // Give extra weight to the few remaining ways to improve difficult
    // positions. Equal trajectories share a family vote, even if there are
    // multiple names. The current seat never discloses such duplicates.
    const gain=w*(.65+.35/Math.sqrt(Math.max(1,unique.size))),votes=new Set()
    for(const a of choices)if(unique.has(h.byArm[a].hash)){
      hits[a]+=gain
      const id=family[a]+'/'+h.byArm[a].hash
      if(!votes.has(id))familyNet[family[a]]=(familyNet[family[a]]??0)+gain
      votes.add(id)
    }
  }
  const strength=weight2?mass*mass/weight2:0
  const scale=mass?strength/mass:0
  const scores=choices.filter(a=>!picked.includes(a)).map(arm=>{
    const f=family[arm],members=choices.filter(a=>family[a]===f)
    const prior=(1+scale*(familyNet[f]??0)/members.length)/(5+strength)
    const quality=(scale*hits[arm]+4*prior)/(4+strength)
    const redundancy=scale*repeats[arm]/(4+strength)
    const value=quality-.08*redundancy
    return {arm,value,quality,redundancy,strength}
  })
  assert.ok(scores.length&&scores.every(t=>Number.isFinite(t.value)))
  return scores.sort((a,b)=>b.value-a.value)
}
export function next(history,s,mode){
  const scores=rank(history,s,mode)
  if(s.done.length===1)return scores[0]
  const seen=s.done.slice(1).map(t=>family[t.arm])
  if(mode==='hold18')return scores.find(t=>family[t.arm]===seen.at(-1))??scores[0]
  if(mode==='switch18')return scores.find(t=>!seen.includes(family[t.arm]))??scores[0]
  return scores[0]
}
export function walk(history,t,mode,n=6){
  assert.ok(methods.includes(mode)&&Number.isInteger(n)&&n>=1&&n<=6)
  if(modes.includes(mode))return original(history,t,mode,n).map(q=>q.option)
  const s=opening(t),path=[]
  for(let j=0;j<n;j++){
    const q=next(history,s,mode)
    path.push(q)
    s.done.push(reveal(t,q.arm))
  }
  return path
}

// Duplicates are paid attempts. Hash comparisons below never skip a trial
// or reveal a replacement before it is paid for.
export function measure(events,path){
  const base=events.base,seen=new Set([base.hash]),attempts=[]
  let best=base,refined=0,rounds=0,losses=0
  const accepted=[]
  for(const {arm} of path){
    const e=events[arm],duplicate=seen.has(e.hash),better=improved(best,e)
    assert.ok(!duplicate||!better)
    const prior=best.arm
    if(better){
      if(best.win){
        refined++
        rounds+=best.rounds-e.rounds
        losses+=best.losses-e.losses
      }
      best=e
      accepted.push(arm)
    }
    seen.add(e.hash)
    attempts.push({arm,duplicate,prior,better,after:best.arm})
  }
  const win=best.win,steps=accepted.length
  const paid=path.length,unique=seen.size-1
  const total=f=>path.reduce((v,t)=>v+Number(f(events[t.arm])),0)
  return {best:best.arm,accepted,steps,improved:+!!steps,rescued:+(!base.win&&win),
    preserved:+(base.win&&steps>0),refined,repeated:+(steps>1),won:+win,rounds,losses,
    same:+(steps>1&&new Set(accepted.map(a=>family[a])).size===1),
    switched:+(steps>1&&new Set(accepted.map(a=>family[a])).size>1),
    paid,unique,duplicates:paid-unique,wonTrials:total(e=>e.win),timeouts:total(e=>e.timeout),
    trialActions:total(e=>e.actions),attempts}
}

// Post-hoc upper limits only. A second upgrade requires a strictly
// dominating pair, not merely two differently named wins.
export function ceiling(events,domain=all){
  const base=events.base
  const byHash=new Map([[base.hash,base]])
  const wins=domain.filter(a=>events[a].win)
  for(const a of domain)if(!byHash.has(events[a].hash))byHash.set(events[a].hash,events[a])
  byHash.delete(base.hash)
  const unique=[...byHash.values()],better=unique.filter(t=>improved(base,t))
  return {trials:domain.length,wins:wins.length,distinct:unique.length,
    distinctWins:unique.filter(t=>t.win).length,solutions:better.map(t=>t.arm),
    improved:+!!better.length,rescued:+(!base.win&&better.length>0),
    repeated:+better.some(a=>better.some(b=>improved(a,b)))}
}
