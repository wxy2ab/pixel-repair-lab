// Read the current sealed SEARCH prefix only. No producer, player or
// training loop is started. The only engine calls are short replays of
// archived orders through the response to a shield intervention.
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {constants,setPriority} from 'node:os'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup,limit,source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {from,rotate,versionFor} from './mistvale-evolution-inlet-lance-merlin-arena.mjs'
import {sealed,read,plan as cadence} from './mistvale-evolution-inlet-lance-merlin-cadence.mjs'
import {spend} from './mistvale-evolution-inlet-lance-merlin-search.mjs'
import {arms} from './mistvale-evolution-inlet-lance-merlin-company.mjs'
import {root,revision,signed,create,plan,teach,evidence,totals,accumulate} from './mistvale-evolution-inlet-lance-merlin-company-run.mjs'
import {retention} from './mistvale-evolution-inlet-lance-merlin-retention.mjs'

const eq=assert.deepEqual
export function prefix(names,until){
  const files=names.filter(n=>n.startsWith('closed-')&&n.endsWith('.json')).sort()
  const end=from+files.length
  eq(files,Array.from({length:files.length},(_,i)=>'closed-'+(from+i)+'.json').sort(),'Gap in company seals')
  assert.ok(end<=limit&&(!names.includes('summary.json')||end===limit))
  if(until===undefined)return end
  assert.ok(Number.isSafeInteger(until)&&until>=from&&until<=end,'Requested endpoint exceeds sealed prefix')
  return until
}

function stats(rows){
  const observed=rows.filter(t=>t.retained!==null)
  const count=(f,xs=rows)=>xs.reduce((s,t)=>s+Number(f(t)),0)
  const held=count(t=>t.retained,observed)
  return {events:rows.length,observed:observed.length,censored:rows.length-observed.length,
    held,rate:observed.length?+(held/observed.length).toFixed(5):null,
    shieldMoved:count(t=>t.shieldMoved),targetMoved:count(t=>t.targetMoved),
    movedEither:count(t=>t.shieldMoved||t.targetMoved),
    brokenAfterMove:count(t=>!t.retained&&(t.shieldMoved||t.targetMoved),observed),
    removedThreats:count(t=>t.removedThreats,observed),
    direct:count(t=>t.direct,observed),directHeld:count(t=>t.directHeld,observed),
    future:count(t=>t.future,observed),futureHeld:count(t=>t.futureHeld,observed),
    targetAttacks:count(t=>t.targetAttacks),shieldAttacks:count(t=>t.shieldAttacks),
    targetDamage:count(t=>t.targetDamage),shieldDamage:count(t=>t.shieldDamage),
    screened:count(t=>t.screened),soleScreened:count(t=>t.soleScreened),
    screenedHits:count(t=>t.screenedHits)}
}

export function summarize(rows){
  // A shield-only and joint arm can emit exactly the same game. Do not
  // treat duplicate records as independent demonstrations of protection.
  const seen=new Map()
  for(const t of rows){
    const {arm,...detail}=t,key=[t.j,t.seat,t.trace,t.offset].join('/')
    const prev=seen.get(key)
    if(prev){
      const {arm:_,...first}=prev
      eq(detail,first,'Two identical traces disagree about a shield')
    }else seen.set(key,t)
  }
  const xs=[...seen.values()]
  return {byArm:Object.fromEntries(['shield','joint'].map(arm=>[arm,stats(rows.filter(t=>t.arm===arm))])),
    duplicateEvents:rows.length-xs.length,unique:stats(xs),
    directOnly:stats(xs.filter(t=>t.direct&&!t.future)),futureOnly:stats(xs.filter(t=>!t.direct&&t.future)),
    mixed:stats(xs.filter(t=>t.direct&&t.future)),
    examples:{
      screened:xs.find(t=>t.screened>0)??null,
      displaced:xs.find(t=>t.retained===false&&(t.shieldMoved||t.targetMoved))??null,
      exposed:xs.find(t=>t.direct)??null,
      approach:xs.find(t=>t.futureHeld>0)??xs.find(t=>t.future)??null
    }}
}

