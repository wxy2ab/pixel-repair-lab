import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,home,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {readModel,validate,dir,kinds,embedded} from '../scripts/mistvale-evolution-inlet-corridor-web.mjs'
import {launch,decide} from '../scripts/mistvale-evolution-inlet-corridor-web-policy.mjs'
import {difference,input} from '../scripts/mistvale-evolution-inlet-corridor-web-check.mjs'

test('only the two frozen public draft heads are deployable',()=>{
  for(const kind of kinds){
    const m=readModel(kind)
    validate(m)
    assert.throws(()=>validate({...m,start:{}}))
    assert.throws(()=>validate({...m,draft:{...m.draft,caravan:[]}}))
    m.draft.guild[3]=NaN
    assert.throws(()=>validate(m))
  }
  assert.throws(()=>readModel('terrain'))
})
test('a round-five attachment cannot recreate an opening, late turns never re-route',()=>{
  const nope=()=>{throw Error('unexpected decision')}
  const policy=launch({},null,v=>({next:()=>v.round}),nope,nope,readModel('local'))
  for(const round of [5,5,6,12,13])assert.equal(policy({round}).next(),round)
})
test('public features match both frozen decisions without their map, seat or outcome',()=>{
  const page=k=>get(join(home,k),'batch-205').rows
  const fields=page('bastion-see/1b6fd8522c08400d80eb58bb6dc7bcea2b433a56ab3a8554d7808433b4d8e6b1')
  const rows=page('pivot-data/51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05')
  const choices=get(dir,'choices')
  for(const kind of kinds){
    const model=readModel(kind)
    for(const [i,t] of rows.entries()){
      const x=input(kind,t,fields[i].draft)
      assert.equal(decide(model,x),choices[i].routes[kind+'Draft'])
      assert.equal(decide(model,{...x,invest:null}),'base')
      assert.equal(decide(model,{...x,enlist:null}),'base')
      assert.equal(decide(model,{...x,field:null}),kind==='local'?choices[i].routes.localDraft:'base')
      assert.throws(()=>input(kind,t,{...fields[i].draft,prefix:'wrong'}))
      assert.doesNotMatch(JSON.stringify(x),/"(?:seat|i|offset|prefix|preview|results|win|rng|seed)":/)
    }
  }
})
test('the first changed action can be later than the actual branch point',()=>{
  const trace=[[0,4,{kind:'end'}],[1,5,{kind:'end'}],[0,5,{kind:'end'}],[1,6,{kind:'move'}]]
  const other=structuredClone(trace),e={offset:1,prefix:digest(trace.slice(0,1))}
  assert.equal(difference(trace,other,1,e),null)
  other[3][2]={kind:'economy',op:'sell'}
  assert.deepEqual(difference(trace,other,1,e),{offset:3,round:6,from:'move',to:'sell'})
  assert.throws(()=>difference(trace,other,1,{offset:2,prefix:digest(trace.slice(0,2))}))
  other[0][2].kind='move'
  assert.throws(()=>difference(trace,other,1,e))
})
test('offline chooser includes public matrix and no training or node-only modules',async()=>{
  const {js,sources}=await embedded()
  assert.ok(sources['role-matrix']&&sources['inlet-bastion-field'])
  assert.doesNotMatch(js,/training|\.seed\b|\.rng\b|node:|\.results\b/)
})
