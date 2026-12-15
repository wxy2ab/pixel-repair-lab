import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v12d-runtime.mjs'
import {createLeague,playLeague} from '../scripts/mistvale-league.mjs'
await import('../games/mistvale/v13-economy.js')

const opening={seed:400000000,size:3,fog:'all',richness:1,race:0,opponent:1}

test('All six opening budgets obey a shared one-action and one-trade limit',()=>{
  for(let race=0;race<6;race++){
    const game=createLeague({...opening,race,townLimits:{actions:1,trade:1}})
    try{
      const {s}=game
      const before=structuredClone(s),turn=M.v13SupplyTurn(s)
      assert.equal(turn.next({...s,side:1}),null)
      assert.equal(turn.next({...s,phase:'lost'}),null)
      assert.equal(turn.next({...s,round:s.round+1}),null)
      assert.deepEqual(s,before)
      let town=0,hire=0
      for(let i=0;game.side===0;i++){
        assert.ok(i<60)
        const a=turn.next(s)
        if(a.kind==='economy'){
          assert.ok(M.economy.quote(s,a))
          town++
        }
        if(a.kind==='recruit'){
          const cost=M.stats(M.twilightUnit(s,{type:a.type,side:0})).cost
          assert.ok(s.gold[0]>=cost)
          hire++
        }
        assert.ok(game.act(a))
        assert.ok(M.townCounts(s).actions<=1&&M.townCounts(s).trade<=1)
      }
      assert.equal(town,1)
      assert.ok(hire>=1)
    }finally{game.dispose()}
  }
})

test('Changing invisible enemies and private cash leaves all opening orders intact',()=>{
  const game=createLeague(opening)
  try{
    const {s}=game,normal=M.v13SupplyTurn(s),other=M.v13SupplyTurn(s)
    let count=0
    while(game.side===0){
      const shadow=structuredClone(s)
      shadow.gold[1]=99999
      for(const u of shadow.units)if(u.side&&!M.explored(shadow,u))u.hp=1
      shadow.seed=shadow.rng=shadow.eco.rng=100
      const before=structuredClone(s)
      assert.deepEqual(M.v13Economy(s),M.v13Economy(shadow))
      const a=normal.next(s)
      assert.deepEqual(a,other.next(shadow))
      assert.deepEqual(s,before)
      assert.ok(++count<100&&game.act(a))
    }
    assert.ok(count>4)
    const fallback={kind:'end'}
    assert.equal(M.v13Economy({...s,side:1},fallback),fallback)
  }finally{game.dispose()}
})

test('An open market pays for upgrades, a long march and repeat fire under live rules',()=>{
  const purchases=[],used=[]
  const result=playLeague(opening,[s=>M.v13SupplyTurn(s),s=>M.v12dTurn(s)],null,(s,seat,a)=>{
    if(seat)return
    if(a.kind==='economy'){
      assert.ok(M.economy.quote(s,a))
      purchases.push(a)
    }
    if(a.kind==='use')used.push(a.item)
  })
  assert.ok(purchases.some(a=>a.op==='upgrade'&&a.type==='market'&&a.branch===2))
  assert.ok(purchases.some(a=>a.op==='craft'&&a.type==='skyhorn'))
  assert.ok(used.includes('skyhorn'))
  assert.ok(used.includes('elixir')||used.includes('tailwind'))
  assert.equal(result.winner,0)
})
