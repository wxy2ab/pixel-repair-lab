import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {read,facts,root} from '../scripts/mistvale-evolution-inlet-shoal-ffa.mjs'
import {report} from '../scripts/mistvale-evolution-inlet-shoal-ffa-report.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
test('Attribution follows recruit and hero order, never treats attacks on us as rival combat',()=>{
  const trace=[[1,1,{kind:'recruit'}],[2,2,{kind:'hireHero'}],[1,5,{kind:'attack',id:19,target:20}],
    [0,6,{kind:'attack',id:1,target:13}],[1,7,{kind:'attack',id:7,target:1}]]
  const f=facts(trace,3,0)
  eq([f.third,f.own,f.third10,f.incoming,f.enemyFirst,f.lordAttacked,f.targetBusy],[5,6,1,1,1,7,true])
  assert.throws(()=>facts([[0,1,{kind:'attack',id:7,target:1}]],3,0),/actor/)
  assert.throws(()=>facts([[0,1,{kind:'attack',id:1,target:2}]],3,0),/target/)
})
test('Whole batches, paired policy contrasts and no censoring of missing contact',()=>{
  const rows=read(),r=report()
  eq(get(root,'report'),r)
  eq(digest(r),'cfb8814756f942dbc626a6fdb9e161a186aa3b83614c8d618be7a49ed1a7797b')
  eq([r.maps,r.seats,rows.length],[648,2268,2268])
  eq(rows.filter(t=>t.x5).length,378)
  eq(r.groups['eliminate/open/3'].traces.raid.firstRivals.n,145)
  const x=r.route.all
  eq([x.all.wins,x.all.base,x.all.gained,x.all.lost],[144,108,60,24])
  eq([x.bySeats[3].raid.net,x.bySeats[4].raid.net,x.bySeats[4].sustain.net],[-14,36,-43])
})
