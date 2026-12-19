import {test} from 'node:test'
import assert from 'node:assert/strict'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {native,check} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {observer} from '../scripts/mistvale-evolution-cairn-public.mjs'
import {game} from '../scripts/mistvale-evolution-estuary-series.mjs'
import {styles,playStyle,interrupt} from '../scripts/mistvale-evolution-estuary-contact.mjs'
import {monitor} from '../scripts/mistvale-evolution-estuary-force.mjs'

// An old training terrain. All positions and traces below live only in memory.
const config={seed:1220787284,sides:3,races:[2,1,5],race:2,mode:'city',size:3,
  victory:'leaders',fog:'all',richness:1,project:'off',buildings:5}
const scout={kind:'move',id:5,x:8,y:11,z:0}
function fixture(run){
  const M=native(),undo=installKnownForts(M),mask=observer(M)
  try{
    const g=open(config)
    const view=()=>{const v=g.view();v.config.seed=0;return v}
    try{return run({M,mask,g,view})}finally{g.dispose()}
  }finally{mask.close();undo()}
}
function target(g,x=10,y=11){
  g.s.round=5
  const leader=g.s.units.find(u=>u.side===1&&u.type==='leader')
  return Object.assign(leader,{x,y,hp:1})
}
function probe({M,mask,view},base,style=styles.contact,start=interrupt){
  const windows=[],events=[]
  const turn=mask.wrap(start(M,{notify:e=>events.push(e)},base,
    w=>windows.push(w),style.strike))(view())
  return {windows,events,next:()=>turn.next(view())}
}

test('public starting keeps rotate with seats and never impersonate unseen leaders',()=>fixture(({M,mask,g,view})=>{
  for(let seat=0;seat<3;seat++){
    const v=view(),map=M.mapOf(v),actual=g.s.units.filter(u=>u.type==='leader')
    assert.equal(g.side,seat)
    const inspect=s=>{
      const board=M.v4Visible(s),m=M.mapOf(board)
      assert.equal(board.config.seed,0)
      assert.equal(board.seed,0)
      assert.equal(board.rng,undefined)
      assert.equal(board.eco.rng,undefined)
      assert.equal(m.spawns.filter(t=>t.type==='leader').length,3)
      assert.ok(m.spawns.every(t=>t.type==='leader'||M.explored(board,t)))
      assert.ok(board.units.every(t=>!t.side))
      assert.deepEqual(board.gold.slice(1),[0,0])
      const c=M.v7Context(board)
      for(const u of actual){
        const home=m.spawns.find(t=>t.type==='leader'&&t.side===u.side)
        assert.equal(M.distance(home,u),0)
        if(!u.side)continue
        assert.equal(M.explored(board,u),false)
        assert.equal(m.tiles[u.y][u.x],'.')
        assert.notEqual(map.tiles[u.y][u.x],'.')
        const t=c.ranked.find(t=>t.side===u.side)
        assert.equal(t.lord,undefined)
        assert.equal(t.goal,home)
        assert.equal(t.goal.id,undefined)
      }
    }
    mask.wrap(s=>{inspect(s);return {next:inspect}})(v).next(v)
    assert.equal(M.mapOf(v),map)
    assert.ok(g.act({kind:'end'}))
  }
}))

