import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {shelterPlan,start} from '../scripts/mistvale-evolution-duty-lord.mjs'

function scene(t,victory='leaders'){
  const g=open({seed:135,size:3,races:[0,1],fog:'off',victory,mode:'war'})
  t.after(()=>g.dispose())
  const {s}=g
  s.units=s.units.filter(u=>u.type==='leader')
  const chief=s.units.find(u=>!u.side)
  chief.gear='cloak'
  s.commands[0].points=5
  const spawn=(x,y,side=0,type='infantry')=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true})
  return {g,s,chief,spawn}
}

const end={kind:'end'}
test('A legal guard blocks a public approach and keeps recruitment open, then ward covers both',t=>{
  const {g,s,chief,spawn}=scene(t)
  const guard=spawn(6,14),v=g.view(),saved=structuredClone(v)
  const plan=shelterPlan(M,v,'screen')
  assert.equal(plan.action.id,guard.id)
  assert.deepEqual(v,saved)
  const events=[],gold=s.gold[0]
  let calls=0
  const next=start(M,{fallback:()=>({next(){calls++;return end}}),notify:r=>events.push(r)})(v)
  const a=next.next(v)
  assert.deepEqual(a,plan.action)
  assert.ok(g.act(a))
  assert.ok(M.canScreen(s.units.find(u=>u.side),chief,guard))
  assert.ok(M.recruitCells(g.view()).length)
  const b=next.next(g.view())
  assert.deepEqual(b,{kind:'order',id:chief.id,order:'ward'})
  assert.ok(g.act(b))
  assert.equal(chief.order,'ward')
  assert.equal(guard.order,'ward')
  assert.equal(s.gold[0],gold)
  assert.equal(next.next(g.view()),end)
  assert.equal(next.next(g.view()),end)
  assert.equal(calls,1)
  assert.deepEqual(events.map(e=>[e.stage,e.opening]),[['screen',true],['ward',false]])
  assert.deepEqual(events[0].x,plan.x)
  assert.equal(events[0].round,v.round)
})

test('A safe return restores recruitment before the controller constructs its first order',t=>{
  const {g,s,chief}=scene(t)
  Object.assign(chief,{x:5,y:13})
  assert.equal(M.recruitCells(g.view()).length,0)
  const events=[]
  let initialized=0
  const driver=start(M,{notify:e=>events.push(e),fallback:v=>{
    initialized++
    const [cell]=M.recruitCells(v)
    assert.ok(cell)
    return {next:()=>({kind:'recruit',type:'infantry',...cell})}
  }})(g.view())
  const back=driver.next()
  assert.equal(initialized,0)
  assert.equal(events[0].stage,'return')
  assert.equal(back.id,chief.id)
  assert.ok(g.act(back))
  const recruit=driver.next(g.view())
  assert.equal(initialized,1)
  assert.equal(recruit.kind,'recruit')
  assert.ok(g.act(recruit))
  assert.equal(s.units.at(-1).type,'infantry')
  assert.equal(events.length,1)
})

test('Do not pull the lord back into overlapping enemy reach, or trap the last recruitment cell',t=>{
  const {g,s,spawn,chief}=scene(t)
  const [a,b]=[spawn(0,12,1,'thornbow'),spawn(0,14,1,'thornbow')]
  Object.assign(chief,{x:5,y:13})
  assert.equal(shelterPlan(M,g.view(),'return'),null)
  s.units=s.units.filter(u=>u!==a&&u!==b)
  Object.assign(chief,{x:2,y:13})
  spawn(6,14)
  const p=shelterPlan(M,g.view(),'screen').action
  for(const cell of M.recruitCells(g.view()))if(M.distance(cell,p))spawn(cell.x,cell.y,0,'archer')
  assert.equal(M.recruitCells(g.view()).length,1)
  assert.equal(shelterPlan(M,g.view(),'screen'),null)
})

