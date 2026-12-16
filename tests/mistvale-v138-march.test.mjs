import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v137-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v138-march.js')

const base={plan:{name:'prior'},next:()=>({kind:'end'})}
function board(t,options={}){
  const g=createFFA({seed:135,size:3,races:[0,1,4,3],townLimits:{actions:1,trade:1},...options})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  const lord=s.units.find(u=>u.side===2&&u.type==='leader')
  // The two nearer armies have fallen and their keeps are charted.
  for(const u of s.units)if(s.fog&&u.side&&u.side!==2){
    const i=u.y*M.mapOf(s).w+u.x
    s.fog[0]=s.fog[0].slice(0,i)+'0'+s.fog[0].slice(i+1)
  }
  s.units=s.units.filter(u=>!u.side||u.side===2)
  const gap=()=>{
    const troops=s.units.filter(u=>!u.side&&u!==chief)
    return troops.reduce((n,u)=>n+M.distance(u,lord),0)/troops.length
  }
  return {g,s,chief,lord,gap}
}
function run(g){
  const log=[],orders=[]
  const driver=M.v138March(g.view(),base,k=>log.push(k))
  assert.equal(driver.plan,base.plan)
  for(let i=0;i<32&&g.s.phase==='playing';i++){
    const v=g.view(),copy=structuredClone(v)
    const a=driver.next(v)
    assert.deepEqual(v,copy)
    if(!a||a.kind==='end')break
    if(a.kind==='move')assert.ok(M.moves(v,a.id).some(p=>!M.distance(a,p)))
    assert.ok(g.act(a))
    orders.push(a)
  }
  assert.equal(log.length,orders.length)
  assert.ok(log.length<=30)
  return orders
}

for(const fog of ['off','all']){
  test('Crosses toward the last diagonal opponent over successive turns, fog '+fog,t=>{
    const {g,s,chief,lord,gap}=board(t,{fog})
    const start=gap()
    if(s.fog)assert.equal(M.explored(s,lord),false)
    for(let turn=0;turn<3;turn++){
      const old=gap(),a=run(g)
      assert.ok(a.filter(o=>o.kind==='move').length>=2)
      assert.ok(a.every(o=>o.id!==chief.id))
      assert.ok(gap()<old-1)
      if(turn<2){
        g.act({kind:'end'})
        assert.equal(g.side,2)
        g.act({kind:'end'})
        assert.equal(g.side,0)
      }
    }
    assert.ok(gap()<start-10)
  })
}

test('Wind incense allows the column to keep advancing on the same turn',t=>{
  const {g,s,gap}=board(t,{fog:'all'})
  s.bag={tailwind:1}
  const old=gap(),a=run(g)
  const wind=a.findIndex(o=>o.item==='tailwind')
  assert.ok(wind>=3)
  assert.ok(a.slice(wind+1).filter(o=>o.kind==='move').length>=2)
  assert.ok(gap()<old-6)
  assert.equal(s.commands[0].used,false)
})

test('A detour can increase straight-line distance while decreasing actual route cost',t=>{
  const {g,s,lord}=board(t)
  const archer=s.units.find(u=>!u.side&&u.type==='archer')
  Object.assign(archer,{x:17,y:7})
  const routes=M.routes(s,archer,[lord])
  const cost=p=>routes.get(M.villageKey(p)).cost
  const start=M.distance(archer,lord)
  for(let turn=0;turn<3;turn++){
    for(const u of s.units)if(!u.side)u.mp=u===archer?2:0
    const old=cost(archer)
    const a=run(g)
    assert.equal(a[0].id,archer.id)
    assert.ok(cost(archer)<old)
    if(!turn)assert.ok(M.distance(archer,lord)>start)
    g.act({kind:'end'})
    g.act({kind:'end'})
  }
  assert.ok(M.distance(archer,lord)<start)
})

test('Unseen enemy position and stats do not influence the initial heading',t=>{
  const {g,s,lord}=board(t,{fog:'all'})
  const first=M.v138March(g.view(),base).next()
  assert.equal(first.kind,'move')
  assert.ok(!M.explored(s,lord))
  Object.assign(lord,{x:9,y:16,hp:1})
  assert.ok(!M.explored(s,lord))
  s.rng++
  assert.deepEqual(M.v138March(g.view(),base).next(),first)
})

test('The march yields to defense of a threatened keep and rejects stale turns',t=>{
  const {g,s,chief}=board(t)
  chief.hp=5
  Object.assign(M.spawn(s,{x:chief.x-4,y:chief.y,z:0,side:2,type:'archer'}),{ffa:true})
  assert.deepEqual(run(g),[])
  const v=g.view(),driver=M.v138March(v,base)
  assert.equal(driver.next({...v,round:v.round+1}),null)
  assert.equal(driver.next({...v,seat:2}),null)
  assert.equal(M.v138March(v,null),null)
})
