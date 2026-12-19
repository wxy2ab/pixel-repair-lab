import test from 'node:test'
import assert from 'node:assert/strict'
import {profile,clipping,energy,residual,trainingPages,audit} from '../scripts/mistvale-evolution-inlet-lance-feature-audit.mjs'
const eq=assert.deepEqual

test('empirical quantiles use sorted observations, finite values and population variance',()=>{
  const values=[3,1,3,1]
  const t=profile(values)
  eq([t.min,t.p50,t.p95,t.max,t.sd,t.unique,t.modeSeats],[1,1,3,3,1,2,2])
  eq(values,[3,1,3,1])
  eq(profile(Array(31).fill(.3)).sd,0)
  assert.throws(()=>profile([NaN]))
  assert.throws(()=>profile([]))
})

test('exact boundary observations are distinct from clipping and paired collisions',()=>{
  const t=clipping([-2,-1,0,1,1,3],[-1,-1,0,1,1,1])
  eq([t.low,t.high,t.n,t.boundary,t.distinguishable,t.lost],[1,1,2,5,14,3])
  const v=clipping([.5,2,2],[.5,1,1])
  eq([v.n,v.lost,v.lostPercent],[2,0,0])
  assert.throws(()=>clipping([.5],[1]))
})

test('a tiny affine signal can retain all levels while losing centered energy',()=>{
  const x=[0,.2,.5,.8],w=[1.5,1,.75,.75]
  const compressed=x.map(t=>(t-30)/40),full=x.map(t=>2*t-1)
  eq(clipping(compressed,compressed).lost,0)
  assert.ok(Math.abs(energy(full,w)/energy(compressed,w)-6400)<1e-7)
  eq(energy([.3,.3],[1,.75]),0)
})

test('conditional comparisons ignore pairs from different contexts',()=>{
  const rows=[['a',3],['a',4],['a',4],['b',6],['b',6]].map(([k,z])=>({k,x:{z}}))
  const t=residual(rows,'z',r=>r.k,()=>1)
  eq([t.groups,t.distinguishable,t.lost,t.lostPercent],[1,2,2,100])
})

test('consume exactly 17 training pages without requesting calibration rows or terminal outcomes',()=>{
  function* pages(){
    for(let j=184;j<=200;j++){
      const pairs=Array.from({length:72},(_,i)=>({view:{c:{slots:2}},terrain:j+'/'+Math.floor(i/3),
        get results(){assert.fail('terminal outcomes read')}}))
      yield {tag:'grid-'+j,group:'train',pairs}
    }
    assert.fail('read beyond grid-200')
  }
  const t=trainingPages(pages())
  eq([t.pages.length,t.views.length,t.maps],[17,1224,408])
  assert.throws(()=>trainingPages([{tag:'grid-184',group:'cal',pairs:Array(72)}]))
  assert.throws(()=>trainingPages([]))
})

test('both frozen projections match all opening inputs of the 1,224 SEARCH training seats',async()=>{
  const {pair,market,raw,estimates,conditional,fog}=await audit()
  eq([Object.keys(raw).length,Object.keys(pair).length,Object.keys(market).length],[188,32,12])
  eq([raw.contactCover.n,raw.contactCover.unique,pair.contactCover.output.unique],[1224,755,755])
  assert.ok(pair.contactCover.energy<.03)
  eq(fog.all.contactCover.zero,403)
  eq([pair.army_bonus.clipping.n,pair.army_bonus.output.unique,raw.army_bonus.unique],[541,3,16])
  eq([pair.terrain_nearCover.clipping.n,market.terrain_nearCover.clipping.n],[637,637])
  eq([pair.matrix_ownGround.clipping.n,market.matrix_ownGround.clipping.n],[490,520])
  eq([market.matrix_danger.output.unique,pair.matrix_buffs.output.unique],[1,9])
  eq([pair.eta.clipping.n,pair.eta.clipping.lost],[406,0])
  eq([raw.army_healing.variableRaces,raw.army_shielded.variableRaces],[0,3])
  eq([estimates.win.pre.n,estimates.win.clipping.n,estimates.timeout.clipping.n],[4896,425,0])
  eq([conditional.bonusGivenRaceAndBuffs.lost,conditional.enemyGivenPlayersAndFog.lost],[1833,35288])
})