test('Shelter evaluates fresh movement, refuses hidden threats and rejects hazardous or unexplored transit',t=>{
  const {g,spawn,chief}=scene(t)
  Object.assign(chief,{x:8,y:13,hp:19})
  const shooters=[spawn(17,13,1,'thornbow'),spawn(18,12,1,'thornbow')]
  for(const u of shooters)Object.assign(u,{acted:true,mp:0})
  const v=g.view(),plan=shelterPlan(M,v,'escape')
  assert.ok(plan.x.after<plan.x.pressure)
  assert.ok(plan.x.remaining<plan.x.near)
  const path=M.moves(v,chief.id,false).find(p=>!M.distance(p,plan.action))
  assert.ok(path.path.length>1)
  const {w,h}=M.mapOf(v)
  const view=Object.create(M)
  view.moves=(live,id,loss)=>{
    assert.equal(id,chief.id)
    assert.equal(loss,false)
    return [path]
  }
  for(const obj of [v,v.eco])Object.defineProperty(obj,'rng',{get(){throw Error('private stream')}})
  const mask=Array(w*h).fill('0')
  for(const u of shooters)mask[u.y*w+u.x]='1'
  v.fog=[mask.join('')]
  assert.ok(M.explored(v,chief))
  const publicView=M.v4Visible(v)
  assert.ok(publicView.units.some(u=>u.id===chief.id))
  for(const u of shooters){
    assert.equal(M.explored(v,u),false)
    assert.ok(!publicView.units.some(t=>t.id===u.id))
  }
  assert.equal(shelterPlan(view,v,'escape'),null)
  mask.fill('0')
  const first=path.path[0]
  mask[first.y*w+first.x]='1'
  v.fog=[mask.join('')]
  assert.equal(M.explored(v,first),false)
  assert.ok(M.explored(v,chief)&&M.explored(v,path))
  assert.ok(shooters.every(u=>M.explored(v,u)))
  view.defensePreview=(s,u,p)=>{assert.ok(M.explored(s,p));return null}
  assert.equal(shelterPlan(view,v,'escape'),null)
  v.fog=null
  view.defensePreview=(s,u,p)=>!M.distance(p,first)&&{damage:1}
  assert.equal(shelterPlan(view,v,'escape'),null)
  view.defensePreview=()=>null
  view.wildAt=(s,p)=>!M.distance(p,first)
  assert.equal(shelterPlan(view,v,'escape'),null)
  assert.ok(g.act(plan.action))
  assert.equal(M.distance(chief,plan.action),0)
})

test('An emergency escape interrupts a lord skill once and replans from the actual board',t=>{
  const {g,spawn,chief}=scene(t)
  Object.assign(chief,{x:8,y:13,hp:19})
  spawn(17,13,1,'thornbow')
  spawn(18,12,1,'thornbow')
  const friend=spawn(8,12,0,'archer')
  const skill={kind:'skill',id:chief.id,skill:'rally',target:friend.id}
  assert.ok(M.skillPreview(g.view(),chief.id,skill.skill,friend.id))
  let created=0
  const events=[]
  const controller=start(M,{fallback:v=>{
    const a=created++?end:skill
    if(created>1)assert.equal(M.distance(v.units.find(u=>u.id===chief.id),events[0].action),0)
    return {next:()=>a}
  },notify:e=>events.push(e)})
  const driver=controller(g.view())
  const a=driver.next()
  assert.equal(events[0].stage,'escape')
  assert.ok(g.act(a))
  const b=driver.next(g.view())
  assert.equal(created,2)
  assert.notEqual(b.kind,'move')
  assert.equal(events.filter(t=>t.opening).length,1)
})

test('A refused opening preserves the queue for all later turns, without any persistent hooks',t=>{
  const {g,spawn}=scene(t)
  spawn(6,14)
  const original={next:()=>end}
  let calls=0
  const run=start(M,{fallback:()=>original,notify:()=>assert.fail()},null,'shelter',x=>{
    assert.ok(x.blocked)
    calls++
    return false
  })
  const v=g.view()
  assert.equal(run(v).next(),end)
  assert.equal(run(v),original)
  assert.equal(calls,1)
  const offline=runInNewContext('('+shelterPlan.toString()+')')
  assert.deepEqual(structuredClone(offline(M,v,'screen')),shelterPlan(M,v,'screen'))
})

test('Under elimination rules, the entire controller and every legal choice pass through',t=>{
  const {g,spawn}=scene(t,'eliminate')
  spawn(6,14)
  const driver={next:()=>end},v=g.view()
  for(const k of ['return','escape','ward','screen'])assert.equal(shelterPlan(M,v,k),null)
  assert.equal(start(M,{fallback:()=>driver,notify:()=>assert.fail()})(v),driver)
})
