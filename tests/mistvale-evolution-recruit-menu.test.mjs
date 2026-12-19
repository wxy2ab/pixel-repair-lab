import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {draftOptions,withRecruit} from '../scripts/mistvale-evolution-recruit-menu.mjs'

const unit=(type,stats={})=>({type,mp:5,reach:2,fly:0,hp:28,cost:16,power:14,heal:0,...stats})
const order={kind:'recruit',type:'line',x:7,y:4,z:2}

test('Affordable specialists precede the remaining roster and every order preserves the exact cell',()=>{
  const army=[unit('line'),unit('spare'),unit('archer',{power:21,reach:3}),
    unit('medic',{hp:33,heal:5}),unit('runner',{mp:7}),unit('flyer',{mp:6,fly:1,cost:20}),
    unit('levy',{cost:10}),unit('too-rich',{cost:21,mp:12,power:60,hp:80})]
  const before=structuredClone({order,army})
  const choices=draftOptions(order,army,20)
  assert.deepEqual(choices.map(p=>p.name),
    ['original','speed','guard','saving','force','other-spare','other-runner'])
  for(const [i,type] of ['line','flyer','medic','levy','archer','spare','runner'].entries()){
    const {type:_,...stats}=army.find(u=>u.type===type)
    assert.deepEqual(choices[i].plan.actions,[{...order,type}])
    assert.deepEqual(choices[i].x,{...stats,gold:20})
  }
  assert.deepEqual({order,army},before)
})

test('A unit winning multiple roles appears once and a missing or unaffordable default is rejected',()=>{
  const best=unit('elite',{mp:9,hp:40,cost:10,power:30})
  const army=[unit('line'),best,unit('line'),{...best},unit('extra')]
  assert.deepEqual(draftOptions(order,army,16).map(p=>p.name),['original','speed','other-extra'])
  assert.deepEqual(draftOptions(order,[unit('line'),unit('elite',{cost:17})],16).map(p=>p.name),['original'])
  assert.throws(()=>draftOptions(order,army,15),assert.AssertionError)
  assert.throws(()=>draftOptions(order,[best],16),assert.AssertionError)
})

function fixture(t){
  const game=open({seed:135,size:3,races:[0,1],fog:'all',limit:2})
  t.after(()=>game.dispose())
  const view=game.view()
  const recruit={kind:'recruit',type:'infantry',...M.recruitCells(view)[0]}
  const original=t.mock.method(M,'v1313Turn',(_,model)=>model.driver)
  return {game,view,recruit,original}
}

test('Only the first ordinary recruit is editable across turns, and the replacement succeeds in the engine',t=>{
  const {game,view,recruit,original}=fixture(t)
  const hire={kind:'hireHero',hero:'test'},orders=[hire,recruit,recruit],memory={}
  let calls=0
  const model={memory,driver:{index:3,next:()=>orders.shift()},decide(kind,options,pick){
    calls++
    assert.equal(kind,'draft')
    assert.equal(pick,0)
    assert.deepEqual(options[0].plan.actions,[recruit])
    assert.ok(options.every(p=>p.x.gold===view.gold[0]&&p.x.cost<=view.gold[0]))
    const i=options.findIndex(p=>p.plan.actions[0].type==='rider')
    assert.ok(i>0)
    return i
  }}
  const chosen=withRecruit(()=>{
    const driver=M.v1313Turn(view,model)
    assert.equal(driver.index,3)
    assert.equal(driver.next(),hire)
    assert.equal(calls,0)
    const action=driver.next(view)
    assert.equal(driver.next(view),recruit)
    const next={...model,memory:structuredClone(memory),driver:{next:()=>recruit}}
    assert.equal(M.v1313Turn({...view,round:2},next),next.driver)
    return action
  })
  assert.equal(M.v1313Turn,original)
  assert.equal(calls,1)
  assert.deepEqual(chosen,{...recruit,type:'rider'})
  assert.ok(game.act(chosen))
  assert.ok(game.s.units.some(u=>u.type==='rider'&&!M.distance(u,recruit)))
})

test('A single affordable type consumes the first opportunity, while a fresh memory may retain option zero',t=>{
  const {view,recruit}=fixture(t)
  const poor={...view,gold:[12,0]}
  let calls=0
  const model={memory:{},driver:{next:()=>recruit},decide(){calls++;return 0}}
  withRecruit(()=>{
    const driver=M.v1313Turn(view,model)
    assert.equal(driver.next(poor),recruit)
    assert.equal(driver.next(view),recruit)
    assert.equal(calls,0)
    const fresh=M.v1313Turn(view,{...model,memory:{}})
    assert.equal(fresh.next(),recruit)
    assert.equal(fresh.next(),recruit)
    assert.equal(calls,1)
  })
})

test('The hook passes ordinary drivers through and restores its predecessor on errors and async misuse',t=>{
  const {view,recruit,original}=fixture(t)
  const driver={next:()=>recruit}
  withRecruit(()=>{
    assert.equal(M.v1313Turn(view,{driver}),driver)
    assert.equal(M.v1313Turn(view,{driver:null,memory:{},decide:assert.fail}),null)
  })
  assert.equal(M.v1313Turn,original)
  const failure=Error('decision failed')
  assert.throws(()=>withRecruit(()=>M.v1313Turn(view,{driver,memory:{},decide(){throw failure}}).next()),failure)
  assert.equal(M.v1313Turn,original)
  assert.throws(()=>withRecruit(()=>Promise.resolve()),assert.AssertionError)
  assert.equal(M.v1313Turn,original)
})
