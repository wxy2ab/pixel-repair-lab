import test from 'node:test'
import assert from 'node:assert/strict'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {M} from '../scripts/mistvale-v13-runtime.mjs'
import {sha,src,rows} from '../scripts/mistvale-parallel.mjs'
await import('../games/mistvale/v131-economy.js')

test('Economic trials pair all three arms on separate training maps with replayable policies',()=>{
  const dir=new URL('../training/mistvale/q-v131/economy/',import.meta.url)
  const source=src(new URL('../scripts/explore-mistvale-v131-economy.mjs',import.meta.url))
  const seeds=new Set()
  for(const batch of [0,1]){
    const file=ext=>new URL('batch-'+batch+'.'+ext,dir)
    const meta=JSON.parse(src(file('json')))
    assert.equal(sha(source+src(file('js'))),meta.stamp)
    assert.equal(sha(src(file('jsonl'))),meta.sha256)
    const games=rows(file('jsonl'))
    assert.equal(games.length,3*meta.count)
    const wins=[0,0,0]
    for(let i=0;i<games.length;i+=3){
      const {config,seat,terrainHash}=games[i]
      assert.ok(!seeds.has(config.seed)&&config.seed>=550000000&&config.seed<555000000)
      seeds.add(config.seed)
      for(let j=0;j<3;j++){
        const g=games[i+j]
        assert.equal(g.arm,j-1)
        assert.deepEqual(g.config,config)
        assert.equal(g.seat,seat)
        assert.equal(g.terrainHash,terrainHash)
        assert.match(g.actionsSHA256,/^[0-9a-f]{64}$/)
        wins[j]+=+(g.result.winner===seat)
      }
    }
    assert.deepEqual(meta.panels.map(p=>p.wins),wins)
  }
})

test('All factions can draft and spend the opening town budget under shared caps',()=>{
  for(let race=0;race<6;race++)for(const k of [0,1]){
    const actions=1+race%3
    const townLimits={actions,trade:1,...(actions===3?{build:1,train:1,craft:1}:{})}
    const game=createFFA({seed:554500000+race,size:3,richness:1+race%3,
      races:[race,(race+1)%6,(race+2)%6],fog:'all',mode:'city',victory:'eliminate',
      project:'either',buildings:6,townLimits})
    try{
      const s=game.view()
      const turn=M.v131Economy(s,k)
      const hidden=M.v131Economy(s,k)
      assert.equal(turn.next({...s,side:1}),null)
      assert.equal(turn.next({...s,phase:'lost'}),null)
      assert.equal(turn.next({...s,round:2}),null)
      let draft=0,paid=0
      for(let i=0;;i++){
        assert.ok(i<100)
        const live=game.view(),before=structuredClone(live)
        const alt=structuredClone(live)
        alt.gold[1]+=10000
        alt.eco.stocks[2].gem+=100
        alt.rng=alt.eco.rng=789
        const a=turn.next(live)
        assert.deepEqual(a,hidden.next(alt))
        assert.deepEqual(live,before)
        if(a.kind==='economy'){
          assert.ok(M.economy.quote(live,a))
          paid++
        }
        if(a.kind==='recruit'){
          const rank=M.stats(M.twilightUnit(live,{side:0,type:a.type}))
          assert.ok(rank.cost<=live.gold[0])
          assert.ok(rank.reach>=3)
          draft++
        }
        assert.ok(game.act(a))
        if(a.kind==='end')break
        const n=M.townCounts(game.view())
        for(const [item,max] of Object.entries(townLimits))assert.ok(n[item]<=max)
      }
      assert.ok(paid>0&&paid<=actions)
      assert.ok(draft>0)
    }finally{game.dispose()}
  }
})
