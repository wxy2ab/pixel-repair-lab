// Only pure entry points. No training or development archives are needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import {selector,ballot} from '../scripts/mistvale-evolution-routing-policy.mjs'
import {learn} from '../scripts/mistvale-evolution-routing-learn.mjs'
import {choose} from '../scripts/mistvale-evolution-routing-eval.mjs'
import {report} from '../scripts/mistvale-evolution-campaign-stats.mjs'

const gate=(weights={},margin=.025)=>({version:1,weights,margin})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-11,a+' != '+b)
function menu(family='strike',type='guild'){
  const c={sides:3,fog:1,limited:0,city:1,troops:6,foes:2}
  const x={...c,reserve:70,saving:-15,yield_gold:1,yield_wood:3,
    visible:1,near:9,ready:4,guarded:2,span:3,loss:.25,kill:.5,lord:1,
    reach:3,power:30,heal:5}
  return {kind:'edit-'+family,choice:1,plans:[
    {name:'keep',x:c},
    {name:family==='axis'?'redirect':'alternate',x,plan:{actions:[{type}]}}
  ]}
}
function row(i,seat,players,baseWin,sharedWin,proposal=menu()){
  const hash='synthetic-'+i+'-'+seat
  const base={hash,win:baseWin,timeout:false}
  const shared=proposal?{hash:hash+'-other',win:sharedWin,timeout:false}:{...base}
  return {id:'board-'+i,i,seat,players,base,shared,menu:proposal}
}

test('The first disagreement commits the entire branch even if later scores would switch it',()=>{
  const m=menu(),other=menu('axis')
  for(const accept of [true,false]){
    const g=gate({'family/strike':accept?1:-1,'family/axis':accept?-1:1})
    const calls=[],votes=[]
    function primary(kind,plans,natural){
      calls.push([kind,natural])
      if(calls.length===1)return natural
      return 1-natural
    }
    const select=selector({gate:g},primary,e=>votes.push(e))
    assert.equal(select(other.kind,other.plans),0)
    assert.equal(votes.length,0)
    assert.equal(select(m.kind,m.plans),Number(accept))
    assert.equal(select(other.kind,other.plans),Number(accept))
    assert.equal(select(other.kind,other.plans,1),Number(!accept))
    assert.equal(calls.length,accept?4:2)
    assert.deepEqual(votes,[ballot(g,m)])
    assert.equal(ballot(g,other).use,!accept)
  }
  assert.equal(ballot(gate({bias:1},.55),m).use,false,'ties retain the original policy')
  assert.equal(ballot(gate(),null),null)
  assert.throws(()=>selector({gate:{...gate(),version:2}},()=>1))
})

test('Each family sees only its public vector, even with private fields present',()=>{
  const state=['duel','four','fog','limited','city','balance','contact','mass']
  const economic=['cash','saving','income/gold','income/wood','income/stone','income/metal','income/gem','building/guild']
  const profile=['reach','power','heal']
  for(const [family,extras] of Object.entries({
    capital:economic,build:economic,upgrade:economic,
    axis:['visible','near','ready','guarded','redirect','commit'],
    strike:['danger','finish','lord'],army:profile,promote:profile,hireHero:profile,
    bond:profile,train:[],levelHero:[]
  })){
    const m=menu(family)
    const clean=ballot(gate(),m)
    const expected=['bias','family/'+family,'invest',...state,...state.map(k=>family+'/'+k),...extras]
    assert.deepEqual(Object.keys(clean.vector).sort(),expected.sort())
    assert.ok(Object.values(clean.vector).every(Number.isFinite))
    const forbidden=['id','seat','target','seed','turn','round','map','focus','region','origin','terrain','winner']
    for(const object of [m.plans[0].x,m.plans[1].x,m.plans[1].plan.actions[0]])
      for(const k of forbidden)Object.defineProperty(object,k,{enumerable:true,get(){throw Error('Read '+k)}})
    const privateWeights=Object.fromEntries(forbidden.map(k=>[k,1e6]))
    assert.deepEqual(ballot(gate(privateWeights),m),clean)
    close(clean.vector.balance,.18)
    close(clean.vector[family+'/balance'],.22)
  }
  const econ=ballot(gate(),menu('build','unseen-building')).vector
  assert.ok(!Object.keys(econ).some(k=>k.startsWith('building/')))
  assert.equal(econ.cash,.5)
  assert.equal(econ.saving,-.5)
  assert.equal(econ['income/wood'],.4)
  for(const type of ['citadel','guild','haven','market','academy','hall'])
    assert.equal(ballot(gate(),menu('capital',type)).vector['building/'+type],.55)
})

