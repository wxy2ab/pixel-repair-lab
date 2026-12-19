import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root as first,schedule,report} from '../scripts/mistvale-evolution-inlet-hex-rescue.mjs'
import {root as later,start,choose} from '../scripts/mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {difference} from '../scripts/mistvale-evolution-inlet-pending-wave.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
const finish='a3f18ba5412f0850a2dd6c8abd01d61ccdca27ef542a5cddaa22583aec180ed0'
// Physical command order, including actions issued by the fallback AI.
const evidence=new Map([
  [433008,{target:7,arm:'gather',seat:0,pass:1,rounds:7,losses:6,actions:101,
    events:['6:craft','7:craft','7:charge','7:hit13','7:use','7:use','7:hit6','7:hit15','7:hit4']}],
  [432987,{target:1,arm:'gather',seat:1,pass:1,rounds:9,losses:0,actions:125,
    events:['6:craft','7:craft','8:craft','9:craft','9:use','9:charge','9:hit14','9:use','9:hit10','9:hit17','9:hit12']}],
  [432909,{target:1,arm:'nova',seat:1,pass:4,rounds:9,losses:1,actions:181,
    events:['6:craft','7:charge','8:craft','8:use','8:use','9:craft','9:charge','9:use','9:hit9','9:hit16','9:hit15']}]
])
function checkVictory(i,seat,pass,row,trace){
  const {arm,y:{rounds,losses,actions}}=row
  const {target}=evidence.get(i),events=[]
  for(const [side,round,a] of trace){
    if(side!==seat)continue
    if(a.kind==='economy'&&a.op==='craft'&&a.type==='tailwind')events.push(round+':craft')
    if(a.kind==='use'&&a.item==='tailwind')events.push(round+':use')
    if(a.kind==='order'&&a.order==='charge')events.push(round+':charge')
    if(a.kind==='attack'&&a.target===target)events.push(round+':hit'+a.id)
  }
  eq({target,arm,seat,pass,rounds,losses,actions,events},evidence.get(i))
  if(i===432909){
    eq(row.diff.offset,10)
    eq(trace[10],[1,1,{kind:'recruit',type:'wispwing',x:3,y:17,z:0}])
    eq(trace[11],row.diff.was)
  }
}
test('adaptive order depends on actual prior results, without rematching the same policy',()=>{
  const base={rounds:8},a=schedule(base,[])
  const touched={arm:a.name,foe:28,hits:3,y:base}
  const failed={arm:a.name,foe:52,hits:0,y:base}
  assert.notEqual(schedule(base,[touched]).name,schedule(base,[failed]).name)
  assert.notEqual(choose(base,[failed,failed,touched]).name,choose(base,[failed,failed,failed]).name)
  for(const outcome of [touched,failed]){
    const h=[]
    for(let j=0;j<7;j++)h.push({...outcome,arm:schedule(base,h).name})
    eq(new Set(h.map(t=>t.arm)).size,7)
    const more=[failed,failed]
    for(let j=0;j<6;j++)more.push({...outcome,arm:choose(base,more).name})
    eq(new Set(more.slice(2).map(t=>t.arm)).size,6)
  }
})
test('same physical source and seat, sealed command receipts and no repeat after a win',()=>{
  const {db,plan,jobs}=start()
  eq(get(later,'plan'),plan)
  eq(plan.jobs.length,9)
  const rows=plan.jobs.map(t=>({...t,history:[]}))
  const results=[],origins=new Map(rows.map(t=>[t.i,db.trace(t.i,t.seat,t.base)]))
  for(const [folder,last] of [[first,2],[later,6]]){
    const spec=get(folder,'plan')
    let chain=digest(spec)
    eq([spec.jobs,spec.split],[plan.jobs,'search'])
    for(let pass=1;pass<=last;pass++){
      for(const job of rows){
        const {i,seat,history}=job
        const d=join(folder,'pass-'+pass,i+'-'+seat)
        if(history.some(t=>t.y.win)){
          eq(existsSync(d),false)
          continue
        }
        const ticket=get(d,'plan'),{key,row}=get(d,'done')
        const r=db.seat(i,seat),q=folder===first?schedule(r.traces[0],history):choose(r.traces[0],history)
        eq(ticket,{chain,i,seat,pass,prior:digest(history),base:job.base,q})
        eq([key,row.arm,row.q],[digest(ticket),q.name,q])
        const {link,one,receipt}=verified(d,key,r.map,seat,q.name)
        const origin=origins.get(i)
        const {data}=one
        eq([link,data.combat,data.repairs,receipt.hash,receipt.n,receipt.repairs],
          [row.link,origin.data.combat,[],row.y.hash,data.trace.length,0])
        eq(terminal(data,seat),row.y)
        eq(difference(data.trace,origin.data.trace),row.diff)
        eq(row.confirmed,data.result.winner===seat)
        eq(row.foe,data.result.lordHP[1-seat])
        eq([row.orders,row.hits,row.refills],[one.orders[seat].length,
          one.orders[seat].filter(t=>t.step==='hit').length,
          one.orders[seat].filter(t=>t.step==='tailwind').length])
        if(row.y.win)checkVictory(i,seat,pass,row,data.trace)
        for(const e of one.orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
        eq(row.duplicate,[...r.traces,...history.map(t=>t.y)].some(t=>t.hash===row.y.hash))
        history.push(row);chain=digest({key,row})
      }
      const s=report(spec,rows,chain)
      eq(get(folder,'round-'+pass),s)
      eq(s.solved+s.remaining.length,96)
      results.push([s.tries,s.solved,s.duplicate])
      chain=digest(s)
    }
    if(folder===first)eq(rows,jobs)
  }
  eq(results,[[9,87,0],[18,87,0],[27,89,0],[34,89,0],[41,89,0],[48,90,0],[54,90,0],[60,90,0]])
  const snapshot=get(later,'round-6')
  eq(digest(snapshot),finish)
  eq(snapshot.gains.map(t=>[t.i,t.seat,t.arm]),[[433008,0,'gather'],[432909,1,'nova'],[432987,1,'gather']])
  eq(snapshot.remaining,[[432936,1],[433032,0],[432948,1],[432993,1],[432969,0],[433011,1]])
})

