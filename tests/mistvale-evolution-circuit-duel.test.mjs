import {test} from 'node:test'
import assert from 'node:assert/strict'
import {choose,fit,groups,metrics,pick,policies,split,train} from '../scripts/mistvale-evolution-circuit-duel-fit.mjs'
import {cuts,describe,events,table} from '../scripts/mistvale-evolution-circuit-duel-report.mjs'
import {topography} from '../scripts/mistvale-evolution-circuit-duel-replay.mjs'

function fixture(index,i,same=false){
  const terrain='terrain-'+i
  return [0,1].map(seat=>{
    const high=!!(i%2)
    const won=!!(i%2)
    const results={base:{win:won},shared:{win:won},staged:{win:same?won:!won},response:{win:false}}
    const fields={players:2,contact:+high,city:0,fog:0,visible:1,choke:high?2:-2,pressure:.1}
    return {players:2,terrain,index,i,seat,fields,results}
  })
}
test('No split by seat, no repeated terrain, complete maps only',()=>{
  const a=fixture(4,0),b=fixture(5,1)
  assert.equal(groups([...a,...b]).length,2)
  assert.throws(()=>groups([a[0]]))
  assert.throws(()=>groups([a[0],a[0]]))
  assert.throws(()=>split([a[0],{...a[1],index:5},...b],4))
  assert.throws(()=>groups([...a,...b.map(t=>({...t,terrain:a[0].terrain}))]))
  assert.throws(()=>groups([...a,...b.map(t=>({...t,i:a[0].i}))]))
  assert.deepEqual(split(a.concat(b),4),{past:b,test:a})
})
test('Deploy permits the original staged driver only before direct contact',()=>{
  assert.equal(pick(policies.deploy,{players:2,contact:0}),'staged')
  assert.equal(pick(policies.deploy,{players:2,contact:1}),'shared')
  assert.equal(pick(policies.deploy,{players:3,contact:0}),'shared')
  assert.equal(pick(policies.deploy,null),'shared')
  assert.throws(()=>pick(policies.deploy,{players:2}))
  const v={players:2,contact:0}
  Object.defineProperty(v,'future',{get(){throw Error('future')}})
  assert.equal(pick(policies.deploy,v),'staged')
  assert.equal(policies.deploy.alert,false)
})
test('Map sign test treats swapped wins as ties and double gains as one improved map',()=>{
  const rows=fixture(4,0).concat(fixture(4,2))
  rows[0].results.shared.win=true
  rows[0].results.staged.win=false
  const a=metrics(choose(rows,policies),'staged')
  assert.deepEqual([a.seats,a.wins,a.gained,a.lost,a.better,a.worse,a.ties,a.signP],[4,3,3,1,1,0,1,1])
  assert.equal(a.swept,1)
})
test('A public threshold needs substantial map support and a whole held batch never affects its fit',()=>{
  const small=Array.from({length:8},(_,i)=>fixture(4,i)).flat()
  assert.equal(fit(small).adopt,false)
  const rows=Array.from({length:48},(_,i)=>fixture(4+Math.floor(i/12),i)).flat()
  const a=train(rows)
  assert.equal(a.winner,'deploy')
  assert.equal(a.summary.all.deploy.wins,96)
  assert.equal(a.summary.all.threshold.wins,96)
  const changed=structuredClone(rows)
  for(const t of changed.filter(t=>t.index===4)){
    t.results.staged.win=!t.results.staged.win
    t.results.shared.win=!t.results.shared.win
  }
  const b=train(changed)
  assert.deepEqual(a.folds[0].model,b.folds[0].model)
  assert.deepEqual(a.folds[0].records.map(t=>t.picks),b.folds[0].records.map(t=>t.picks))
  assert.throws(()=>train([...rows,...fixture(8,90)]))
})
test('Postgame contact and death timestamps use command order and include same-command losses',()=>{
  const sample={own:{offset:7,round:3},foe:{offset:7,round:3},contact:{offset:6,round:3,own:false},
    firstStrike:{offset:8,round:3},earlyIn:2,earlyOut:3}
  const e=events(sample)
  assert.deepEqual([e.who,e.first,e.beforeShot,e.delay,e.timing,e.earlyNet],
    ['simultaneous','opponent',true,0,'contactRound',-1])
  assert.equal(events({...sample,firstStrike:{offset:7}}).beforeShot,false)
  assert.equal(events({...sample,own:{offset:5,round:3}}).timing,'beforeCombat')
  assert.equal(events({...sample,own:null}).timing,'survived')
  assert.equal(events({...sample,own:null,foe:null}).who,'none')
  const original=fixture(4,0)
  const x=original.map(t=>describe({...t,stage:'deploy',round:2,selected:'staged',
    variants:Object.fromEntries(Object.entries(t.results).map(([k,v])=>[k,{...sample,...v}]))}))
  assert.equal(x[0].gap,1)
  assert.deepEqual([table(x).gained,table(x).better,table(x).lost],[2,1,0])
})
test('Retrospective terrain cut points are fixed by earlier maps only',()=>{
  const a=topography({tiles:['whfm','b.c.'],w:4,h:2})
  assert.deepEqual([a.landCover,a.high,a.blocked,a.crossing],[.25,.125,.25,.25])
  const fit=fixture(4,2).map(t=>({...t,world:a}))
  const newer=fixture(8,3).map(t=>({...t,world:{...a,landCover:.99}}))
  assert.deepEqual(cuts(fit.concat(newer)),cuts(fit))
})
