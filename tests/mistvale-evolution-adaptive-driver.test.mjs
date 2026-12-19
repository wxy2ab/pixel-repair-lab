import test from 'node:test'
import assert from 'node:assert/strict'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {withAdaptive} from '../scripts/mistvale-evolution-adaptive-menu.mjs'

function fixture(t){
  const g=open({seed:135,races:[0,1,2],size:3,fog:'all',limit:5})
  t.after(()=>g.dispose())
  return g
}

test('A real opening reproduces the training menus and commands without forwarding parent choices',t=>{
  const g=fixture(t),saved=g.snapshot(),previous=M.v1313Turn
  function run(training){
    const edits=[],trace=[],model={memory:{},weights:empty()}
    function decide(kind,plans,natural){
      assert.ok(kind.startsWith('edit-'))
      assert.equal(natural,0)
      edits.push(structuredClone({kind,plans,natural}))
      return natural
    }
    const live=g.view()
    const driver=training?M.v1313Turn(live,{...model,decide:(kind,plans,i)=>
      kind.startsWith('edit-')?decide(kind,plans,i):i}):adaptiveDriver(M,previous,live,model,decide)
    do{
      assert.ok(trace.length<128)
      const a=driver.next(g.view())
      trace.push(a)
      assert.ok(g.act(a))
    }while(g.side===0&&g.s.phase==='playing')
    return {edits,trace,memory:model.memory}
  }
  const training=withAdaptive(()=>run(true))
  assert.ok(training.edits.some(e=>e.kind==='edit-axis'))
  assert.ok(training.edits.some(e=>e.plans[0].plan?.actions.length))
  g.restore(saved)
  assert.deepEqual(run(false),training)
  assert.equal(M.v1313Turn,previous)
})

test('An edited market branch drops the stale queue, keeps the same memory and uses a fresh view',t=>{
  const g=fixture(t)
  for(const k of Object.keys(M.ecoStock(g.s)))M.ecoStock(g.s)[k]=30
  assert.ok(g.act({kind:'economy',op:'build',type:'market'}))
  const live=g.view(),index=M.economy.plotIndex(live,'market')
  const order={kind:'economy',op:'upgrade',type:'market',index,branch:1}
  const model=Object.freeze({weights:empty(),memory:{},decide:assert.fail})
  const views=[]
  function previous(v,parent){
    assert.equal('decide' in parent,false)
    assert.equal(parent.memory,model.memory)
    assert.equal(parent.weights,model.weights)
    views.push(v)
    const queue=v===live?[order,{kind:'stale'}]:[{kind:'end'}]
    return {next:()=>queue.shift()}
  }
  const driver=adaptiveDriver(M,previous,live,model,(kind,plans,i)=>{
    if(kind==='edit-axis')return i
    assert.equal(kind,'edit-upgrade')
    assert.equal(plans[0].name,'keep')
    assert.deepEqual(plans[0].plan.actions,[order])
    assert.equal(plans[1].name,'branch')
    return 1
  })
  assert.equal(views.length,0)
  const edited=driver.next()
  assert.deepEqual(edited,{...order,branch:2})
  assert.ok(g.act(edited))
  const fresh=g.view()
  assert.equal(fresh.eco.sites[index].branch,2)
  assert.deepEqual(driver.next(fresh),{kind:'end'})
  assert.equal(views.length,2)
  assert.equal(views[1],fresh)
  assert.equal(model.decide,assert.fail)
})

test('A three-turn redirect follows the same sortie trajectory and expiration as training',t=>{
  const g=fixture(t),saved=g.snapshot(),end={kind:'end'}
  const previous=t.mock.method(M,'v1313Turn',()=>({next:()=>end}))
  function run(training){
    const model={memory:{}},steps=[],axes=[]
    function decide(kind,plans,i){
      assert.equal(kind,'edit-axis')
      axes.push(structuredClone(plans))
      if(axes.length>1)return i
      const selected=plans.findIndex(p=>p.name==='redirect'&&p.x.span===3)
      assert.ok(selected>0)
      return selected
    }
    for(let r=1;r<=4;r++){
      const live=g.view()
      const driver=training?M.v1313Turn(live,{...model,decide}):adaptiveDriver(M,previous,live,model,decide)
      const actions=[]
      while(g.side===0){
        assert.ok(actions.length<70)
        const a=driver.next(g.view())
        actions.push(a)
        assert.ok(g.act(a))
      }
      steps.push({actions,state:structuredClone(model.memory.axis)})
      while(g.side!==0)assert.ok(g.act(end))
    }
    return {steps,axes}
  }
  const expected=withAdaptive(()=>run(true))
  assert.deepEqual(expected.steps.map(x=>x.state?.left),[2,1,undefined,undefined])
  assert.ok(expected.steps[0].actions.some(a=>a.kind==='move'))
  assert.equal(expected.axes.length,2)
  g.restore(saved)
  assert.deepEqual(run(false),expected)
})
