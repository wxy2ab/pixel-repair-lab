import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installPosition} from '../scripts/mistvale-evolution-position.mjs'

const end={kind:'end'}
const model=margin=>({weights:{position:{margin}}})
function board(t){
  const g=open({seed:135,size:3,races:[0,1],fog:'off'})
  t.after(()=>g.dispose())
  const {s}=g
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,side,type)=>Object.assign(M.spawn(s,{type,x,y,z:0,side}),{ffa:true})
  const actor=add(4,11,0,'thornbow'),enemy=add(7,11,1,'archer')
  const attack={kind:'attack',id:actor.id,target:enemy.id,attack:0}
  const prior={plan:{name:'prior'},next:()=>attack}
  const api=Object.create(M)
  api.v1313Turn=()=>prior
  installPosition(api)
  const turn=(v=g.view(),margin=4)=>api.v1313Turn(v,model(margin))
  const onlyFar=()=>{api.moves=(s,...args)=>M.moves(s,...args).filter(p=>p.x===6&&p.y===9)}
  return {g,api,actor,enemy,attack,prior,turn,add,onlyFar}
}

test('A single ordinary move improves the exact original attack on a real FFA board',t=>{
  const {g,actor,attack,prior,turn}=board(t)
  const original=g.view(),copy=structuredClone(original)
  const before=M.v1311Exchange(original,attack)
  const order={kind:'order',order:'ward',id:actor.id}
  const queue=[order,attack,attack,end]
  prior.next=()=>queue.shift()
  const driver=turn(original)
  assert.equal(driver.plan,prior.plan)
  assert.equal(driver.next(),order)
  const move=driver.next()
  assert.deepEqual(original,copy)
  assert.deepEqual(move,{kind:'move',id:actor.id,x:4,y:12,z:0})
  assert.ok(g.act(move))
  const view=g.view(),after=M.v1311Exchange(view,attack)
  assert.ok(after.score>before.score+4&&after.kill>=before.kill&&after.loss<=before.loss)
  assert.equal(driver.next(view),attack)
  assert.equal(queue.length,2)
  assert.ok(g.act(attack))
  // Replaying an equally attractive decision cannot insert a second move.
  assert.equal(driver.next(original),attack)
  assert.equal(driver.next(original),end)
})

test('Unknown destinations, path cells, targets, occupied dens and fort damage prevent a detour',t=>{
  const {api,g,actor,attack,enemy,onlyFar,turn}=board(t)
  onlyFar()
  const v=g.view(),{w,h}=M.mapOf(v),[p]=api.moves(v,actor.id,true)
  assert.equal(turn(v).next().kind,'move')
  assert.ok(p.path.length>1)
  for(const q of [p,p.path[0],enemy]){
    const i=q.y*w+q.x
    const fog=['0'.repeat(i)+'1'+'0'.repeat(w*h-i-1)]
    assert.equal(turn({...v,fog}).next(),attack)
  }
  api.wildAt=(_,q)=>!M.distance(q,p)
  assert.equal(turn(v).next(),attack)
  api.wildAt=M.wildAt
  api.defensePreview=(_,u,q)=>!M.distance(q,p)&&{damage:1,failed:false}
  assert.equal(turn(v).next(),attack)
})

test('Avoid new visible lines of fire and never use a hidden enemy or future rolls',t=>{
  const {g,add,turn,attack,onlyFar}=board(t)
  onlyFar()
  const other=add(6,6,1,'archer')
  const v=g.view(),{w,h}=M.mapOf(v),i=other.y*w+other.x
  assert.equal(turn(v).next(),attack)
  v.fog=['0'.repeat(i)+'1'+'0'.repeat(w*h-i-1)]
  Object.defineProperty(v,'rng',{get(){throw Error('combat roll')}})
  Object.defineProperty(v.eco,'rng',{get(){throw Error('resource roll')}})
  assert.equal(turn(v).next().kind,'move')
})

test('Recheck the pending attack against the new view and resume the parent if it is stale',t=>{
  const {g,turn,prior,attack,enemy}=board(t)
  const queue=[attack,end]
  prior.next=()=>queue.shift()
  const driver=turn()
  assert.ok(g.act(driver.next()))
  const v=g.view()
  v.units=v.units.filter(u=>u.id!==enemy.id)
  assert.equal(driver.next(v),end)
  assert.equal(queue.length,0)
})

test('Reject riskier or weaker exchanges even at high scores and bound forecasts per turn',t=>{
  const {api,g,actor,attack,turn}=board(t)
  const v=g.view()
  let forecasts=0,paths=0
  api.moves=(...args)=>{paths++;return M.moves(...args)}
  for(const patch of [{kill:.4},{loss:.6},{score:4}]){
    forecasts=paths=0
    api.v1311Exchange=s=>{
      forecasts++
      const u=s.units.find(t=>t.id===actor.id)
      const base={score:0,kill:.5,loss:.5}
      return M.distance(u,actor)?{...base,score:50,...patch}:base
    }
    const driver=turn(v)
    for(let i=0;i<12;i++)assert.equal(driver.next(v),attack)
    assert.equal(paths,6)
    assert.ok(forecasts>paths&&forecasts<=paths*9)
  }
})

test('Disabled settings pass through and the embedded policy handles cancellation and turn changes',async t=>{
  const {api,g,prior,attack}=board(t)
  const v=g.view()
  assert.equal(api.v1313Turn(v,{}),prior)
  for(const margin of [undefined,NaN,Infinity,null,-1,'4'])assert.equal(api.v1313Turn(v,model(margin)),prior)
  const local=Object.create(M)
  local.v1313Turn=()=>Promise.resolve(prior)
  runInNewContext('('+installPosition.toString()+')(local)',{local})
  let active=true
  const turn=()=>local.v1313Turn(v,model(4),true,()=>active)
  const driver=await turn()
  assert.equal(driver.next().kind,'move')
  for(const patch of [{side:1},{phase:'won'},{round:v.round+1},{seat:1},{chapter:999}])
    assert.equal(driver.next({...v,...patch}),null)
  assert.equal(driver.next(v),attack)
  active=false
  assert.equal(driver.next(v),null)
  assert.equal(await turn(),null)
})