test('a scout reveals a displaced leader, a strike runs, then V13.12 restarts once on the updated board',()=>fixture(f=>{
  const {M,g,view}=f,enemy=target(g),id=enemy.id
  assert.ok(!M.explored(view(),enemy))
  const memory={},model={...M.v1312Model,memory},starts=[]
  const p=probe(f,v=>{
    starts.push(v)
    const driver=M.v1312Turn(v,model)
    assert.equal(memory.history.length,1)
    if(starts.length>1)return driver
    let first=true
    return {next(){assert.ok(first,'stale driver reused after strike');first=false;return scout}}
  })
  assert.deepEqual(p.next(),scout)
  assert.deepEqual(p.windows,[])
  assert.ok(g.act(scout))
  assert.ok(M.explored(view(),enemy))
  assert.equal(M.v4Visible(view()).units.find(u=>u.id===id)?.hp,1)
  for(const kind of ['move','attack']){
    const action=p.next(),event=p.events.at(-1)
    assert.equal(action.kind,kind)
    assert.equal(event.target,id)
    assert.equal(event.trigger,1)
    assert.deepEqual(event.action,action)
    if(kind==='attack')assert.equal(action.target,id)
    assert.ok(g.act(action))
  }
  assert.equal(p.windows.length,1)
  assert.equal(p.windows[0].fresh,1)
  assert.ok(p.windows[0].offers>0)
  assert.equal(starts.length,1)
  const resumed=p.next()
  assert.equal(starts.length,2)
  assert.ok(!starts[1].units.some(u=>u.id===id))
  assert.equal(starts[1].units.find(u=>u.id===p.events[0].actor).acted,true)
  assert.ok(g.act(resumed))
}))

test('opening-only and rejected bids preserve the original cursor after scouting',()=>{
  const cases=[[styles.opening,interrupt],[styles.contact,interrupt],[styles.contact,monitor]]
  for(const [style,start] of cases)fixture(f=>{
    const {g}=f
    target(g)
    if(style===styles.contact)for(const u of g.s.units)if(!u.side&&u.id!==scout.id)u.acted=true
    let starts=0
    const p=probe(f,()=>{
      starts++
      const orders=[scout,{kind:'end'}]
      return {next:()=>orders.shift()}
    },style,start)
    assert.ok(g.act(p.next()))
    assert.deepEqual(p.next(),{kind:'end'})
    assert.equal(starts,1)
    assert.deepEqual(p.events,[])
    assert.deepEqual(p.windows.map(w=>[w.at,w.offers]),style===styles.opening?[]:[[1,0]])
  })
})

test('monitor catches a leader revealed by hireHero that the archived action filter misses',()=>fixture(f=>{
  const {M,g,view}=f,enemy=target(g,2,7)
  g.s.gold[0]=500
  for(const key of Object.keys(g.s.eco.stocks[0]))g.s.eco.stocks[0][key]=99
  assert.ok(g.act({kind:'economy',op:'build',type:'hall'}))
  assert.ok(!M.explored(view(),enemy))
  const hire={kind:'hireHero',hero:'odan'}
  const base=()=>{
    const actions=[hire,{kind:'end'}]
    return {next:()=>actions.shift()}
  }
  const p=probe(f,base),updated=probe(f,base,styles.contact,monitor)
  assert.deepEqual(p.next(),hire)
  assert.deepEqual(updated.next(),hire)
  assert.deepEqual(updated.windows,[])
  assert.ok(g.act(hire).some(e=>e.kind==='recruit'))
  assert.ok(M.explored(view(),enemy))
  const other=probe(f,()=>({next:()=>({kind:'end'})}))
  const possible=other.next()
  assert.ok(other.windows[0].offers>0)
  assert.equal(other.events[0].target,enemy.id)
  // Negative control for the sealed version. Reproduce the missed opportunity
  // and execute the alternative from exactly the same current board.
  assert.deepEqual(p.next(),{kind:'end'})
  assert.deepEqual(p.windows,[])
  assert.equal(possible.kind,'move')
  const actual=updated.next()
  assert.deepEqual(actual,possible)
  assert.deepEqual(updated.windows,[{...other.windows[0],at:1}])
  assert.equal(updated.events[0].target,enemy.id)
  assert.equal(updated.events[0].trigger,1)
  assert.ok(g.act(actual))
}))