export function report({until,rows=false}={}){
  const names=readdirSync(root),end=prefix(names,until),protocol=get(root,'plan')
  const controls=setup()
  eq([protocol.revision,protocol.split,protocol.from,protocol.limit,protocol.controls,protocol.cadence,
    controls.split,cadence.split],[revision,'search',from,limit,digest(controls),digest(cadence),'search','search'])
  const model=create(),counts={},total=totals(),byPlayers={},events=[],seen=new Set()
  let rt,net,group,chain=digest(protocol),shift=null
  try{
    for(let j=from;j<end;j++){
      assert.ok(signed(j))
      const src=source(j),{m,stamp}=src,d=join(root,'map-'+j),seat=rotate(counts,m)
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      const b=src.rows[seat].b,p=plan(model,m.config,b)
      if(group!==versionFor(j)){
        group=versionFor(j)
        assert.ok(sealed(group))
        net=digest(read(group).travel)
      }
      const ticket={j,chain,seat,stamp,i:m.i,group,net,policy:digest(model),b,p}
      eq(get(d,'ticket'),ticket)
      const key=digest(ticket),ref=control(src),results={keep:b},trials={}
      for(const arm of p.queue){
        const {one,link,receipt}=verified(d,key,m,seat,arm)
        const data=one.data,y=terminal(data,seat),off=divergence(ref.data,data,seat)
        eq([one.openings,receipt.hash,receipt.n,receipt.repairs,data.repairs],
          [ref.openings,y.hash,y.actions,0,[]])
        const trial=evidence(one,ref,seat,{off,link,y},arm)
        trials[arm]=trial;results[arm]=y
        const context={j,i:m.i,players:m.players,seat,arm,trace:y.hash,control:b.win,win:y.win}
        const change=trial.events.find(t=>t.kind==='shift')
        if(change&&!shift)shift={...context,round:change.round,offset:change.offset,action:change.action,
          proposed:change.proposed,fallBefore:change.before.fall,fallAfter:change.after.fall}
        const shields=trial.events.filter(t=>t.kind==='shield')
        if(!shields.length)continue
        rt??=runtime()
        const replayed=retention(rt,m,one,seat)
        eq(replayed.map(t=>t.offset),shields.map(t=>t.offset))
        for(const [i,t] of replayed.entries()){
          const {action,proposed}=shields[i]
          const subsequentMoves=[]
          for(let offset=t.offset+1;offset<(t.nextOffset??data.trace.length);offset++){
            const [k,round,a]=data.trace[offset]
            if(k!==seat||round!==t.round)break
            if(a.kind==='move'&&(a.id===t.shield||a.id===t.target))subsequentMoves.push({offset,...a})
          }
          events.push({...context,...t,action,proposed,subsequentMoves})
        }
      }
      const runs={fixed:spend(b,results,arms),learned:spend(b,results,p.queue)}
      const record={seat,players:m.players,goal:m.config.victory,b,p,trials,results,runs}
      teach(model,m.config,b,p,results)
      accumulate(total,record)
      accumulate(byPlayers[m.players]??=totals(),record)
      eq(get(d,'model'),model)
      const item=get(root,'closed-'+j)
      eq(item,{j,chain,key,stamp,record,total,policy:digest(model)})
      chain=digest(item)
    }
    const policy=digest(model),complete=end===limit&&names.includes('summary.json')
    if(complete)eq(get(root,'summary'),{chain,total,policy,counts})
    const shield=summarize(events)
    return {revision,split:'search',from,until:end,complete,chain,policy,total,byPlayers,
      shift,shield,...(rows?{rows:events}:{})}
  }finally{rt?.close()}
}

if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const {values:v}=parseArgs({options:{until:{type:'string'},rows:{type:'boolean'}}})
  console.log(JSON.stringify(report({until:v.until===undefined?undefined:Number(v.until),rows:v.rows})))
}
