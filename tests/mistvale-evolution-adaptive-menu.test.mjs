import test from 'node:test'
import assert from 'node:assert/strict'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {session} from '../scripts/mistvale-evolution-kernel.mjs'
import {actions,axes,replacements,withAdaptive} from '../scripts/mistvale-evolution-adaptive-menu.mjs'

function game(t){
  const g=open({seed:135,size:3,races:[0,1,2],fog:'all',limit:3})
  t.after(()=>g.dispose())
  return g
}

test('Axes use visible leaders and unknown public homes, never hidden leader positions',t=>{
  const g=game(t),{s}=g,{w,h}=M.mapOf(s)
  s.fog=['1'.repeat(w*h)]
  const v=g.view(),initial=axes(M,v)
  assert.equal(v.units.some(u=>u.side),false)
  assert.deepEqual(initial.map(q=>[q.name,q.x.span]),[
    ['concentrate',1],['concentrate',3],['redirect',1],['redirect',3]])
  assert.deepEqual(new Set(initial.map(q=>q.x.focus)),new Set([1,2]))
  assert.ok(initial.every(q=>!q.x.visible&&q.x.alternatives===2&&q.x.ready>0))
  const lord=s.units.find(u=>u.side===1&&u.type==='leader'),visible={...lord}
  const chief=v.units.find(u=>u.type==='leader')
  Object.assign(lord,{x:chief.x,y:chief.y+1,hp:1})
  assert.deepEqual(axes(M,g.view()),initial)
  // Once both empty home hexes are known, neither remains a blind goal.
  const clear={...v,fog:['0'.repeat(w*h)]}
  assert.deepEqual(axes(M,clear),[])
  const seen=axes(M,{...clear,units:[...v.units,visible]})
  assert.deepEqual(seen.map(q=>[q.x.focus,q.x.visible,q.x.span]),[[1,1,1],[1,1,3]])
  assert.deepEqual(axes(M,{...clear,units:[...v.units,lord]}),[],'visible threat')
  assert.deepEqual(axes(M,{...v,units:v.units.filter(u=>u!==chief)}),[])
  assert.deepEqual(axes(M,{...v,units:[chief,...v.units.filter(u=>u!==chief).slice(0,3)]}),[])
  assert.deepEqual(axes(M,{...v,units:v.units.map(u=>({...u,mp:0}))}),[])
})

function contact(t){
  const g=game(t),{s}=g
  delete s.fog
  s.units=s.units.filter(u=>u.type==='leader')
  const lord=s.units.find(u=>u.side===1)
  Object.assign(lord,{x:4,y:10})
  const add=(x,y,side,hero)=>Object.assign(M.spawn(s,{x,y,z:0,type:'archer',side,hero}),{ffa:true})
  const actor=add(4,11,0,{id:'corven',level:1,xp:0,talents:{}})
  const victim=add(4,12,1)
  add(5,11,0)
  const attack={kind:'attack',id:actor.id,target:victim.id,attack:0}
  return {g,actor,victim,lord,attack}
}

test('Strike edits keep the actor and every alternative is executable on the same real board',t=>{
  const {g,actor,victim,lord,attack}=contact(t)
  const v=g.view(),before=structuredClone(v),saved=g.snapshot()
  const rows=replacements(M,v,attack)
  assert.deepEqual(actions(M,v,attack),['strike',rows])
  assert.deepEqual(replacements(M,v,{...attack,attack:undefined}),rows,'implicit default attack')
  assert.deepEqual(v,before)
  assert.ok(rows.some(q=>q.name==='technique'&&q.action.attack===1))
  assert.ok(rows.some(q=>q.name==='leader'&&q.action.target===lord.id))
  const skill=rows.find(q=>q.action.kind==='skill').action
  const others=replacements(M,v,skill)
  assert.ok(others.some(q=>q.action.kind==='attack'))
  assert.ok(!others.some(q=>q.action.skill===skill.skill&&q.action.target===skill.target))
  assert.equal(new Set(rows.map(q=>JSON.stringify(q.action))).size,rows.length)
  for(const [i,{action,x}] of rows.entries()){
    assert.equal(action.id,actor.id)
    assert.ok([victim.id,lord.id].includes(action.target))
    assert.notDeepEqual(action,attack)
    assert.ok(M.v1311Exchange(v,action))
    assert.ok(x.priority>=0&&x.priority<=1&&(!i||x.priority<=rows[i-1].x.priority))
    g.restore(saved)
    assert.ok(g.act(action).some(e=>e.kind==='strike'||e.kind==='skill'))
  }
})

