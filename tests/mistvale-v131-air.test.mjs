import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {src,sha,rows} from '../scripts/mistvale-parallel.mjs'
await import('../games/mistvale/v131-air.js')

test('Drill candidates execute a legal first turn for each army without exceeding town budgets',()=>{
  for(let race=0;race<6;race++)for(const k of [0,1,2]){
    const cfg={races:[race,(race+1)%6,(race+2)%6],seed:559900000+race,size:3,fog:'all',
      townLimits:{actions:1+k,trade:1,craft:1,build:1}}
    const g=createFFA(cfg)
    try{
      const turn=M.v131Air(g.view(),k)
      for(let i=0;;i++){
        assert.ok(i<64)
        const s=g.view()
        for(const [key,cap] of Object.entries(cfg.townLimits))assert.ok(M.townCounts(s)[key]<=cap)
        const a=turn.next(s)
        assert.ok(g.act(a))
        if(a.kind==='end')break
      }
    }finally{g.dispose()}
  }
})
test('The candidate does not infer hidden soldiers from their health or treasury',()=>{
  const s=M.createExpedition(M.scenario({size:3,race:5,seed:559910000,mode:'war',sides:2,fog:'all'}))
  const masked=structuredClone(s)
  const hidden=masked.units.filter(u=>u.side&&!M.explored(masked,u))
  assert.ok(hidden.length)
  for(const u of hidden)u.hp=1
  masked.gold[1]+=1000
  for(const k of [0,1,2])assert.deepEqual(M.v131Air(s,k).next(s),M.v131Air(masked,k).next(masked))
})
test('Air training records include paired openings, archived candidates and verified traces',()=>{
  const file=f=>new URL('../training/mistvale/q-v131/air/'+f,import.meta.url)
  const seeds=new Set()
  for(const i of [0,1,2]){
    const meta=JSON.parse(src(file(i+'.json'))),data=rows(file(i+'.jsonl'))
    assert.equal(sha(src(file(i+'.js'))),meta.stamp)
    assert.equal(sha(src(file(i+'.jsonl'))),meta.sha)
    const arms=meta.arms.split(',').map(Number)
    assert.equal(data.length,Number(meta.count)*arms.length)
    for(let j=0;j<data.length;j+=arms.length){
      const {config,terrainHash,seat}=data[j]
      assert.ok(!seeds.has(config.seed))
      seeds.add(config.seed)
      assert.ok(config.seed>=555000000&&config.seed<560000000)
      for(const [p,arm] of arms.entries()){
        const row=data[j+p]
        assert.deepEqual(row.config,config)
        assert.equal(row.seat,seat)
        assert.equal(row.terrainHash,terrainHash)
        assert.equal(row.k,arm)
        assert.match(row.actionsSHA256,/^[a-f0-9]{64}$/)
        assert.notEqual(row.result.reason,'playing')
      }
    }
  }
})
