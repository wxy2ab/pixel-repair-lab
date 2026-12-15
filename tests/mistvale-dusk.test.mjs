import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v12c-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v12-dusk.js')

const setup={seed:142000186,size:3,races:[1,3,4,2],richness:1,fog:'all',mode:'city',
  project:'trade',victory:'eliminate',townLimits:{actions:1,trade:1}}
const end={kind:'end'}
function finishTurn(game,k){
  const s=game.view(),turn=M.v12Dusk(s,k)
  const actions=[]
  do{
    const a=turn.next(game.view())
    actions.push(a)
    assert.ok(actions.length<100)
    assert.ok(game.act(a))
    if(!game.side)assert.ok(M.townCounts(game.s).actions<=1&&M.townCounts(game.s).trade<=1)
  }while(game.s.phase==='playing'&&!game.side)
  return actions
}

test('Duskborn can cover an early gem shortage while recruiting from cash',async()=>{
  for(const k of [0,1]){
    const game=createFFA(setup)
    try{
      const s=game.view(),before=structuredClone(s)
      const next=await M.v12Dusk(s,k,true,()=>true)
      assert.equal(await M.v12Dusk(s,k,true,()=>false),null)
      assert.equal(next.next({...s,side:2}),null)
      assert.equal(next.next({...s,round:9}),null)
      assert.equal(next.next({...s,phase:'lost'}),null)
      assert.deepEqual(s,before)
      const first=next.next(s)
      const actions=finishTurn(game,k)
      assert.deepEqual(first,actions[0])
      assert.equal(first.op,'build')
      assert.equal(first.type,'academy')
      assert.equal(actions.filter(a=>a.kind==='economy').length,1)
      assert.ok(actions.some(a=>a.kind==='recruit'&&a.type==='archer'))
      for(let i=0;i<3;i++)game.act(end)
      assert.equal(finishTurn(game,k)[0].type,'market')
    }finally{game.dispose()}
  }
})

test('Duskborn opening orders do not change with hidden enemy HP and reserves',()=>{
  const game=createFFA(setup)
  try{
    const a=game.s,b=structuredClone(a)
    for(const u of b.units.filter(u=>u.side&&!M.explored(b,u)))u.hp=1
    b.gold[3]=1000
    b.eco.stocks[2].crystal=0
    for(const k of [0,1])assert.deepEqual(M.v12Dusk(a,k).next(a),M.v12Dusk(b,k).next(b))
  }finally{game.dispose()}
})

test('Garrison holds through early daylight, the forward column recruits more fliers',()=>{
  const wings=[]
  for(const k of [0,1]){
    const game=createFFA({...setup,mode:'war',victory:'leaders'})
    try{
      for(let i=0;i<5;i++){
        finishTurn(game,k)
        for(let j=0;j<3;j++)game.act(end)
      }
      const us=game.view().units.filter(u=>!u.side),lord=us.find(u=>u.type==='leader')
      if(!k)assert.ok(us.every(u=>M.distance(u,lord)<=5))
      wings.push(us.filter(u=>u.type==='wispwing').length)
    }finally{game.dispose()}
  }
  assert.ok(wings[1]>wings[0])
})

test('A nearby remnant is targeted after all enemy commanders fall',()=>{
  for(const k of [0,1]){
    const game=createFFA({...setup,fog:'off',mode:'war'})
    try{
      const {s}=game
      const foe=s.units.find(u=>u.side===1&&u.type!=='leader')
      s.units=s.units.filter(u=>!u.side||u===foe)
      Object.assign(foe,M.recruitCells(s)[0],{hp:1})
      s.round=7
      assert.ok(finishTurn(game,k).some(a=>a.kind==='attack'&&a.target===foe.id))
      assert.equal(game.winner,0)
    }finally{game.dispose()}
  }
})

test('Both Duskborn plans reserve a town action for an unfinished trade route',()=>{
  for(const k of [0,1]){
    const game=createFFA(setup)
    try{
      const {s}=game
      s.round=M.mapOf(s).limit-2
      s.eco.projects[0]={type:'trade',level:1,round:10}
      const index=M.economy.plotIndex(s,'market')
      s.eco.sites[index]={side:0,type:'market',branch:0,level:1}
      s.eco.stocks[0].gem=0
      const a=finishTurn(game,k)
      assert.equal(a[0].op,'buy')
      assert.equal(a[0].type,'gem')
      assert.equal(a.filter(t=>t.kind==='economy').length,1)
      for(let i=0;i<3;i++)game.act(end)
      const v=game.view(),b=M.v12Dusk(v,k).next(v)
      assert.equal(b.op,'project')
      assert.equal(b.type,'trade')
      assert.ok(game.act(b))
      assert.equal(M.projectLevel(s),2)
    }finally{game.dispose()}
  }
})
