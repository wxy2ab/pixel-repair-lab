import test from 'node:test'
import assert from 'node:assert/strict'
import {M,createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../scripts/mistvale-v12b-runtime.mjs')
await import('../games/mistvale/v12-balance.js')
await import('../games/mistvale/v12-triad.js')

const setup={seed:142000102,size:3,races:[3,2,5],fog:'all',mode:'city',project:'trade',
  victory:'eliminate',townLimits:{actions:1,trade:1}}
const end={kind:'end'}
test('both triad plans issue legal limited-budget orders for all six rosters',async()=>{
  for(const k of [0,1])for(const races of [[0,1,2],[3,4,5]]){
    const game=createFFA({...setup,races})
    try{
      for(const seat of [0,1,2]){
        const initial=game.view()
        assert.equal(game.side,seat)
        const before=structuredClone(initial)
        const t=M.v12Triad(initial,k)
        const asyncTurn=await M.v12Triad(initial,k,true,()=>true)
        assert.deepEqual(initial,before)
        assert.equal(await M.v12Triad(initial,k,true,()=>false),null)
        assert.equal(t.next({...initial,round:2}),null)
        assert.equal(t.next({...initial,side:1}),null)
        assert.equal(t.next({...initial,phase:'lost'}),null)
        assert.ok(Number.isFinite(t.samples)&&Number.isFinite(t.commands))
        let n=0
        while(game.side===seat){
          assert.ok(++n<=60)
          const v=game.view(),a=t.next(v)
          assert.deepEqual(a,asyncTurn.next(v))
          assert.ok(game.act(a))
          assert.ok(M.townCounts(game.s).actions<=1&&M.townCounts(game.s).trade<=1)
        }
        assert.ok(n>1)
      }
    }finally{game.dispose()}
  }
})

test('triad openings do not depend on unrevealed rival armies or resources',()=>{
  const game=createFFA(setup)
  try{
    const a=game.s,b=structuredClone(a)
    b.rng=19
    b.eco.rng=51
    b.gold[1]+=999
    for(const u of b.units)if(u.side&&!M.explored(b,u))u.hp=1
    for(const k of [0,1]){
      assert.deepEqual(M.v12Triad(a,k).next(a),M.v12Triad(b,k).next(b))
    }
  }finally{game.dispose()}
})

test('a lone invader can still be targeted after its commander is gone',()=>{
  for(const k of [0,1]){
    const game=createFFA({...setup,mode:'war',fog:'off'})
    try{
      const {s}=game,invader=s.units.find(u=>u.side===1&&u.type!=='leader')
      s.units=s.units.filter(u=>!u.side||u===invader)
      Object.assign(invader,M.recruitCells(s)[0],{hp:1})
      s.round=12
      const turn=M.v12Triad(game.view(),k)
      let attacked=false
      for(let i=0;i<30&&s.phase==='playing';i++){
        const a=turn.next(game.view())
        if(a.kind===end.kind)break
        if(a.kind==='attack'&&a.target===invader.id)attacked=true
        assert.ok(game.act(a))
      }
      assert.ok(attacked)
      assert.equal(game.result().winner,0)
    }finally{game.dispose()}
  }
})

test('a constrained city buys the missing material and waits until the next town action to build',()=>{
  for(const k of [0,1]){
    const game=createFFA(setup)
    try{
      const {s}=game
      s.round=15
      s.eco.projects[0]={type:'trade',level:1,round:13}
      s.eco.sites[M.economy.plotIndex(s,'market')]={side:0,type:'market',branch:0,level:1}
      s.eco.stocks[0].gem=0
      const t=M.v12Triad(game.view(),k),a=t.next(game.view())
      assert.equal(a.op,'buy')
      assert.equal(a.type,'gem')
      game.act(a)
      assert.equal(M.townBlocked(s,'project'),'actions')
      assert.notEqual(t.next(game.view()).kind,'economy')
      for(let i=0;i<3;i++)game.act(end)
      const next=M.v12Triad(game.view(),k).next(game.view())
      assert.equal(next.op,'project')
      assert.equal(next.type,'trade')
      game.act(next)
      assert.equal(M.projectLevel(s),2)
    }finally{game.dispose()}
  }
})

test('after visiting every known keep the fastest available patrol sweeps unexplored terrain',()=>{
  for(const k of [0,1]){
    const game=createFFA({...setup,mode:'war'})
    try{
      const {s}=game
      s.round=13
      for(const p of M.mapOf(s).spawns.filter(p=>p.side&&p.type==='leader')){
        M.revealFog(s,null,[{kind:'strike'}],p)
      }
      s.units=s.units.filter(u=>!u.side||u.type!=='leader')
      const v=game.view()
      assert.ok(v.units.every(u=>!u.side))
      assert.ok(!M.v7Context(v).ranked.some(g=>g.goal))
      const a=M.v12Triad(v,k).next(v)
      assert.equal(a.kind,'move')
      assert.ok(game.act(a))
      const dark=t=>t.fog[0].split('1').length
      assert.ok(dark(game.view())<dark(v))
    }finally{game.dispose()}
  }
})
