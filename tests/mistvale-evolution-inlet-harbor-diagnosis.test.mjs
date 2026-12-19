import assert from 'node:assert/strict'
import test from 'node:test'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root,diagnose} from '../scripts/mistvale-evolution-inlet-harbor-diagnosis.mjs'
import {tokens,relation,timing} from '../scripts/mistvale-evolution-inlet-harbor-diagnosis-analysis.mjs'
const eq=assert.deepEqual
test('identity respects order but ignores key order, while similarity counts repeated orders once per occurrence',()=>{
  const t=[0,2,{id:3,kind:'move',x:1}],same=[0,2,{kind:'move',x:1,id:3}]
  const b=[0,2,{kind:'end'}],hit=[1,2,{kind:'attack',target:7}]
  eq(relation(tokens([t,b],0),tokens([same,b],0)),{diff:null,first:null,similarity:1})
  eq(relation(tokens([t,t,b],0),tokens([t,b],0)),{diff:1,first:2,similarity:.6667})
  eq(timing([t,hit,b],0,7,1),'beforeContact')
  eq(timing([t,hit,b],0,7,2),'afterLord')
  eq(timing([t,hit,b],0,8,2),'afterContact')
  eq(timing([t,hit,b],0,7,null),'unchanged')
})
test('rebuild the sealed warm prefix and both archived 7254 trajectories, without new play',()=>{
  const report=diagnose(true)
  eq(digest(report),'5a626f9b85262cd1d690b9e0865542efc6f895cdbf5111a2011273b132ad2d3b')
  const {attempts,distinct,pairs,release,old}=report.summary
  eq([attempts.n,attempts.silent,attempts.silentWithoutMark,attempts.silentWithoutTarget],[480,36,36,36])
  eq([attempts.changes,distinct.n,distinct.sameOutcome,distinct.lastTurnLoss],[444,407,253,3])
  eq([pairs.n,pairs.identical,pairs.changed,pairs.sameOutcome],[2640,62,2578,1675])
  eq(release,{different:8,noWind:7,noRaidRecord:6,notEnoughReach:19})
  eq([old.loss.cross+old.timeout.cross,old.loss.crossController+old.timeout.crossController],[9,7])
})
test('actual first-use timing differs from the nominal release setting',()=>{
  const rows=get(root,'seats'),calendar=[]
  for(const t of rows){
    const [a,b]=['release7','release8'].map(name=>t.cases.find(r=>r.name===name))
    if(a.y.hash===b.y.hash)continue
    eq(a.y.win,b.y.win);eq(a.y.timeout,b.y.timeout)
    calendar.push([t.i,t.seat,a.anyWind[0]??null,b.anyWind[0]??null,a.y.win])
  }
  const real=calendar.filter(t=>t[2]===7&&t[3]===8)
  eq([calendar.length,real.length,real.filter(t=>t[4]).length],[8,5,3])
  eq(calendar.filter(t=>t[3]!==8).map(t=>t.slice(0,4)),[[7515,0,7,7],[7515,1,7,null],[6846,0,7,11]])
})
test('the third wind actually restores the two archers that finish the attack',()=>{
  const {cut,unable,early,wait}=get(root,'wind')
  eq([cut,unable,early.y.win,wait.y.win],[128,true,false,true])
  eq(early.history.find(q=>q.offset===cut).before,wait.history.find(q=>q.offset===cut).before)
  eq(wait.attackers.map(t=>[t.id,t.gap,t.before,t.after]),[[14,3,0,6],[15,2,0,6]])
  eq(wait.shots.map(t=>[t.id,t.spent,t.hp,t.remaining]),[[11,1,48,26],[14,3,26,11],[15,3,11,0]])
  const stock=wait.history.find(t=>t.round===8&&t.action.op==='craft')
  eq(['wood','gem','crystal'].map(k=>stock.before.stockpile[k]-stock.after.stockpile[k]),[4,2,3])
})
