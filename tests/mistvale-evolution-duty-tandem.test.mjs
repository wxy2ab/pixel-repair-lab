import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {firstDuty} from '../scripts/mistvale-evolution-duty-first.mjs'
import {secondLine,tandem} from '../scripts/mistvale-evolution-duty-tandem.mjs'
import {matrix} from '../scripts/mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from '../scripts/mistvale-evolution-role-moves.mjs'

const get=(s,id)=>s.units.find(u=>u.id===id)
const constant=(...x)=>({mean:x,trees:[x]})
const model={when:constant(4,0),clock:constant(.8),opponent:constant(1),location:constant(.8,.9)}
function game(t,x=18){
  const g=open({seed:135,size:3,races:[0,1],fog:'off',victory:'leaders',mode:'war'})
  const restore=installKnownForts(M)
  t.after(()=>{g.dispose();restore()})
  g.s.units=g.s.units.filter(u=>[1,2,3,4,5,7,9].includes(u.id))
  for(const w of g.s.wild??[])Object.assign(w,{phase:'fallen',hp:0})
  Object.assign(get(g.s,9),{x,y:12})
  for(const [to,from] of [[4,3],[5,2]]){
    const {type,hp,mp}=get(g.s,from)
    Object.assign(get(g.s,to),{type,hp,mp})
  }
  for(let j=0;j<2;j++)g.act({kind:'end'})
  return g
}
function start(g,accept=()=>true){
  const hand=[],events=[]
  const fallback=v=>{hand.push(structuredClone(v));return {next:()=>({kind:'end'})}}
  const turn=tandem(M,{fallback,notify:e=>events.push(e)},model,'tandem',accept)
  const driver=turn(g.view())
  function step(){
    const v=g.view(),a=driver.next(v)
    if(a.kind==='move')assert.ok(M.moves(v,a.id,false).some(p=>!M.distance(p,a)))
    if(a.kind!=='end')g.act(a)
    return a
  }
  return {events,hand,step}
}

test('Both lines spend real movement in order, share an approach and hand off the updated board',t=>{
  const g=game(t),d=start(g)
  const first=firstDuty(M,{fallback:()=>({next:()=>({kind:'end'})})},model)(g.view())
  for(let i=0;i<2;i++){
    const expected=first.next(g.view())
    assert.deepEqual(d.step(),expected)
  }
  const before=evaluateMatrix(matrix(M,g.view())).features
  d.step()
  d.step()
  assert.deepEqual(d.events.map(e=>e.stage),['rear','guard','tandemRear','tandemGuard'])
  assert.equal(d.events.filter(e=>e.opening).length,1)
  assert.equal(new Set(d.events.map(e=>e.action.id)).size,4)
  assert.equal(new Set(d.events.map(e=>[e.action.x,e.action.y].join(','))).size,4)
  const [{plan:a},,{plan:b},{common,estimate}]=d.events
  assert.deepEqual(b.base,before)
  const after=evaluateMatrix(matrix(M,g.view())).features
  assert.equal(estimate.danger,after.danger-before.danger)
  assert.equal(estimate.offense,after.offense-before.offense)
  for(const [line,other] of [[a,b],[b,a]]){
    const gun=get(g.s,line.gun),shield=get(g.s,line.guard)
    assert.ok(M.canScreen(a.goals[0].foe,gun,shield))
    for(const cell of [common,other.front]){
      assert.ok(M.distance(gun,cell)<=M.stats(gun).reach)
      assert.ok(M.sight(g.view(),gun,cell))
    }
  }
  assert.equal(d.hand.length,0)
  assert.equal(d.step().kind,'end')
  assert.equal(d.step().kind,'end')
  assert.equal(d.hand.length,1)
  assert.deepEqual(d.hand[0].units,g.view().units)
})

test('A reserved auxiliary cannot become the second shield or attacker, even with spare movement',t=>{
  const g=game(t),d=start(g)
  d.step()
  d.step()
  const {plan,roles}=d.events[0],v=g.view(),before=structuredClone(v)
  const second=secondLine(M,v,plan,new Set(),roles)
  assert.ok(second)
  for(const id of [second.gun,second.guard])assert.equal(secondLine(M,v,plan,new Set([id]),roles),null)
  assert.deepEqual(v,before)
  get(g.s,plan.guard).hp=0
  assert.equal(secondLine(M,g.view(),plan,new Set(),roles),null)
})

