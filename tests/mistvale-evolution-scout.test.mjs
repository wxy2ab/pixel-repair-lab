import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installScout} from '../scripts/mistvale-evolution-scout.mjs'

const end={kind:'end'}
const model=(radius=8,memory)=>({weights:{scout:{radius}},memory})
function board(t,config={}){
  const g=open({seed:135,size:3,races:[0,1],fog:'all',...config})
  t.after(()=>g.dispose())
  const prior={plan:{name:'prior'},next:()=>end}
  const api=Object.create(M)
  api.v1313Turn=()=>prior
  installScout(api)
  const turn=(v=g.view(),m=model())=>api.v1313Turn(v,m)
  return {g,api,prior,turn}
}

test('A spare scout reveals the approach with a legal move before returning the original end',t=>{
  const {g,prior,turn}=board(t)
  const v=g.view(),copy=structuredClone(v),memory={}
  const driver=turn(v,model(8,memory)),chief=v.units.find(u=>u.type==='leader')
  const first={kind:'order',id:chief.id,order:'ward'}
  let calls=0
  prior.next=()=>++calls===1?first:end
  assert.equal(driver.plan,prior.plan)
  assert.equal(driver.next(v),first)
  const a=driver.next(v)
  assert.equal(a.kind,'move')
  assert.notEqual(a.id,chief.id)
  assert.deepEqual(v,copy)
  const p=M.moves(v,a.id).find(p=>!M.distance(p,a))
  assert.ok(p.path.every(q=>M.distance(chief,q)<=8&&M.explored(v,q)))
  const goal=M.mapOf(v).spawns.find(u=>u.side&&u.type==='leader')
  assert.ok(M.distance(a,goal)<M.distance(v.units.find(u=>u.id===a.id),goal))
  assert.ok(g.act(a))
  const next=g.view()
  assert.ok(M.fogStatus(next).known>M.fogStatus(v).known)
  assert.equal(driver.next(next),end)
  assert.equal(driver.next(next),end)
  assert.equal(calls,2)
  assert.equal(turn(v,model(8,structuredClone(memory))).next(),end)
})

test('Only known paths are scored, without inspecting hidden units, terrain, forts or rolls',t=>{
  const {api,g,turn}=board(t)
  const v=g.view(),choice=turn(v,model(8,{})).next()
  const hidden=M.mapOf(v).spawns.find(u=>u.side&&u.type==='leader')
  const trap=()=>{throw Error('private information')}
  v.units.push({...hidden,get hp(){return trap()}})
  Object.defineProperty(v,'rng',{get:trap})
  Object.defineProperty(v.eco,'rng',{get:trap})
  api.sight=trap
  api.scoutGoals=trap
  api.visionRadius=(s,u,p=u)=>{
    assert.ok(M.explored(s,p))
    return M.visionRadius(s,u,p)
  }
  api.defensePreview=(s,u,p)=>{
    assert.ok(M.explored(s,p))
    return M.defensePreview(s,u,p)
  }
  api.moves=(s,id,avoidLoss)=>{
    assert.equal(avoidLoss,false)
    return M.moves(s,id,false)
  }
  assert.deepEqual(turn(v,model(8,{})).next(),choice)
})

test('Reject an unknown crossing, fort, den, wounded scout, or fully charted corridor',t=>{
  const {api,g,turn}=board(t)
  const v=g.view(),a=turn(v,model(8,{})).next()
  const p=M.moves(v,a.id).find(p=>!M.distance(p,a))
  assert.ok(p.path.length>1)
  api.moves=(_,id)=>id===a.id?[p]:[]
  const decide=s=>turn(s,model(8,{})).next()
  assert.deepEqual(decide(v),a)
  const q=p.path[0],{w,h}=M.mapOf(v),i=q.y*w+q.x
  const fog=[v.fog[0].slice(0,i)+'1'+v.fog[0].slice(i+1)]
  assert.equal(decide({...v,fog}),end)
  api.wildAt=(_,cell)=>!M.distance(cell,q)
  assert.equal(decide(v),end)
  api.wildAt=M.wildAt
  api.defensePreview=(_,u,cell)=>!M.distance(cell,p)&&{damage:1}
  assert.equal(decide(v),end)
  api.defensePreview=M.defensePreview
  assert.equal(decide({...v,units:v.units.map(u=>u.id===a.id?{...u,hp:1}:u)}),end)
  const goal=M.mapOf(v).spawns.find(u=>u.side&&u.type==='leader'),j=goal.y*w+goal.x
  assert.equal(decide({...v,fog:['0'.repeat(j)+'1'+'0'.repeat(w*h-j-1)]}),end)
})

test('Contact stops scouting even if the enemy disappears, including browser carry and search forks',t=>{
  const {g,api,turn}=board(t)
  const v=g.view(),foe={...v.units[1],side:1,id:100}
  const contact={...v,units:[...v.units,foe]},later={...v,round:v.round+1}
  assert.equal(turn(contact).next(),end)
  api.v1313Carry(contact,later)
  assert.equal(turn(later).next(),end)
  const memory={}
  assert.equal(turn(contact,model(8,memory)).next(),end)
  assert.equal(turn(later,model(8,structuredClone(memory))).next(),end)
  assert.equal(turn(later,model(8,{})).next().kind,'move')
})

test('Use the configured radius from either seat, independent of round number',t=>{
  const {g,turn}=board(t)
  for(const radius of [6,12]){
    const v={...g.view(),round:23},chief=v.units.find(u=>u.type==='leader')
    const a=turn(v,model(radius)).next()
    assert.equal(a.kind,'move')
    assert.ok(M.distance(chief,a)<=radius)
    g.act(end)
  }
})

test('Pass other fog modes, larger battles and disabled models to the parent unchanged',t=>{
  for(const config of [{fog:'partial'},{fog:'off'},{races:[0,1,2]}]){
    const {prior,turn}=board(t,config)
    assert.equal(turn(),prior)
  }
  const {g,api,turn,prior}=board(t)
  assert.equal(api.v1313Turn(g.view(),{}),prior)
  for(const r of [5,13,6.5,'8',null,NaN])assert.equal(turn(g.view(),model(r)),prior)
})

test('Standalone browser installer supports async cancellation and stale turns',async t=>{
  const {g,prior}=board(t)
  const v=g.view(),api=Object.create(M)
  api.v1313Turn=()=>Promise.resolve(prior)
  runInNewContext('('+installScout.toString()+')(api)',{api})
  let active=true
  const turn=()=>api.v1313Turn(v,model(),true,()=>active)
  const driver=await turn()
  for(const patch of [{side:1},{round:v.round+1},{chapter:999},{seat:1},{phase:'won'}])
    assert.equal(driver.next({...v,...patch}),null)
  assert.equal(driver.next(v).kind,'move')
  active=false
  assert.equal(driver.next(v),null)
  assert.equal(await turn(),null)
})
