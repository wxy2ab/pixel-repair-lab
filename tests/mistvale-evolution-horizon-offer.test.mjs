import test from 'node:test'
import assert from 'node:assert/strict'
import {fitOffers,timeline,pickOffer,decide} from '../scripts/mistvale-evolution-horizon-offer.mjs'
import {candidates} from '../scripts/mistvale-evolution-horizon-learn.mjs'
import {departures,planningView,summary} from '../scripts/mistvale-evolution-horizon-stay.mjs'

function row(i,rich){
  const results=Object.fromEntries(candidates.map(arm=>[arm,{changes:[],win:false,timeout:false}]))
  const features={reserve:rich?15:1,screens:2,shooters:1,saving:3,heal:0,power:12,guard:true,reach:1}
  results.hire={changes:[{offset:30,features,round:3}],win:rich,timeout:false}
  return {players:2,terrain:'map-'+i,original:{win:!rich,timeout:false},results}
}

test('wait while no positive offer exists, evaluate only currently legal alternatives',()=>{
  const spec={rules:{hire:{feature:'reserve',threshold:4,low:0,high:.2},
    growth:{value:0},line:{value:.12}}}
  const events=[[8,[{arm:'growth',x:{}}]],
    [20,[{arm:'line',x:{}},{arm:'hire',x:{reserve:6}}]],
    [30,[{get arm(){throw Error('peeked into the future')}}]]]
  assert.deepEqual(decide(spec,events),{arm:'hire',offset:20,passed:1})
  assert.equal(pickOffer(spec,[{arm:'hire',x:{reserve:3}}]),null)
  assert.throws(()=>pickOffer(spec,[{arm:'hire',x:{}}]))
  assert.equal(decide(spec,[]).arm,'keep')
})

test('learns a cash threshold without using subsequent hires as features',()=>{
  const rows=Array.from({length:32},(_,i)=>row(i,i%2===0))
  const spec=fitOffers(rows)
  assert.equal(spec.rules.hire.feature,'reserve')
  const r=row(88,true)
  r.results.hire.changes.push({get features(){throw Error('read a second order')}})
  Object.defineProperty(r.results.hire,'win',{get(){throw Error('read a label')}})
  assert.equal(decide(spec,timeline(r)).arm,'hire')
  assert.equal(decide(spec,timeline(row(88,false))).arm,'keep')
  for(const r of rows)r.terrain='same'
  assert.equal(fitOffers(rows).rules.hire.value,0)
})

test('restrict movement of one friendly actor without mutating the world or other units',()=>{
  const units=[{side:0,id:4,mp:2,acted:false},{side:1,id:4,mp:6},{side:0,id:2,mp:2}]
  const v={units},shadow=planningView(v,4)
  assert.equal(shadow.units[0].mp,0)
  assert.equal(shadow.units[0].acted,false)
  assert.equal(planningView(v,4,true).units[0].acted,true)
  assert.equal(units[0].mp,2)
  assert.equal(units[0].acted,false)
  assert.equal(shadow.units[1],units[1])
  assert.equal(shadow.units[2],units[2])
})

test('count a second move only during the same turn and retain untouched controls',()=>{
  const action={kind:'move',id:4,x:9,y:3}
  const trace=[action,{kind:'attack',id:4},{...action,id:3},{...action,x:10},
    {...action,x:11},{kind:'end'}].map(a=>[1,2,a])
  const changes=[{offset:0,round:2,action}]
  trace.push([1,3,action])
  assert.deepEqual(departures(trace,changes,1),[3])
  assert.deepEqual(departures(trace.slice(0,3).concat(trace.slice(5)),changes,1),[])
  const t={original:{win:false},hold:{win:false},stay:{win:true},changes:1,
    departures:[3],interventions:[{action:{kind:'attack',id:4},unit:4}]}
  const s=summary([t,{...t,stay:t.hold,departures:[],interventions:[]}])
  assert.deepEqual([s.seats,s.changed,s.blocked,s.unique,s.gained,s.lost],[2,1,1,1,1,0])
})