test('Losing the second escort after the rear moved cancels the stale queue immediately',t=>{
  const g=game(t),d=start(g)
  for(let i=0;i<3;i++)d.step()
  const last=d.events.at(-1)
  assert.equal(last.stage,'tandemRear')
  Object.assign(get(g.s,last.plan.guard),{mp:0,acted:true})
  assert.equal(d.step().kind,'end')
  assert.equal(d.step().kind,'end')
  assert.equal(d.hand.length,1)
  assert.equal(d.events.length,3)
  assert.deepEqual(d.hand[0].units,g.view().units)
})

test('A real first-line attack is resolved before fitting the second line',t=>{
  const g=game(t,6),d=start(g)
  for(let i=0;i<3;i++)d.step()
  assert.equal(d.events[2].stage,'fire')
  assert.equal(get(g.s,d.events[2].action.id).acted,true)
  const expected=evaluateMatrix(matrix(M,g.view())).features
  d.step()
  const event=d.events.at(-1)
  assert.equal(event.stage,'tandemRear')
  assert.deepEqual(event.plan.base,expected)
  assert.ok(!d.events.slice(0,3).some(e=>e.action.id===event.action.id))
})

test('A declined first line cannot trigger the extra driver',t=>{
  const g=game(t),d=start(g,()=>false)
  assert.equal(d.step().kind,'end')
  assert.deepEqual(d.events,[])
  assert.equal(d.hand.length,1)
  assert.throws(()=>tandem(M,{},model,'first'),/Expected tandem/)
})

test('Archived hard trials diverge only after a real second-line decision and never reserve an actor twice',async t=>{
  const {trials}=await import('../scripts/mistvale-evolution-duty-tandem-games.mjs')
  const {trials:before}=await import('../scripts/mistvale-evolution-duty-first-games.mjs')
  if(![trials,before].every((db,i)=>existsSync(join(db.dir,i?'first':'tandem','hard','summary.json'))))
    return t.skip('Optional first and tandem hard archives')
  const a=before.readTrial('hard','first'),b=trials.readTrial('hard','tandem')
  assert.deepEqual(a.plan.tasks,b.plan.tasks)
  assert.deepEqual(a.plan.model,b.plan.model)
  for(const [i,job] of b.jobs.entries()){
    const {data,row}=trials.unpack(job)
    assert.deepEqual(row,b.rows[i])
    const first=data.events.find(e=>e.stage==='tandemRear')
    if(!first){
      assert.equal(row.results.trial.hash,a.rows[i].results.trial.hash)
      continue
    }
    const reference=before.unpack(a.jobs[i]).data
    assert.deepEqual(data.trace.slice(0,first.offset),reference.trace.slice(0,first.offset))
    for(const events of Map.groupBy(data.events,e=>e.round).values()){
      const index=events.findIndex(e=>e.stage==='tandemRear')
      if(index<0)continue
      assert.equal(events[0].stage,'rear')
      assert.equal(events[1].stage,'guard')
      const {plan}=events[index]
      const used=events.slice(0,index).map(e=>e.action.id)
      assert.ok(!used.includes(plan.guard)&&!used.includes(plan.gun))
      assert.equal(new Set([events[0].plan.gun,events[0].plan.guard,plan.gun,plan.guard]).size,4)
      assert.equal(new Set([events[0].plan.rear,events[0].plan.front,plan.rear,plan.front]
        .map(p=>[p.x,p.y].join(','))).size,4)
      assert.deepEqual(events[index].action,plan.actions[0])
      if(events.length===index+1)continue
      assert.equal(events[index+1].stage,'tandemGuard')
      assert.deepEqual(events[index+1].action,plan.actions[1])
      assert.ok(events[index+1].common)
      assert.ok(events[index+1].estimate.danger<=4)
      assert.ok(events.length<=index+4)
    }
  }
})
