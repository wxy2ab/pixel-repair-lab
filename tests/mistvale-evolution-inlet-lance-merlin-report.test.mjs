// Synthetic SEARCH receipts only. The reader must never scan sibling revision folders.
import assert from 'node:assert/strict'
import test from 'node:test'
import {basename,join} from 'node:path'
import {status,checkpoints,panels} from '../scripts/mistvale-evolution-inlet-lance-merlin-report.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root as control,limit} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import * as school from '../scripts/mistvale-evolution-inlet-lance-merlin-school.mjs'
import * as cadence from '../scripts/mistvale-evolution-inlet-lance-merlin-cadence.mjs'
import * as arena from '../scripts/mistvale-evolution-inlet-lance-merlin-arena.mjs'
import * as depth from '../scripts/mistvale-evolution-inlet-lance-merlin-depth.mjs'
import * as halt from '../scripts/mistvale-evolution-inlet-lance-merlin-halt-learn.mjs'
import {summary} from '../scripts/mistvale-evolution-inlet-lance-merlin-learn.mjs'
import {outputs} from '../scripts/mistvale-evolution-inlet-lance-merlin-net.mjs'

test('upstream waiting is distinct from missing seals, stall and worker restart',()=>{
  const names=new Set(['closed-48.json']),keys=['closed-48','closed-49','closed-50']
  const state=(at,opt={})=>status(keys,names,{alive:true,threshold:60,now:100000,lastAt:1,...opt},
    i=>[{key:'school/through-48',at:2},{key:'control/'+keys[i],at}])
  assert.deepEqual(state(null).missing,['control/closed-49'])
  assert.equal(state(null).state,'waiting')
  assert.equal(state(1).state,'stalled')
  assert.equal(state(90000).state,'running')
  assert.equal(state(1,{started:99999}).state,'running')
  assert.equal(state(1,{alive:false}).state,'inactive')
  assert.equal(state(1,{stop:true}).state,'STOP')
  names.add('closed-50.json')
  assert.equal(state(1).state,'gap')
  assert.deepEqual(state(1).gaps,['closed-49'])
  assert.equal(state(1).done,1)
})

const rows={sizes:Array.from({length:73},(_,i)=>i),hashes:Array.from({length:72},(_,i)=>digest(i))}
const measure=(loss)=>({moves:1,heads:Object.fromEntries(outputs.map(k=>[k,
  {positives:1,missed:0,probability:0.5,constant:0.4,range:0.3,network:loss}]))})
function original(){
  const plan=school.plan,files={plan}
  let chain=digest(plan),previous=null
  for(const n of [48,72]){
    const tests=n===48?[]:Array.from({length:24},()=>({live:measure(.125),frozen:measure(.25)}))
    const score={live:summary(tests.map(t=>t.live)),frozen:summary(tests.map(t=>t.frozen))}
    const model=digest(files['model-'+n]={net:{epoch:1,n}})
    chain=digest(files['through-'+n]={n,up:rows.hashes[n-1],previous,chain,tests,block:score,all:score,
      training:n-12,calibration:12,epoch:1,model})
    previous=model
  }
  return files
}
test('first school model has no forecast. Later contact3 uses paired live and frozen totals',()=>{
  const files=original(),read=k=>checkpoints('school',k,rows,(d,key)=>files[key])
  assert.equal(read(1).contact3,null)
  assert.equal(read(2).contact3.network,.125)
  assert.equal(read(2).contact3.frozenNetwork,.25)
  assert.equal(read(2).forecastMaps,24)
  files['through-72'].all.live.moves++
  assert.throws(()=>read(2))
  files['through-72'].all.live.moves--
  files['model-72'].net.n++
  assert.throws(()=>read(2))
})
test('cadence accepts only the imported plan and the ordered travel chain',()=>{
  const old=original(),plan=cadence.plan,files={plan},last=digest(plan)
  let chain=last
  for(let j=0;j<48;j++)chain=digest(files['travel-'+j]={j,chain,up:rows.hashes[j],costs:[{}]})
  const blank=cadence.aggregate([]),policy=digest(files['policy-48']={plain:1,travel:2})
  files['through-48']={n:48,chain,last,previous:null,up:rows.hashes[47],parent:digest(old['through-48']),
    policy,tests:[],block:blank,all:blank,future:blank}
  const read=()=>checkpoints('cadence',1,rows,(d,key)=>{
    if(d===school.root)return old[key]
    assert.equal(d,cadence.root)
    return files[key]
  })
  assert.equal(read().model,policy)
  assert.equal(read().after144.all,null)
  files.plan={...plan,revision:'retired'}
  assert.throws(read)
  files.plan=plan
  files['travel-33'].costs[0].extra=[1]
  assert.throws(read)
})

test('depth checks prefix results and recomputes extra wins and the learned model',()=>{
  const controls={split:'search',revision:basename(control)}
  const parent={revision:arena.revision,split:'search',controls:digest(controls),school:digest(school.plan)}
  const plan={revision:depth.revision,split:'search',parent:digest(parent),from:48,limit}
  const b={win:false,hash:'a',actions:10,timeout:false},y={...b,hash:'b'},win={...b,hash:'c',win:true}
  const events=[1,2,3].map(offset=>({offset,branch:'cover',ctx:{}}))
  const record={seat:0,players:2,goal:'town',b,selections:{cover:'cover'},
    results:{keep:b,cover:y,follow:y},trials:{follow:{events}}}
  const a={j:48,chain:digest(parent),record},chain=digest(plan),up=digest(a)
  const model=halt.create(),p=halt.bid(model,record,events),ys=[b,y,win,y]
  const ticket={chain,j:48,seat:0,up,model:digest(model),p}
  const total=depth.totals()
  depth.collect(total,record,events,p,ys)
  halt.teach(model,record,events,p,ys)
  const item={chain,j:48,key:digest(ticket),up,ys,extra:{2:{next:3}},model:digest(model),total}
  const files={[depth.root]:{plan,'closed-48':item},[arena.root]:{plan:parent,'closed-48':a},
    [control]:{plan:controls},[join(depth.root,'map-48')]:{ticket,model}}
  const read=()=>panels('depth',1,(d,key)=>files[d][key])
  assert.equal(read().total.extraRecovers,1)
  assert.equal(read().total.additional,1)
  item.total.additional++
  assert.throws(read)
  item.total.additional--
  item.ys[1]=win
  assert.throws(read)
})
