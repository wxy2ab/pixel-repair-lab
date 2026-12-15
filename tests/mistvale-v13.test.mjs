import test from 'node:test'
import assert from 'node:assert/strict'
import {M,dir} from '../scripts/mistvale-v13-runtime.mjs'
import {rows,src,sha} from '../scripts/mistvale-parallel.mjs'
import {maps} from '../scripts/mistvale-v13-maps.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const file=name=>new URL(name,dir)
const json=name=>JSON.parse(src(file(name)))
const net=(layers,widths)=>{
  assert.equal(layers.length,widths.length-1)
  for(const [i,l] of layers.entries()){
    assert.equal(l.n,widths[i+1])
    assert.equal(l.w.length,l.n*(1+widths[i]))
    assert.ok(l.w.every(Number.isFinite))
    assert.equal(l.last,i===layers.length-1)
  }
}
test('Tactical generator, search labels and training/validation partition are integral',()=>{
  net(M.v13Model.combat,[44,32,16,2])
  for(const info of json('micro/metrics.json')){
    const base='micro/'+info.stage
    const meta=json(base+'.json')
    const text=gunzipSync(readFileSync(file(base+'.jsonl.gz'))).toString()
    assert.equal(sha(text),meta.sha)
    let validation=0,train=0,actions=0
    const seeds=new Set()
    for(const row of text.trim().split('\n')){
      const [seed,,cases]=JSON.parse(row)
      assert.ok(!seeds.has(seed))
      seeds.add(seed)
      if(seed%10===7)validation++
      else train+=cases.length
      actions+=cases.length
      assert.ok(cases.every(t=>t[6].length===44&&Number.isFinite(t[5])&&t[6].every(Number.isFinite)))
    }
    assert.equal(info.trainActions,train)
    assert.equal(info.validationBoards,validation)
    assert.equal(meta.positions,seeds.size)
    assert.equal(actions,meta.actions)
    assert.ok(info.meanRegret<info.greedyRegret)
  }
})
test('Self-play updates and counterfactual weights have matching source data',()=>{
  net(M.v13Model.policy,[45,24,12,4])
  for(const t of M.v13Council)net(t,[49,24,12,10])
  assert.equal(sha(JSON.stringify(M.v13Council)),json('macro/control.json').sha)
  assert.equal(sha(JSON.stringify(M.v13Model.policy)+'\n'),json('macro/release-fit.json').modelSHA256)
  const games=rows(file('macro/self.jsonl'))
  assert.ok(games.some(t=>t.policies.every(x=>x==='self')))
  assert.ok(games.some(t=>t.policies.includes('12.4')))
  assert.ok(games.some(t=>new Set(t.steps.filter(r=>r.j===0).map(r=>r.k)).size>=2))
  assert.deepEqual([...new Set(games.map(t=>t.config.sides))].sort(),[2,3,4])
})
test('Public observations, activation guards and controller versions',async()=>{
  const {races,...config}=maps('dev',3,1)[0]
  const s=M.createExpedition(M.scenario(config))
  const x=M.v13State(s)
  assert.equal(x.length,45)
  const base=M.v12dTurn(s),a=base.next(s)
  const t=M.v13Turn(s)
  assert.equal(t.plan.name,M.v13Names[t.index])
  assert.equal(await M.v13Turn(s,M.v13Model,true,()=>false),null)
  let run=true
  const driver=await M.v13Turn(s,M.v13Model,true,()=>run)
  run=false
  assert.equal(driver.next(s),null)
  assert.deepEqual(M.v12dTurn(s).next(s),a)
  const first=t.next(s)
  assert.ok(first)
  const hidden=s.units.filter(u=>u.side&&!M.explored(s,u))
  assert.ok(hidden.length>0)
  for(const u of hidden)u.hp=1
  s.rng^=654
  s.eco.rng^=346
  s.gold[1]+=30000
  assert.deepEqual(M.v13State(s),x)
  const unseen=M.v13Turn(s)
  assert.equal(unseen.index,t.index)
  assert.deepEqual(unseen.next(s),first)
  assert.equal(t.next({...s,side:1}),null)
  assert.equal(t.next({...s,round:2}),null)
  assert.equal(M.v13Turn(M.newGame(0)),null)
})
test('Every dispatch action uses engine-legal orders and finite features',()=>{
  for(const k of M.v13Names.keys()){
    const config={...maps('dev',3,1)[0],victory:'leaders',townLimits:undefined}
    const g=createFFA(config)
    try{
      const v=g.view(),q=M.v13Compare(M.v13State(v))
      assert.ok(q.every(Number.isFinite))
      const t=M.v13Driver(v,k,M.v13Model,true)
      for(let i=0;;i++){
        assert.ok(i<250)
        const action=t.next(g.view())
        assert.ok(g.act(action))
        if(action.kind==='end')break
      }
    }finally{g.dispose()}
  }
})
