import {M} from '../scripts/mistvale-v133-runtime.mjs'
import {src} from '../scripts/mistvale-parallel.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
await import('../games/mistvale/v134-duel.js')

test('Duel candidate honours the paired draft selection and retains the multiplayer controller',()=>{
  const profile=JSON.parse(src(new URL('../training/mistvale/q-v134/duel/selection.json',import.meta.url)))
  for(const race of [1,4])for(const sides of [2,3,4]){
    const game=createFFA({races:[race,2,0,3].slice(0,sides),seed:4250342,fog:'all'})
    try{
      const s=game.view()
      const selected=sides===2&&profile.choice[race]==='prior'?M.v131Turn:M.v133Turn
      const baseline=selected(s),turn=M.v134Duel(s)
      assert.deepEqual(turn.plan,baseline.plan)
      assert.deepEqual(turn.next(s),baseline.next(s))
    }finally{game.dispose()}
  }
})

test('Non-target clans keep their V13.3 opening with no stored strategy changes',()=>{
  for(const race of [0,2,3,5]){
    const game=createFFA({races:[race,1],seed:4250342,fog:'all',townLimits:{actions:1,trade:1}})
    try{
      const s=game.view(),copy=structuredClone(s)
      assert.deepEqual(M.v134Duel(s).next(s),M.v133Turn(s).next(s))
      assert.deepEqual(s,copy)
    }finally{game.dispose()}
  }
})

test('Tide and dusk can select native ranged recruits and stay within limits',()=>{
  for(const race of [1,4])for(const mode of ['academy','cohort','blend']){
    const game=createFFA({races:[race,2],seed:482313,fog:'all',townLimits:{actions:1,trade:1}})
    try{
      const first=game.view(),original=M.recruitTypes(first),d=M.v134DuelPilot(first,mode)
      let hired=0
      for(let i=0;i<64;i++){
        const s=game.view(),a=d.next(s)
        assert.ok(a)
        if(a.kind==='end')break
        if(a.kind==='recruit'){
          assert.ok(original.includes(a.type))
          assert.ok(M.stats(M.twilightUnit(s,{type:a.type,side:0})).cost<=s.gold[0])
          if(mode==='cohort')assert.equal(a.type,race===1?'archer':'reefbow')
          hired++
        }
        game.act(a)
        const used=M.townCounts(game.view())
        assert.ok(used.actions<=1&&used.trade<=1)
      }
      assert.ok(hired>0)
    }finally{game.dispose()}
  }
})