test('monitor leaves a complete active V13.12 turn uninterrupted when no leader appears',()=>fixture(f=>{
  const {M,g,mask,view}=f
  g.s.round=5
  const point=g.snapshot()
  function run(enabled){
    const model={...M.v1312Model,memory:{}},actions=[]
    let starts=0
    const base=v=>{starts++;return M.v1312Turn(v,model)}
    const dead=()=>assert.fail('unexpected offer or intervention')
    const controller=enabled?monitor(M,{notify:dead},base,dead,styles.contact.strike):base
    const driver=mask.wrap(controller)(view())
    while(g.side===0&&g.s.phase==='playing'){
      const v=view()
      assert.ok(!v.units.some(u=>u.side&&u.type==='leader'))
      const action=driver.next(v)
      actions.push(action)
      assert.ok(actions.length<512)
      assert.ok(g.act(action))
    }
    assert.equal(starts,1)
    assert.ok(actions.length>1)
    assert.equal(actions.at(-1).kind,'end')
    return {actions,history:model.memory.history,result:g.result(),rng:g.s.rng}
  }
  const control=run(false)
  g.restore(point)
  assert.deepEqual(run(true),control)
}))

test('one native round is identical across all inactive interventions and rejects tampered replay',()=>fixture(f=>{
  const {M,mask,view}=f
  const map={config:{...config,limit:1},players:3,seats:[0,1,2],terrain:digest(M.mapOf(view()).tiles)}
  const control=game(M,mask,map,null),receipt=check(M,map,control)
  assert.equal(receipt.n,control.data.trace.length)
  assert.equal(receipt.repairs,0)
  assert.equal(control.data.result.reason,'timeout')
  assert.deepEqual([...new Set(control.data.trace.map(t=>t[0]))],map.seats)
  for(const seat of map.seats){
    const one=game(M,mask,map,seat,(P,ctx,base,record)=>
      playStyle(P,ctx,base,record,null,styles.contact))
    assert.deepEqual(check(M,map,one,seat),receipt)
    assert.deepEqual(one,control)
  }
  const bad=structuredClone(control)
  bad.data.combat^=1
  assert.throws(()=>check(M,map,bad))
  const forged=structuredClone(control)
  forged.data.result.winner=0
  assert.throws(()=>check(M,map,forged))
}))

test('native interventions follow disclosed targets throughout an unmodified three-seat match',()=>fixture(f=>{
  const {M,mask,g,view}=f
  const map={config,players:3,seats:[0,1,2],terrain:digest(M.mapOf(view()).tiles)}
  const one=game(M,mask,map,0,(P,ctx,base,record)=>
    playStyle(P,ctx,base,record,null,styles.contact))
  const receipt=check(M,map,one,0)
  assert.equal(receipt.repairs,0)
  assert.ok(receipt.orderCount>0)
  assert.deepEqual(one.orders.slice(1),[[],[]])
  assert.deepEqual(one.observations.map(({value:v})=>[v.round,v.at]),[[7,5],[9,10]])
  const windows=new Map(one.observations.map(t=>[t.offset,t.value]))
  const events=new Map(one.orders[0].map(t=>[t.offset,t]))
  assert.equal(events.size,one.orders[0].length)
  const starts=new Map(),targets=new Set()
  assert.equal(g.s.rng=g.s.rng>>>0,one.data.combat)
  let previous
  for(const [i,[k,r,a]] of one.data.trace.entries()){
    assert.equal(g.side,k)
    assert.equal(g.s.round,r)
    if(k===0&&!starts.has(r))starts.set(r,i)
    const e=events.get(i),w=windows.get(i)
    if(w){
      assert.equal(i-starts.get(r),w.at)
      assert.equal(one.data.trace[i-1][2].kind,'move')
      assert.equal(w.chosen,e.actor)
      assert.ok(!previous.units.some(u=>u.id===e.target))
      targets.add(e.target)
    }
    if(e){
      assert.equal(k,0)
      assert.equal(e.round,r)
      assert.deepEqual(e.action,a)
      assert.equal(windows.get(starts.get(r)+e.trigger).chosen,e.actor)
      const v=view(),lord=M.v4Visible(v).units.find(u=>u.id===e.target)
      assert.ok(lord?.side&&lord.type==='leader'&&M.explored(v,lord))
      assert.equal(lord.hp,e.hp)
      assert.equal(lord.side,e.side)
      if(a.kind==='attack')assert.equal(a.target,lord.id)
    }
    previous=k===0&&a.kind==='move'?view():undefined
    assert.ok(g.act(a))
  }
  assert.equal(targets.size,2)
  assert.deepEqual(g.result(),one.data.result)
}))
