// Training-prefix probes only. Replace one command, inspect the next
// stationary public frame, then discard that branch. No outcome labels,
// future decisions or development maps enter the score comparison.
import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {source} from '../scripts/mistvale-evolution-fork-source.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {proposal} from '../scripts/mistvale-evolution-horizon-policy.mjs'
import {dir,frozen} from '../scripts/mistvale-evolution-decision-fit.mjs'
import {state} from '../scripts/mistvale-evolution-decision-state.mjs'
import {score,vector,choose,decisionTurn} from '../scripts/mistvale-evolution-decision-policy.mjs'

const M=runtime(),manifest=join(root,'training/mistvale/evolution/board/adjacent-128.json')
const skip=existsSync(join(dir,'summary.json'))&&existsSync(manifest)?false:'Frozen training archives unavailable'
const changed=(a,b)=>Object.keys(a).filter(k=>a[k]!==b[k])
let db,gate
function setup(t){
  db??=source('7',{worker:true})
  const {model,summary}=frozen()
  assert.equal(summary.model,'9ae587bfe293d56591b1e35f42a725ba2e4cb29c4ee6804fed8e394dba78504c')
  gate=model.gate
  assert.equal(gate.threshold,.05)
  assert.equal(gate.arms.length,7)
  t.after(installKnownForts(M))
}

function pair(i,offset,actions,inspect,cost){
  const {proof:{row,pool},base}=db.load(db.tasks[i]),g=open(row.config)
  const view=()=>{const v=g.view();v.config.seed=0;return v}
  try{
    assert.equal(g.s.rng>>>0,base.combat)
    for(const [seat,round,action] of base.trace.slice(0,offset)){
      assert.equal(g.side,seat)
      assert.equal(g.s.round,round)
      g.act(action)
    }
    assert.equal(g.side,row.seat)
    assert.deepEqual([g.side,g.s.round],base.trace[offset].slice(0,2))
    const saved=g.snapshot()
    return actions.map(a=>{
      g.restore(saved)
      const before=view()
      if(a.kind==='move'){
        const p=M.moves(before,a.id,false).find(t=>!M.distance(t,a))
        assert.equal(p.cost,cost)
      }
      assert.ok(g.act(a))
      assert.equal(g.side,row.seat)
      const v=view(),x=state(M,v),z=vector(gate.fields,x,{})
      assert.deepEqual(Object.keys(x).sort(),gate.fields)
      assert.equal(gate.fields.length,131)
      assert.equal(z.length,173)
      // Fixed empty proposal features are a diagnostic of score sensitivity,
      // never a legal menu. Only inspect() below can test an actual proposal.
      const probe=Object.fromEntries(gate.arms.map(k=>[k,score(gate,k,x,{})]))
      return {x,z,probe,...inspect({before,a,v,x,pool})}
    })
  }finally{g.dispose()}
}

test('7-18 equal cash, distinct upgrade menus and scores, same fresh decision',{skip},t=>{
  setup(t)
  const sell=type=>({kind:'economy',op:'sell',type,amount:1})
  const market={kind:'economy',op:'upgrade',type:'market',index:8,branch:2}
  const [gem,crystal]=pair(18,347,[sell('gem'),sell('crystal')],({before,v,x,pool})=>{
    assert.equal(before.round,7)
    assert.equal(x.gold,19)
    assert.equal(x.income,10)
    // Start both controllers with empty memory after the forced trade.
    // The original prefix could have consumed a proposal in an earlier turn.
    const model=()=>({memory:{},weights:pool.champion})
    const original=adaptiveDriver(M,M.v1313Turn,v,model(),()=>0).next(v)
    assert.deepEqual(original,{kind:'economy',op:'build',type:'hall'})
    const offers={},scores={}
    for(const arm of gate.arms){
      const o=proposal(M,v,original,arm,0)
      if(!o)continue
      assert.ok(M.economy.quote(v,o.action))
      offers[arm]=o
      scores[arm]=score(gate,arm,x,o.features)
    }
    assert.equal(choose(gate,x,offers),null)
    const fresh=decisionTurn(M,M.v1313Turn,v,model(),gate,()=>assert.fail('Unexpected intervention'))
    assert.deepEqual(fresh.next(v),original)
    return {offers,scores,upgrade:M.economy.quote(v,market)}
  })
  const diff={gem:[3,4],crystal:[6,5],upgrades:[2,4],upgradeGoldGain:[0,3],
    marketReady:[0,1],marketGapGold:[5,0],marketSupplyConflict:[0,1]}
  assert.deepEqual(Object.fromEntries(changed(gem.x,crystal.x).map(k=>[k,[gem.x[k],crystal.x[k]]])),diff)
  assert.deepEqual(changed(gem.z,crystal.z).map(Number),[20,39,67,70,71,121,124,170,172])
  assert.deepEqual(changed(gem.probe,crystal.probe),gate.arms)
  assert.equal(gem.upgrade,null)
  assert.deepEqual(crystal.upgrade.cost,{stone:9,gem:4,crystal:2})
  assert.deepEqual(Object.keys(gem.offers),['reserve'])
  assert.deepEqual(Object.keys(crystal.offers),['growth','reserve'])
  assert.deepEqual(crystal.offers.growth.action,market)
  assert.deepEqual(gem.offers.reserve,crystal.offers.reserve)
  assert.deepEqual(gem.offers.reserve.action,{kind:'economy',op:'craft',type:'potion'})
  assert.equal(gem.scores.reserve.toFixed(5),'-0.04147')
  assert.equal(crystal.scores.reserve.toFixed(5),'-0.09019')
  assert.equal(crystal.scores.growth.toFixed(5),'-0.24411')
  t.diagnostic(JSON.stringify({diff,probe:[gem.probe,crystal.probe],actualOffers:[gem.scores,crystal.scores]}))
})

