import {test} from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {domain} from '../scripts/mistvale-evolution-inlet-flow.mjs'
import {menu,observe,choose,train,validateMaps} from '../scripts/mistvale-evolution-inlet-relay-model.mjs'
import {relay,readHandoff} from '../scripts/mistvale-evolution-inlet-relay-flow.mjs'

function board(i,index,limited){
  return {i,index,players:2,seats:[0,1],terrain:digest(['terrain',i]),
    config:{seed:100+i,races:[0,1],sides:2,mode:'war',size:3,victory:'eliminate',
      richness:1,fog:'all',...(limited?{townLimits:{actions:2}}:{})}}
}
function panel(m){
  return m.seats.map(seat=>{
    const results={}
    for(const arm of menu(domain(m.config))){
      const winner=arm==='base'?0:seat
      results[arm]={hash:digest([m.i,arm,arm==='base'?-1:seat]),winner,win:seat===winner,
        timeout:false,actions:24,losses:2,rounds:4}
    }
    return {seat,results}
  })
}
function memory(){
  const data=new Map()
  return {data,has:k=>data.has(k),get:k=>structuredClone(data.get(k)),
    put(k,t,strict){
      if(!strict&&!data.has(k))data.set(k,structuredClone(t))
      assert.equal(digest(data.get(k)),digest(t),'Mismatch '+k)
    }}
}
function fixture(){
  const store=memory()
  const history=[board(1,209,true),board(2,210,false)].map(m=>observe(m,panel(m),m.index,['base','base']))
  const queue=[board(3,240,true),board(4,215,true),board(5,217,false),board(6,213,true),board(7,211,true)]
  const headers={end:210,split:'search',upstream:digest('raw')}
  const source={history,queue,heads:train(history,211).heads,provenance:headers,closed:0,begun:1,calls:[],
    started(j){
      const dir='group-0'+Math.floor(j/2)+'/'
      assert.ok(store.has(dir+'plan')&&store.has(dir+'model'))
      return j<this.begun
    },
    sealed(j){return j<this.closed},
    read(j,upstream){
      assert.ok(store.has('ready-'+Math.floor(j/2)))
      assert.equal(upstream,j===0?headers.upstream:digest(['stamp',j-1]))
      const m=queue[j]
      this.calls.push(j)
      return {rows:panel(m),original:'base',upstream:digest(['stamp',j])}
    }}
  return {source,store}
}
function drain(it){
  while(true){
    const step=it.next()
    if(step.done||step.value.status==='waiting')return step.value
  }
}
test('Requires complete search bootstrap, no plan or reads for partial seed',()=>{
  for(const invalid of [{end:209},{split:'dev'}]){
    const {source,store}=fixture()
    Object.assign(source.provenance,invalid)
    assert.throws(()=>drain(relay(source,store)))
    assert.equal(store.data.size,0)
    assert.deepEqual(source.calls,[])
  }
})
test('Freeze before reads, restart with partially opened map, retain original boundary',()=>{
  const {source,store}=fixture()
  const run=(verify=false)=>drain(relay(source,store,{width:2,verify}))
  assert.equal(run().status,'waiting')
  assert.deepEqual(store.get('ready-0').known,[true,false])
  assert.deepEqual(source.calls,[])
  source.closed=1
  source.begun=2
  assert.equal(run().pages,1)
  assert.equal(run(true).status,'pending-page')
  assert.ok(!store.has('closed-0'))
  assert.ok(!store.has('ready-1'))
  source.closed=2
  assert.equal(run().status,'waiting')
  const report=store.get('group-00/report')
  assert.deepEqual([report.stats.forward.maps,report.stats.trainOnly.maps],[1,1])
  assert.equal(report.prospective.balanced.calls.length,6)
  assert.deepEqual(store.get('ready-1').known,[false,false])
  source.closed=3
  source.begun=4
  assert.equal(run().pages,3)
  source.closed=4
  assert.equal(run().pages,4)
  assert.deepEqual(store.get('ready-2').known,[false])
  source.begun=5
  source.closed=5
  const result=run(),{model,state,receipt}=readHandoff(store,result.key)
  assert.equal(result.status,'complete')
  assert.deepEqual([receipt.summary.forward.maps,receipt.summary.trainOnly.maps],[4,1])
  assert.deepEqual(state.history.map(t=>t.source),[209,210,240,215,217,213,211])
  assert.deepEqual(state.history.map(t=>t.index),[209,210,211,211,212,212,213])
  assert.deepEqual([model.index,model.maps,model.seats,model.limited],[214,7,14,10])
  assert.equal(model.heads.quota.open.n,10)
  assert.equal(store.get('group-02/model').heads.quota.open.n,8)
  assert.deepEqual(model,train(state.history,state.index))
  assert.deepEqual(store.get('group-03/plan').decisions,[])
  assert.deepEqual(run(true),result)
  assert.deepEqual(run(),result)
  assert.throws(()=>readHandoff(store,'wrong'))
  store.data.get('state').history.pop()
  assert.throws(()=>readHandoff(store,result.key))
})
test('Lookahead, duplicate maps, changed evidence, missing seats and unfinished panels are rejected',()=>{
  const {source,store}=fixture(),m=source.queue[0]
  assert.throws(()=>train(source.history,210))
  assert.throws(()=>validateMaps([m,m]))
  assert.throws(()=>validateMaps([{...m,config:{...m.config,seed:0x80000000}}]))
  const bad=panel(m)
  assert.throws(()=>observe(m,bad.slice(1),211,['base','base']))
  delete bad[0].results.guild
  assert.throws(()=>observe(m,bad,211,['base','base']))
  source.closed=source.begun=5
  const result=drain(relay(source,store,{width:2}))
  assert.equal(result.handoff.summary.forward.maps,0)
  store.data.get('ready-0').known[0]=false
  assert.throws(()=>drain(relay(source,store,{width:2,verify:true})),/Mismatch ready-0/)
  store.data.get('ready-0').known[0]=true
  store.data.delete('closed-1')
  assert.throws(()=>drain(relay(source,store,{width:2,verify:true})),/Missing group receipt/)
})
test('No seed, terrain or other faction needed to deploy the independent model',()=>{
  const {source}=fixture(),model=train(source.history,211)
  for(const m of source.queue){
    const {seed,races,...publicRules}=m.config
    assert.deepEqual(choose(model,m.config,races[0]),choose(model,publicRules,races[0]))
    assert.ok(menu(domain(m.config)).includes(choose(model,publicRules,races[0]).player))
  }
})
test('Crash after source closure or terminal freeze can be resumed without reclassifying pages',()=>{
  const {source,store}=fixture()
  source.closed=source.begun=5
  const it=relay(source,store,{width:2})
  assert.equal(it.next().value.status,'ready')
  assert.equal(drain(relay(source,store,{width:2,verify:true})).status,'pending-close')
  while(!it.next().value.terminal){}
  assert.equal(drain(relay(source,store,{width:2,verify:true})).status,'pending-handoff')
  const result=drain(relay(source,store,{width:2}))
  assert.equal(result.handoff.summary.forward.maps,0)
})
