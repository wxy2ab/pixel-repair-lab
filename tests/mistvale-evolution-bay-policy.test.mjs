import test from 'node:test'
import assert from 'node:assert/strict'
import {travelTime,observe,route,catalog,deferred,pick,direct,predict} from '../scripts/mistvale-evolution-bay-policy.mjs'
import {utilities,recipes,choice,fit} from '../scripts/mistvale-evolution-bay-fit.mjs'

const p=x=>({x,y:0})
test('hex arrival estimates respect unknown hexes, hard obstacles and unit mobility',()=>{
  const time=(s,u)=>travelTime([s],p(0),[p(s.length-1)],u)
  assert.equal(time('...'),2)
  assert.equal(time('.?.'),2.5)
  assert.equal(time('.m.',{fly:true}),80)
  assert.equal(time('.w.'),6)
  assert.equal(time('.w.',{water:'aquatic'}),2)
  assert.equal(time('.f.',{fly:true}),2)
  assert.equal(travelTime(['...'],p(0),[],{}),80)
})
const M={v4Visible:v=>v,mapOf:s=>s.map,distance:(a,b)=>Math.abs(a.x-b.x),
  explored:(s,u)=>u.x<2,townLimits:v=>({actions:v.limit}),stats:u=>u.r,formation:u=>u.form,
  v11Orders:{funds:s=>s.gold[0]},ecoStock:()=>({wood:2})}
const chief={...p(0),type:'leader',side:0,hp:30}
const friend={...p(1),type:'archer',side:0,hp:24,mp:5,r:{reach:2,hp:24,mp:5,attacks:[{damage:2,strikes:3}]}}
const frame=()=>({config:{victory:'leaders'},side:0,round:1,fog:true,units:[chief,friend],
  gold:[10,30],bag:{},map:{spawns:[{type:'leader',side:1,...p(3)}],rules:{},w:4,h:1,tiles:['kfmw']}})
const policy={kind:'bay-1',round:4,model:{keys:[],bias:[.4,.2],floor:.1,arms:['salvo','cross']}}
test('masked terrain, invisible enemy and rival cash do not affect public readout',()=>{
  const live=frame(),a=observe(M,live)
  assert.equal(a.route,3)
  assert.equal(a.shooters,1)
  assert.equal(a.enemies,0)
  live.units.push({...p(2),side:1,hp:99,type:'leader'})
  live.map.tiles=['kf..']
  live.gold[1]=999
  Object.defineProperty(live.config,'seed',{get(){throw Error('seed')}})
  assert.deepEqual(observe(M,live),a)
  live.units=[chief]
  assert.equal(observe(M,live).shooters,0)
  live.units=[]
  assert.equal(observe(M,live),null)
})
test('only legal slots decide and timing gates reject early-only tactics',()=>{
  const live=frame()
  assert.equal(route(M,live,policy),'base')
  live.round=4
  assert.equal(route(M,live,policy),'salvo')
  assert.equal(route(M,live,{...policy,model:{...policy.model,arms:['surge','solo']}}),'base')
  for(const change of [{side:1},{limit:1},{config:{victory:'other'}}])
    assert.equal(route(M,{...live,...change},policy),'base')
  assert.equal(pick(policy.model,null),'base')
  assert.equal(pick({...policy.model,floor:.4},{}),'base')
})
test('deferred decisions use only common-prefix observations, no ghost orders',()=>{
  const events=[],calls=[],notifications=[]
  let base=0,requests=0
  const ctx={notify:k=>notifications.push(k),fallback:()=>++requests}
  const make=k=>(M,ctx)=>{
    const history=[]
    return v=>{history.push(v.round);ctx.notify(k);ctx.fallback();calls.push([k,...history]);return k}
  }
  const f=direct(M,ctx,{},e=>events.push(e),policy,()=>++base,make)
  const v=frame()
  for(const round of [1,2,3])assert.equal(f({...v,round}),round)
  assert.deepEqual([requests,notifications.length,events.length,calls.length],[0,0,0,6])
  for(const round of [4,5])assert.equal(f({...v,round}),'salvo')
  assert.deepEqual(events,[{stage:'bay',round:4,arm:'salvo'}])
  assert.deepEqual(calls.at(-1),['salvo',1,2,3,4,5])
  assert.deepEqual([requests,notifications.length,base],[2,2,3])
})
const result=(hash,win=false,timeout=false)=>({hash,win,timeout})
test('repeated execution traces count once when learning a family mean',()=>{
  const r={base:result('a'),surge:result('b',true),column:result('c'),solo:result('c')}
  const arms=catalog.slice(0,3)
  assert.deepEqual(utilities({results:r},arms,.5),[.75,.25,.25])
  r.solo= result('c',true)
  assert.throws(()=>utilities({results:r},arms,.5))
  r.solo=result('d',false,true)
  assert.deepEqual(utilities({results:r},arms,0),[1,0,-.6])
})
test('all recipes round-trip, exclude same-batch labels and forbidden columns',()=>{
  const rows=Array.from({length:48},(_,i)=>{
    const one={duel:1,triple:0,four:0,contact:i%2}
    const results=Object.fromEntries(catalog.map(a=>[a,result(a,a==='salvo')]))
    return {index:2,i:i>>1,players:2,one,four:one,results:{base:result('base'),...results}}
  })
  for(const r of recipes){
    const v=fit(rows,r,3),copy=JSON.parse(JSON.stringify(v))
    assert.deepEqual(v.model.arms,r.round===1?catalog:deferred)
    assert.deepEqual(predict(copy.model,rows[0].one),predict(v.model,rows[0].one))
    assert.equal(choice(copy,rows[0]),'salvo')
    assert.throws(()=>fit(rows,r,2))
    if(r.round===4)assert.equal(choice(copy,{...rows[0],four:null}),'base')
  }
  rows[0].one.seed=13
  assert.throws(()=>fit(rows,recipes[0],3))
})
