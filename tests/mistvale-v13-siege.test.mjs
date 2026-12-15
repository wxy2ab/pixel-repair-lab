import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v12d-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v13-siege.js')

const setup={seed:410000000,races:[0,1,2],size:3,fog:'all',mode:'war',victory:'leaders',richness:1}

test('Siege defers capped maps and elimination to the general controller',()=>{
  for(const opts of [{townLimits:{actions:1,trade:1}},{victory:'eliminate'}]){
    const game=createFFA({...setup,...opts})
    try{assert.equal(M.v13Siege(game.view()),null)}finally{game.dispose()}
  }
})

test('The siege opener ignores concealed opponents, cash and future rolls',()=>{
  const game=createFFA(setup)
  try{
    const normal=M.v13Siege(game.view()),other=M.v13Siege(game.view())
    const {s}=game
    assert.equal(normal.next({...s,side:1}),null)
    assert.equal(normal.next({...s,round:s.round+1}),null)
    assert.equal(normal.next({...s,phase:'won'}),null)
    let steps=0
    while(game.side===0){
      const v=game.view(),clone=structuredClone(s)
      for(const u of clone.units)if(u.side&&!M.explored(clone,u))u.hp=1
      clone.gold[1]=clone.gold[2]=10000
      clone.seed=clone.rng=clone.eco.rng=0
      const before=structuredClone(v)
      const a=normal.next(v)
      assert.deepEqual(before,v)
      assert.deepEqual(a,other.next(clone))
      assert.ok(++steps<=210&&game.act(a))
    }
  }finally{game.dispose()}
})

test('With no remaining contacts the city route can still finish all required stages',()=>{
  const game=createFFA({...setup,mode:'city',buildings:6,project:'beacon',fog:'off'})
  try{
    const {s}=game
    s.units=s.units.filter(u=>!u.side)
    s.gold[0]=1000
    for(const k of Object.keys(s.eco.stocks[0]))s.eco.stocks[0][k]=100
    const driver=M.v13Siege(game.view())
    for(let i=0;i<90&&s.phase==='playing';i++){
      const a=driver.next(game.view())
      assert.ok(a&&game.act(a))
      if(a.kind==='end')break
    }
    assert.ok(M.ecoCount(s,0)>=6)
    assert.equal(M.projectLevel(s,0),3)
    assert.ok(game.result().city[0].complete)
  }finally{game.dispose()}
})