test('same-cost adjacent training moves affect the next observation and fixed-feature scores',{skip},t=>{
  setup(t)
  const board=read(manifest)
  assert.equal(digest(board),'3d2b22193fb0b634e071c9fb39137b9a6ee09369b5f5174595391629d4b7f68c')
  assert.equal(board.source,db.key)
  assert.equal(new Set(board.pairs.map(r=>r.i)).size,128)
  const n=process.env.MISTVALE_DECISION_FULL==='1'?128:5
  const changes=[],arms=Object.fromEntries(gate.arms.map(k=>[k,0])),fields={},widths=[]
  for(const {i,offset,seat,round,low,high,cost} of board.pairs.slice(0,n)){
    assert.equal(low.action.id,high.action.id)
    assert.equal(M.distance(low.action,high.action),1)
    assert.equal(low.remaining,high.remaining)
    assert.equal(db.tasks[i].seat,seat)
    const [l,h]=pair(i,offset,[low.action,high.action],({before,a,v})=>{
      assert.equal(before.round,round)
      assert.equal(a.kind,'move')
      const u=M.v4Visible(v).units.find(t=>t.id===a.id)
      assert.equal(M.distance(u,a),0)
      assert.equal(u.mp,low.remaining)
    },cost)
    const different=changed(l.x,h.x)
    for(const k of different)fields[k]=(fields[k]??0)+1
    const indices=changed(l.z,h.z).map(Number)
    // The final ten coordinates are paid and remaining stock by material.
    // A pickup can change both the raw resource and its residual coordinate.
    const expected=different.map(k=>gate.fields.indexOf(k)+1)
    for(const [j,k] of ['wood','stone','metal','gem','crystal'].entries())
      if(different.includes(k))expected.push(164+j*2)
    assert.deepEqual(indices,expected.sort((a,b)=>a-b),'Unexpected projection at 7-'+i)
    widths.push(indices.length)
    for(const k of changed(l.probe,h.probe))arms[k]++
    changes.push(different.length)
    if(i===0)t.diagnostic(JSON.stringify({i,different,cover:[l.x.ownCover,h.x.ownCover],hold:[l.probe.hold,h.probe.hold]}))
  }
  assert.deepEqual(changes.slice(0,5),[3,3,6,7,6])
  assert.ok(Object.values(arms).every(k=>k>=5))
  t.diagnostic(JSON.stringify({pairs:n,framesChanged:changes.filter(Boolean).length,
    vectorsChanged:widths.filter(Boolean).length,fields,arms}))
})

test('7-4 late contact reveals different exchanges even on adjacent grass of identical cost',{skip},t=>{
  setup(t)
  // Separate tactical example, outside the 128 round-five terrain pairs.
  const moves=[20,21].map(y=>({kind:'move',id:60,x:13,y,z:0}))
  assert.equal(M.distance(...moves),1)
  const [near,far]=pair(4,568,moves,({before,a,v})=>{
    assert.equal(before.round,19)
    const u=M.v4Visible(v).units.find(t=>t.id===a.id)
    assert.equal(u.type,'falcon')
    assert.equal(M.distance(u,a),0)
    assert.equal(M.mapOf(v).tiles[u.y][u.x],'.')
  },10)
  assert.equal(near.x.ownCover,far.x.ownCover)
  assert.equal(near.x.ownGround,far.x.ownGround)
  assert.deepEqual([near.x,far.x].map(x=>x.bestNet.toFixed(2)),['22.36','6.76'])
  assert.equal(near.x.safeDamage,near.x.bestNet)
  assert.equal(far.x.safeDamage,0)
  assert.deepEqual(changed(near.probe,far.probe),gate.arms)
  const fields=changed(near.x,far.x)
  t.diagnostic(JSON.stringify({moves,fields,hold:[near.probe.hold,far.probe.hold]}))
})
