import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v12c-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v12-shoal.js')

const config={seed:141273401,size:3,races:[4,3,5],fog:'all',mode:'city',project:'trade',
  victory:'eliminate',townLimits:{actions:1,trade:1}}

test('Tidekin reserves respect player turns, visibility and the shared purchase cap',async()=>{
  for(const k of [0,1])for(const late of [false,true]){
    const game=createFFA({...config,races:late?[0,1,2,4]:config.races})
    try{
      if(late)for(let j=0;j<3;j++)game.act({kind:'end'})
      const initial=game.view(),seat=game.side
      const before=structuredClone(initial)
      const turn=M.v12Shoal(initial,k),mobile=await M.v12Shoal(initial,k,true,()=>true)
      assert.equal(await M.v12Shoal(initial,k,true,()=>false),null)
      let running=true
      const interrupted=M.v12Shoal(initial,k,false,()=>running)
      running=false
      assert.equal(await interrupted,null)
      assert.deepEqual(initial,before)
      assert.equal(turn.next({...initial,side:1}),null)
      assert.equal(turn.next({...initial,phase:'lost'}),null)
      assert.equal(turn.next({...initial,round:initial.round+1}),null)
      const original=game.s,other=structuredClone(original)
      for(const u of other.units)if(u.side&&!M.explored(other,u))u.hp=1
      other.gold[1]=9999
      assert.deepEqual(M.v12Shoal(original,k).next(original),M.v12Shoal(other,k).next(other))
      let steps=0,bought=0
      while(game.side===seat){
        const v=game.view(),a=turn.next(v)
        assert.ok(a&&++steps<100)
        assert.deepEqual(a,mobile.next(v))
        if(a.kind==='recruit'){
          const stock=v.gold[0]
          assert.ok(stock>=M.stats({type:a.type,side:0}).cost)
          bought++
        }
        assert.ok(game.act(a))
        assert.ok(M.townCounts(game.s).actions<=1)
        assert.ok(M.townCounts(game.s).trade<=1)
      }
      assert.ok(bought>0)
    }finally{game.dispose()}
  }
})

test('A wounded lord is treated before idle construction and withdrawal',()=>{
  for(const k of [0,1]){
    const game=createFFA({...config,fog:'off'})
    try{
      const {s}=game,chief=s.units.find(u=>!u.side&&u.type==='leader')
      const invader=s.units.find(u=>u.side&&u.type!=='leader')
      Object.assign(invader,M.recruitCells(s)[0])
      chief.hp-=17
      s.commands[0].points=3
      const action=M.v12Shoal(game.view(),k).next(game.view())
      assert.deepEqual(action,{kind:'order',order:'heal',id:chief.id})
      const hp=chief.hp
      game.act(action)
      assert.equal(chief.hp,hp+12)
    }finally{game.dispose()}
  }
})

test('Both Tidekin plans fund a trade route and reserve a different interception radius',()=>{
  const radius=[]
  for(const k of [0,1]){
    const game=createFFA(config)
    try{
      const lord=game.s.units.find(u=>!u.side&&u.type==='leader')
      let far=0
      for(let i=0;i<4;i++){
        const turn=M.v12Shoal(game.view(),k)
        for(let n=0;n<100;n++){
          const a=turn.next(game.view())
          if(a.kind==='move')far=Math.max(far,M.distance(lord,a))
          assert.ok(game.act(a))
          if(a.kind==='end')break
        }
        assert.equal(game.side,1)
        for(let j=0;j<2;j++)game.act({kind:'end'})
      }
      assert.equal(M.projectLevel(game.s,0),2)
      assert.equal(M.stats(lord).reach,3)
      radius.push(far)
    }finally{game.dispose()}
  }
  assert.ok(radius[0]>0&&radius[0]<=4)
  assert.ok(radius[1]>radius[0]&&radius[1]<=6)
})

test('A visible last enemy remains a priority after the opposing lords fall',()=>{
  for(const k of [0,1]){
    const game=createFFA({...config,mode:'war',fog:'off'})
    try{
      const {s}=game
      const enemy=s.units.find(u=>u.side&&u.type!=='leader')
      s.units=s.units.filter(u=>!u.side||u===enemy)
      Object.assign(enemy,M.recruitCells(s)[0],{hp:1})
      s.round=16
      const turn=M.v12Shoal(game.view(),k)
      let shot=false
      for(let i=0;i<30&&s.phase==='playing';i++){
        const a=turn.next(game.view())
        if(a.kind==='end')break
        if(a.kind==='attack'&&a.target===enemy.id)shot=true
        assert.ok(game.act(a))
      }
      assert.ok(shot)
    }finally{game.dispose()}
  }
})
