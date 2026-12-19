import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest,home} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {readSnapshot,replay} from '../scripts/mistvale-evolution-inlet-ground-ledger-index.mjs'
import {root as loop,next,strength} from '../scripts/mistvale-evolution-inlet-ground-patience-loop.mjs'
import {root,queue,windows} from '../scripts/mistvale-evolution-inlet-outlook-retry.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {verifyTrace} from '../scripts/mistvale-evolution-inlet-archive-source.mjs'
const eq=assert.deepEqual
test('same stance and calendar, previous completed pairs alone determine the next purchase comparison',()=>{
  let chain=digest(get(loop,'plan'))
  const history=[]
  for(let b=1;b<=4;b++){
    const p=get(loop,'pair-'+b),d=join(home,'../inlet-ground-patience',p.key)
    const {key,rows}=get(d,'sealed-2')
    eq([p.chain,key,next(history)],[chain,p.key,rows.map(t=>t.q)])
    const [a,buy]=rows
    eq({...a.q,program:'line'},buy.q)
    eq(p.labels.map(t=>t.reward),rows.map(strength))
    chain=digest(p);history.push(...rows)
  }
  eq(strength({...history.at(-2),newPath:false}),-.45)
})
test('same physical opening, hall build and seven real hero hires give a verified win on the last seat',()=>{
  const {records,summary}=readSnapshot('53e8adb930a0b10cfc6a2838ba4ae99c8db1b2d8d767bf3061db545010b3fe31')
  eq([records.length,summary.totals.original,summary.totals.rescued,summary.unresolved],[24,4,20,[]])
  const t=records.find(r=>r.i===432575)
  const p=get(loop,'pair-4'),dir=join(home,'../inlet-ground-patience',p.key)
  const {rows}=get(dir,'sealed-2')
  const [a,b]=rows.map(r=>replay(t,r.link))
  eq(a.data.trace.slice(0,205),b.data.trace.slice(0,205))
  eq(a.data.trace[205],[2,4,{kind:'economy',op:'build',type:'hall'}])
  const orders=z=>z.orders[t.seat].filter(e=>['hireHero','recruit'].includes(e.action.kind))
  eq(orders(a).map(e=>e.action.kind),Array(7).fill('hireHero'))
  eq(orders(b).map(e=>e.action.kind),Array(7).fill('recruit'))
  eq(rows.map(r=>[r.switchAt.x.round,r.y.winner,r.y.rounds]),[[12,2,31],[9,0,26]])
})
test('retries cover both missing-label populations and exclude the original alarm',()=>{
  const jobs=queue()
  eq([jobs.length,jobs.filter(t=>t.trip).length],[70,30])
  for(const t of jobs){
    const {attack,cover}=windows(t)
    for(const p of [attack,cover]){
      assert.notEqual(t.trip?.offset,p.offset)
      assert.ok(Number.isFinite(p.risk)&&Number.isFinite(p.reach))
    }
    assert.notEqual(attack.offset,cover.offset)
  }
})
test('an unalerted original loss has two distinct legal forced wins',()=>{
  const d=join(root,'seat-1'),p=get(d,'plan'),r=get(d,'done')
  eq([r.key,r.i,r.seat,r.rescued],[digest(p),432618,0,true])
  const m=get(join(home,'outlook-flow','594f7577c794399dcc6482905b2fc90fe284961c6f4dcae5d11bcf15ffcdd967','block-1'),'plan').scheduled.find(t=>t.i===r.i)
  const wins=r.attempts.filter(t=>t.y.win)
  eq(new Set(wins.map(t=>t.y.hash)).size,2)
  for(const a of wins){
    const {one,link}=verified(d,r.key,m,r.seat,a.arm)
    verifyTrace(one.data)
    eq([link,terminal(one.data,r.seat),a.diff.now[1]],[a.link,a.y,8])
  }
})
