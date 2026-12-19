// A paired, retrospective diagnostic on the sealed Shared control archive.
// Only the current seat's visible view goes to local(). The trace is played
// once per map. No command changes, policy simulations or future labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {source} from './mistvale-evolution-intent-transfer.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {nextClash} from './mistvale-evolution-rendezvous-labels.mjs'

const contact='c78c4689800f2a553145cc63aba829c787213007f10ee8758ef6c07b32b578bc'
const rootDir=join(root,'training/mistvale/evolution')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['intent-transfer','runtime',
  'known-forts','maneuver-stage','maneuver-contact','contact-field','rendezvous-labels']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])

export function scan(M,{proof,seats,base}){
  const g=open(proof.row.config),frames=[],touched=new Set()
  const observe=()=>{
    const v=g.view()
    assert.equal(v.seat,g.side)
    v.config.seed=0
    return local(M,v)
  }
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
    let first=true,remnant=false,frame
    for(const [offset,[seat,round,a]] of base.trace.entries()){
      if(round>30)break
      assert.equal(g.side,seat)
      assert.equal(g.s.round,round)
      assert.equal(g.s.phase,'playing')
      if(!remnant&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        g.remnantTurns[seat]++
      }
      if(first){
        frame=null
        if(round>=4&&!remnant&&!touched.has(seat)){
          frame={id:seats[seat].id,seat,round,offset,initial:observe(),moves:[]}
          frames.push(frame)
        }
      }
      // See rendezvous-labels.clashes. A miss still counts, an offensive
      // skill counts at its primary target, a buff or wild fight does not.
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const target=g.s.units.find(u=>u.id===a.target)
        assert.ok(target?.side>0&&target.side<seats.length)
        touched.add(seat)
        touched.add((seat+target.side)%seats.length)
      }
      g.act(a)
      first=a.kind==='end'||g.side!==seat
      if(frame&&a.kind==='move'&&!touched.has(seat)&&!first&&!remnant&&g.s.phase==='playing'){
        assert.equal(g.s.round,round)
        frame.moves.push({offset,id:a.id,contact:observe()})
      }
      if(first)remnant=false
    }
    return frames
  }finally{g.dispose()}
}

function link(frame,events,trace,old){
  const {id,seat,round,offset,initial,moves}=frame
  const event=nextClash(events,seat,offset,round,1)
  assert.deepEqual({id,seat,round,near:!!initial,exchange:!!event,first:true},
    (({response,...rest})=>rest)(old))
  if(event){
    assert.equal(events.find(e=>e.actor===seat||e.defender===seat)?.offset,event.offset)
    assert.ok(moves.every(m=>m.offset<event.offset))
    assert.equal(trace[event.offset][0],event.initiated?seat:event.other)
  }
  // Independently reconstruct the eligible command span to detect a
  // skipped move, a turn-boundary error, or any look past first contact.
  const expected=[]
  for(let j=offset;j<trace.length&&j<(event?.offset??Infinity);j++){
    const [k,r,a]=trace[j]
    if(k!==seat||r!==round||a.kind==='end')break
    if(a.kind==='move'&&trace[j+1]?.[0]===seat&&trace[j+1][1]===round)expected.push(j)
  }
  assert.deepEqual(moves.map(m=>m.offset),expected)
  return {...frame,event}
}

const count=(xs,f)=>xs.filter(f).length
const ratio=(n,d)=>d?n/d:null
export function stats(rows){
  const seen=t=>!!t.initial||t.moves.some(m=>m.contact)
  const newSignal=t=>!t.initial&&seen(t)
  function table(f){
    const n=rows.length,positive=count(rows,f),actual=count(rows,t=>t.event)
    const hit=count(rows,t=>t.event&&f(t)),falsePositive=positive-hit
    return {n,positive,actual,hit,falsePositive,miss:actual-hit,recall:ratio(hit,actual),
      precision:ratio(hit,positive),falsePositiveRate:ratio(falsePositive,n-actual)}
  }
  const first=rows.filter(t=>t.event)
  function split(r){
    const missing=r.filter(t=>!seen(t))
    return {actual:r.length,initial:count(r,t=>t.initial),extra:count(r,newSignal),
      extraFirstSignalOurs:count(r,t=>newSignal(t)&&t.moves.find(m=>m.contact).contact.ours),
      extraAnySignalOurs:count(r,t=>newSignal(t)&&t.moves.some(m=>m.contact?.ours)),
      missed:missing.length,noMove:count(missing,t=>!t.moves.length),
      missedAttack:count(missing,t=>t.event.kind==='attack'),missedSkill:count(missing,t=>t.event.kind==='skill')}
  }
  const initial=table(t=>!!t.initial),combined=table(seen)
  return {initial,combined,additional:{hit:combined.hit-initial.hit,falsePositive:combined.falsePositive-initial.falsePositive,
    recallGain:ratio(combined.hit-initial.hit,initial.actual),fractionRecovered:ratio(combined.hit-initial.hit,initial.miss),
    precision:ratio(combined.hit-initial.hit,combined.positive-initial.positive)},
    rechecks:rows.reduce((n,t)=>n+t.moves.length,0),
    untilFirstAlert:rows.reduce((n,t)=>n+(t.initial?0:(t.moves.findIndex(m=>m.contact)+1||t.moves.length)),0),
    initiated:split(first.filter(t=>t.event.initiated)),received:split(first.filter(t=>!t.event.initiated))}
}

export function run({verify=false}={}){
  const db=source(),base=join(rootDir,'maneuver-contact',contact)
  const original=read(join(base,'plan.json'))
  assert.equal(digest(original),contact)
  assert.equal(original.source,db.key)
  assert.deepEqual(original.rounds,[4,30])
  assert.deepEqual([...new Set(db.plan.tasks.map(t=>t.index))],[31,32])
  assert.equal(db.games.length,72)
  const plan={revision,source:db.key,contact,rounds:original.rounds}
  const key=digest(plan),dir=join(rootDir,'maneuver-onset',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),undo=installKnownForts(M)
  let predictions
  try{predictions=db.games.map(game=>scan(M,game))}finally{undo()}
  // Ground truth is attached only after all local() calls have finished.
  const events=packed(join(db.dir,'events.json.gz')),sourceReceipt=read(join(db.dir,'summary.json'))
  assert.equal(sourceReceipt.key,db.key)
  assert.equal(sourceReceipt.eventHash,digest(events))
  const saved=read(join(base,'summary.json')),old=read(join(base,'rows.json'))
  assert.equal(saved.key,contact)
  assert.equal(saved.rows,digest(old))
  const initial=old.filter(t=>t.first)
  let cursor=0
  const rows=predictions.flatMap((frames,i)=>frames.map(t=>link(t,events[i],db.games[i].base.trace,initial[cursor++])))
  assert.equal(cursor,initial.length)
  const all=stats(rows)
  const {n,positive,actual,hit}=all.initial
  assert.deepEqual({n,positive,actual,hit},saved.beforeFirst.start)
  assert.deepEqual([n,positive,actual,hit],[1722,69,202,58])
  const engaged=rows.filter(t=>t.event)
  assert.equal(engaged.length,new Set(engaged.map(t=>t.id)).size)
  const blocks=Object.fromEntries([31,32].map(k=>[k,stats(rows.filter(t=>t.id.startsWith(k+'/')))]))
  const summary={key,source:db.key,contact,rows:digest(rows),events:sourceReceipt.eventHash,
    maps:db.games.length,seats:db.plan.tasks.length,all,blocks}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({dir,all}))
  return summary
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values)
