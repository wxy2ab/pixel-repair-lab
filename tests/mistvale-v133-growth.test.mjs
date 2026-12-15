import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v131-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v133-growth.js')

function budget(s,u){
  return structuredClone({gold:s.gold,stocks:s.eco.stocks,used:M.townCounts(s),mp:u.mp,
    acted:u.acted,commands:s.commands,round:s.round,seat:s.seat})
}

test('A default FFA lord without a stored hero can borrow longer range once and still act',()=>{
  for(let race=0;race<6;race++){
    const game=createFFA({race,sides:2,fog:'all',townLimits:{actions:1,trade:1}})
    try{
      const {s}=game,lord=s.units.find(u=>!u.side&&u.type==='leader')
      const before=budget(s,lord),reach=M.stats(lord).reach
      assert.equal(lord.hero,undefined)
      const cmd=M.v133Growth(game.view())
      assert.equal(cmd.kind,'bond')
      assert.equal(cmd.id,lord.id)
      assert.ok(game.act(cmd))
      assert.ok(M.stats(lord).reach>reach)
      assert.equal(M.v133Growth(game.view()),undefined)
      assert.deepEqual(budget(s,lord),before)
    }finally{game.dispose()}
  }
})

test('XP and talent picks stop before level 26 and never consume resources or refresh a spent action',()=>{
  const game=createFFA({sides:2,townLimits:{actions:1,trade:1}})
  try{
    const {s}=game,lord=s.units.find(u=>!u.side&&u.type==='leader')
    M.gainHeroXP(lord,99999)
    lord.mp=0
    lord.acted=true
    const before=budget(s,lord)
    for(let i=0;i<40;i++){
      const cmd=M.v133Growth(game.view())
      if(!cmd)break
      assert.ok(cmd.kind==='talent'||cmd.kind==='levelHero'&&cmd.method==='xp')
      assert.ok(game.act(cmd))
      assert.deepEqual(budget(s,lord),before)
    }
    assert.equal(M.heroInfo(lord).level,25)
    assert.equal(M.heroInfo(lord).points,0)
    assert.equal(M.v133Growth(game.view()),undefined)
  }finally{game.dispose()}
})