test('Unavailable actors, hidden targets and unaffordable casts do not produce strike edits',t=>{
  const {g,actor,victim,lord,attack}=contact(t),v=g.view()
  const alter=patch=>({...v,units:v.units.map(u=>u.id===actor.id?{...u,...patch}:u)})
  for(const patch of [{hp:0},{side:1},{acted:true},{guard:{x:4,y:11}}])
    assert.deepEqual(replacements(M,alter(patch),attack),[])
  assert.deepEqual(replacements(M,v,{...attack,attack:99}),[])
  assert.ok(replacements(M,alter({sp:0}),attack).every(q=>q.action.kind==='attack'))
  const {w,h}=M.mapOf(v)
  function hide(p){
    const i=p.y*w+p.x
    return M.v4Visible({...v,fog:['0'.repeat(i)+'1'+'0'.repeat(w*h-i-1)]})
  }
  assert.deepEqual(replacements(M,hide(victim),attack),[])
  const options=replacements(M,hide(lord),attack)
  assert.ok(options.length&&options.every(q=>q.action.target===victim.id))
})

test('Unedited adaptive play reproduces all commands, outcomes and costs of the parent',()=>{
  const config={seed:135,races:[0,1],size:3,fog:'all',limit:3,townLimits:{actions:1}}
  function run(){
    const g=open(config)
    try{return session(g,{config,seat:1,rival:'champion'},{champion:empty()}).run(null)}
    finally{g.dispose()}
  }
  const baseline=run(),p=withAdaptive(run)
  assert.deepEqual(p.trace,baseline.trace)
  assert.deepEqual(p.outcome,baseline.outcome)
  assert.deepEqual(p.cost,baseline.cost)
  const edits=p.nodes.filter(n=>n.kind.startsWith('edit-'))
  assert.ok(edits.some(n=>n.kind==='edit-axis'))
  assert.ok(edits.some(n=>n.kind==='edit-army'))
  for(const n of edits){
    assert.equal(n.selected,0)
    assert.equal(n.options[0].name,'keep')
    if(n.kind==='edit-axis')continue
    const [seat,,order]=p.trace[n.offset]
    assert.equal(seat,1)
    assert.deepEqual(n.options[0].action,[order])
    for(const option of n.options.slice(1))assert.notDeepEqual(option.action,[order])
  }
})

test('Only an edited command discards the old queue and replans from the updated balance',t=>{
  const g=game(t),v=g.view()
  const recruit={kind:'recruit',type:'infantry',...M.recruitCells(v)[0]}
  const end={kind:'end'},views=[]
  const original=t.mock.method(M,'v1313Turn',live=>{
    views.push(live)
    const queue=live===v?[recruit,end]:[end]
    return {next:()=>queue.shift()}
  })
  withAdaptive(()=>{
    const keep=M.v1313Turn(v,{memory:{},decide:()=>0})
    assert.equal(keep.next(),recruit)
    assert.equal(keep.next(),end)
    assert.equal(views.length,1)
    const driver=M.v1313Turn(v,{memory:{},decide(kind,plans,pick){
      if(kind!=='edit-army')return pick
      assert.equal(plans[0].plan.actions[0],recruit)
      return 1
    }})
    const next=driver.next()
    assert.notEqual(next.type,recruit.type)
    assert.deepEqual({...next,type:recruit.type},recruit)
    g.act(next)
    const fresh=g.view()
    assert.ok(fresh.gold[0]<v.gold[0])
    assert.equal(driver.next(fresh),end)
    assert.equal(views.length,3)
    assert.equal(views.at(-1),fresh)
  })
  assert.equal(M.v1313Turn,original)
})

test('Adaptive hooks are scoped to deciding players and unwind on nested, failed and async calls',t=>{
  const v=game(t).view(),prior={next:()=>({kind:'end'})}
  const original=t.mock.method(M,'v1313Turn',()=>prior)
  const failure=Error('aborted decision')
  withAdaptive(()=>{
    const installed=M.v1313Turn
    assert.notEqual(installed,original)
    assert.equal(installed(v,{memory:{}}),prior)
    assert.throws(()=>withAdaptive(()=>{throw failure}),failure)
    assert.equal(M.v1313Turn,installed)
  })
  assert.equal(M.v1313Turn,original)
  assert.throws(()=>withAdaptive(()=>M.v1313Turn(v,{memory:{},decide(){throw failure}})),failure)
  assert.equal(M.v1313Turn,original)
  assert.throws(()=>withAdaptive(()=>Promise.resolve()),assert.AssertionError)
  assert.equal(M.v1313Turn,original)
})

test('A three-turn redirect stays with the deciding seat and expires before a new choice',t=>{
  const v=game(t).view(),memory={}
  let calls=0,focus
  const decide=(kind,plans,pick)=>{
    assert.equal(kind,'edit-axis')
    if(++calls>1)return pick
    const i=plans.findIndex(p=>p.name==='redirect'&&p.x.span===3)
    assert.ok(i>0)
    focus=plans[i].x.focus
    return i
  }
  t.mock.method(M,'v1313Turn',()=>({next:()=>({kind:'end'})}))
  withAdaptive(()=>{
    for(let round=1;round<=4;round++){
      M.v1313Turn({...v,round},{memory,decide})
      assert.equal(calls,round<=3?1:2)
      if(round<3)assert.deepEqual(memory.axis,{mode:'rally',focus,left:3-round})
      else assert.equal(memory.axis,undefined)
    }
  })
})