test('Per-map folds and weights match an analytic ridge solution including untriggered seats',()=>{
  // All vectors x are identical. A single decision on a two-seat map has
  // weight 1/2, while four opposite decisions on a four-seat map sum to 1.
  const rows=[row(0,0,2,false,true),row(0,1,2,true,true,null),
    ...Array.from({length:4},(_,s)=>row(1,s,4,true,false))]
  const fit=learn(rows)
  assert.deepEqual([fit.maps,fit.seats,fit.decisions],[2,6,5])
  const x=ballot(gate(),menu()).vector
  const q=Object.values(x).reduce((s,v)=>s+v*v,0)
  for(const {lambda,mse} of fit.validation){
    const heldOutA=-q/(lambda+q),heldOutB=.5*q/(lambda+.5*q)
    close(mse,(.5*(1-heldOutA)**2+(-1-heldOutB)**2)/1.5)
  }
  const score=ballot(fit.gate,menu()).score
  close(score,-.5*q/(fit.lambda+1.5*q))
  assert.equal(fit.lambda,32)
  assert.deepEqual(learn(rows),fit)
})

test('Empty, silent, tied and collinear training sets have a finite conservative fallback',()=>{
  const silent=[row(0,0,2,true,true,null),row(0,1,2,false,false,null)]
  for(const rows of [[],silent,[row(1,0,3,true,true)]]){
    const fit=learn(rows)
    assert.equal(fit.lambda,32)
    assert.ok(fit.validation.every(t=>t.mse===0))
    assert.ok(Object.values(fit.gate.weights).every(v=>v===0))
    assert.equal(ballot(fit.gate,menu()).use,false)
  }
  const timed=row(1,0,2,false,false)
  timed.base.timeout=true
  const good=learn([timed]),bad=learn([{...timed,base:timed.shared,shared:timed.base}])
  const gained=learn([row(1,0,2,false,true)])
  const value=fit=>ballot(fit.gate,menu()).score
  assert.ok(value(gained)>0)
  close(value(good),.1*value(gained))
  close(value(bad),-value(good))
  const duplicate=[silent[0],silent[0]]
  assert.throws(()=>learn(duplicate))
  assert.throws(()=>learn([silent[0],row(0,1,4,false,true)]))
  const invalid={...silent[0],shared:{...silent[0].shared,hash:'changed'}}
  assert.throws(()=>learn([invalid]))
  assert.throws(()=>choose([invalid],{adaptive:gate()}))
})

test('Evaluation selects one complete paired result and keeps silent seats in each map',()=>{
  const rows=[
    row(0,0,2,false,true,menu('capital')),row(0,1,2,true,false,menu('upgrade')),
    row(1,0,2,false,true,menu('build')),row(1,1,2,false,false,null)
  ]
  const picked=choose(rows,{adaptive:gate({invest:1}),veto:gate({bias:-1})})
  for(const [j,r] of picked.entries()){
    const {base,shared}=rows[j]
    assert.strictEqual(r.results.base,base)
    assert.strictEqual(r.results.shared,shared)
    assert.strictEqual(r.results.veto,base)
    assert.strictEqual(r.results.adaptive,j===3?base:shared)
    // The fixed economy comparator permits only capital and upgrade.
    assert.strictEqual(r.results.economy,j<2?shared:base)
    assert.deepEqual([r.i,r.seat,r.players],[rows[j].i,rows[j].seat,rows[j].players])
  }
  assert.equal(picked[3].family,'same')
  assert.deepEqual(picked[3].scores,{adaptive:null,veto:null})
  const arms=['base','shared','economy','adaptive','veto']
  const {all}=report(picked,arms)
  assert.deepEqual([all.maps,all.games],[2,4])
  const {adaptiveVsBase:a,economyVsBase:e,vetoVsBase:v}=all.pairs
  assert.deepEqual([a.gained,a.lost,a.net,a.changed,a.deltaPP],[2,1,1,3,25])
  assert.deepEqual(a.ci95PP,[0,50])
  assert.deepEqual([e.gained,e.lost,e.changed],[1,1,2])
  assert.deepEqual(e.ci95PP,[0,0])
  assert.equal(v.changed,0)
  assert.throws(()=>report(picked.slice(1),arms),/Incomplete/)
  assert.throws(()=>report([...picked,picked[0]],arms),/Repeated seat/)
})
