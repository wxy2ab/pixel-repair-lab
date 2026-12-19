import test from 'node:test'
import assert from 'node:assert/strict'
import {campaign,lookup,matchesPath,sense} from '../scripts/mistvale-evolution-campaign-policy.mjs'
import {alternatives,diff,distinct,idOf,starters,utility} from '../scripts/mistvale-evolution-campaign-variants.mjs'
import {archive,mark,propose,train} from '../scripts/mistvale-evolution-campaign-evolve.mjs'
import {activate,features,fitGate,selectMethod,selectPolicy,utility as reward} from '../scripts/mistvale-evolution-campaign-gate.mjs'
import {resolve} from '../scripts/mistvale-evolution-reactive-format.mjs'

const plain={classifier:{version:1,trees:{}},split:{}}
const keep={base:'keep'}
const option=(name,x,action)=>({name,x,plan:action?{actions:[action]}:undefined})
const context=(foes=0)=>({sides:3,troops:8,foes,fog:1,limited:0,city:1})
function army(foes=0,type='archer'){
  const recruit=type=>({kind:'recruit',type,x:1,y:2})
  const stats={mp:6,fly:0,hp:30,power:24,cost:18,heal:0,reach:2}
  return [option('keep',context(foes),recruit(type)),
    option('force',{...stats,reach:3},recruit('longbow')),
    option('guard',{...stats,hp:35,heal:6},recruit('priest')),
    option('saving',{...stats,mp:8,cost:12,reach:1},recruit('rider'))]
}
const axis=visible=>[option('keep',context()),
  option('redirect',{visible,near:12,guarded:1,region:2,ready:3,span:3})]
function market(){
  const action=branch=>({kind:'economy',op:'upgrade',type:'market',index:6,branch})
  return [option('keep',context(),action(1)),
    option('branch',{yield_gem:1,yield_wood:0,yield_stone:0,yield_metal:0,yield_gold:0},action(2))]
}
function history(program=keep){
  const events=[],pick=campaign(plain,program,events)
  pick('edit-army',army())
  pick('edit-upgrade',market())
  pick('edit-army',army(12))
  pick('edit-axis',axis(1))
  return {program,events,hash:'root',actions:100,turns:10,attacks:6,exchanges:2,
    survivors:2,alive:false,share:0,reward:0,win:false}
}

test('Contact persists after fog returns and phase overrides follow the last actual recruit',()=>{
  const phase=sense()
  assert.deepEqual([0,1,12,11,5,0].map(n=>phase(context(n))),
    ['opening','advantage','pressure','line','advantage','advantage'])
  assert.equal(phase({foes:0,troops:6}),'line')
  const program={base:'keep',army:'volley','pressure.army':'support'},events=[]
  const decide=campaign(plain,program,events)
  assert.equal(decide('edit-army',army()),0)
  assert.equal(decide('edit-upgrade',market()),0)
  assert.equal(decide('edit-army',army()),1)
  assert.equal(decide('edit-army',army()),0,'the previous actual recruit was a longbow')
  assert.equal(decide('edit-army',army(12)),2)
  assert.equal(decide('edit-army',army(12,'priest')),2)
  assert.equal(decide('edit-army',army(12)),0)
  assert.ok(matchesPath(program,events))
  assert.equal(lookup({base:'keep',army:'reach'},events[0]),1)
  assert.throws(()=>lookup({base:'missing'},events[0]),/Unavailable policy/)
})

test('Programs with the same visible prefix compute the same picks despite private metadata',()=>{
  const a=[],b=[]
  const left=campaign(plain,keep,a),right=campaign(plain,{base:'keep',army:'volley'},b)
  for(const [kind,plans] of [['edit-army',army()],['edit-upgrade',market()],['edit-army',army()]]){
    const other=structuredClone(plans)
    for(const p of other){
      for(const k of ['seed','seat','turn','stream','winner','id'])
        Object.defineProperty(p.x,k,{get:()=>assert.fail('Private input '+k)})
      Object.assign(p.plan.actions[0],{x:50,y:3,id:100})
    }
    left(kind,plans)
    right(kind,other)
  }
  assert.deepEqual(a.slice(0,2),b.slice(0,2))
  assert.deepEqual(a[2].picks,b[2].picks)
  assert.deepEqual([a[2].choice,b[2].choice],[0,1])
  assert.ok(!matchesPath(keep,b))
})

test('Selective routing suppresses unseen redirection while the shared proposal state still advances',()=>{
  const redirect={kind:'edit-axis',plans:axis(0),choice:1}
  const change={kind:'edit-upgrade',plans:market(),choice:1}
  const policy=resolve([[redirect,change],[{...change,choice:0}]])
  const events=[],pick=campaign(policy,{base:'selective'},events)
  assert.equal(pick(redirect.kind,redirect.plans),0)
  assert.equal(events[0].picks.shared,1)
  assert.equal(pick(change.kind,change.plans),1)
  assert.equal(campaign(policy,{base:'selective'})(change.kind,change.plans),0)
  assert.equal(campaign(policy,{base:'selective'})('edit-axis',axis(1)),1)
})

test('Scoped edits mask global alternatives and exact path matches remove equivalent programs',()=>{
  const row=history({...keep,'pressure.army':'guard'})
  const gene=(scoped,key,value)=>alternatives(row,scoped).find(g=>g.key===key&&g.value===value)
  assert.equal(gene(false,'army','reach').count,1)
  assert.equal(gene(true,'pressure.army','guard'),undefined)
  assert.equal(gene(true,'pressure.army','reach').count,1)
  const equivalent={...row.program,train:'vigor',upgrade:'keep'}
  assert.ok(!distinct([row],equivalent))
  assert.deepEqual(diff(row,equivalent),{count:0,first:-1,roles:0})
  assert.ok(distinct([row],{base:'keep',army:'reach',upgrade:'gem'}))
  assert.deepEqual(diff(row,{base:'keep',army:'reach',upgrade:'gem'}),{count:3,first:0,roles:2})
  assert.equal(idOf(equivalent),idOf(Object.fromEntries(Object.entries(equivalent).reverse())))
})

test('Repeated outcomes are excluded from elites and credit only covers changed roles on the parent',()=>{
  const root=history(),program={...keep,army:'reach','pressure.army':'support',train:'march'}
  const proposal={parent:0,origin:'pair'}
  const child=mark([root],new Set(),{...history(program),hash:'child',attacks:12},proposal)
  assert.deepEqual(child.credit,['army=reach','pressure.army=support'])
  assert.ok(child.reward>0&&!child.duplicate)
  const old=mark([root],new Set(['child']),child,proposal)
  const repeated=mark([root,child],new Set(),{...child,attacks:200},proposal)
  for(const t of [old,repeated]){
    assert.ok(t.duplicate)
    assert.equal(t.reward,-.6)
  }
  assert.equal(utility({...child,win:true},root),1)
  assert.deepEqual(archive([root,child,repeated]),[1,0])
  const model=train([[root,child]],2)
  assert.deepEqual(Object.keys(model.table),child.credit)
  assert.equal(model.table['army=reach'].sum,child.reward/Math.sqrt(2))
})

test('A plateau widens proposal search, removes duplicate transfer programs and resets after a win',()=>{
  const row=[history()],model=train([row],3)
  assert.equal(model.stale,2)
  assert.ok(model.restart)
  assert.ok(!train([row],4).restart&&train([row],6).restart)
  const narrow=propose(row,0,3,{...model,restart:false}),wide=propose(row,0,3,model)
  assert.ok(wide.stats.generated>narrow.stats.generated)
  assert.ok(distinct(row,wide.program))
  assert.deepEqual(propose(row,0,3,model),wide)
  const program=starters[0],won={...history(program),parent:0,win:true,reward:1,credit:['army=volley']}
  const recovery=train([[row[0],won]],2)
  assert.equal(recovery.stale,0)
  assert.equal(recovery.restart,false)
  assert.equal(recovery.table['army=volley'].wins,1)
  const copy=Object.fromEntries(Object.entries(program).reverse())
  const duplicates=[{program},{program:copy},{program:keep}]
  const once=propose(row,0,2,recovery)
  assert.deepEqual(propose(row,0,2,{...recovery,wins:duplicates}),once)
  const dead=propose([{...row[0],events:[]}],0,2,recovery)
  assert.equal(dead.program,undefined)
  assert.ok(dead.stats.generated>0&&dead.stats.generated===dead.stats.ruledOut)
})

test('A restart can cross a mobile roster with the economy and flank choices of a different elite',()=>{
  const row=[history(),{...history({...keep,army:'mobile'}),reward:.6,hash:'mobile'},
    {...history({...keep,axis:'flank',upgrade:'exchange'}),exchanges:16,hash:'exchange'}]
  assert.deepEqual(archive(row),[1,2,0])
  const table=Object.fromEntries(['army=mobile','axis=flank','upgrade=exchange']
    .map(k=>[k,{n:3,sum:6}]))
  const model={table,wins:[],restart:true},before=structuredClone(row)
  const proposal=propose(row,0,3,model)
  assert.equal(proposal.origin,'crossover')
  assert.equal(proposal.parent,1)
  assert.deepEqual(proposal.program,{...keep,army:'mobile',axis:'flank',upgrade:'exchange'})
  assert.ok(distinct(row,proposal.program))
  assert.equal(diff(row[1],proposal.program).roles,2)
  assert.notEqual(propose(row,0,3,{...model,restart:false}).origin,'crossover')
  assert.deepEqual(row,before)
})

test('The selector commits once at the first actual disagreement, including a nonzero natural choice',()=>{
  const gate=['town',true,true,false]
  for(const accept of [false,true]){
    const contexts=[],calls=[]
    const primary=(kind,plans,i)=>{calls.push(kind);return calls.length===1?i:1}
    const decide=selectPolicy({gate},primary,f=>contexts.push(f))
    assert.equal(decide('edit-army',army(),2),2)
    assert.equal(contexts.length,0)
    const [kind,plans]=accept?['edit-upgrade',market()]:['edit-army',army(15)]
    assert.equal(decide(kind,plans),accept?1:0)
    assert.deepEqual(contexts,[features(kind,plans,1)])
    assert.equal(activate(gate,contexts[0]),accept)
    assert.equal(decide('edit-army',army(),2),accept?1:2)
    assert.equal(decide('edit-upgrade',market()),accept?1:0)
    assert.equal(contexts.length,1)
    assert.equal(calls.length,accept?4:2)
  }
  assert.equal(features('edit-army',army(),0),undefined)
  assert.equal(activate(true,undefined),false)
  assert.throws(()=>selectPolicy({gate:'bad'},()=>1)('edit-army',army()),/Invalid switching policy/)
})

test('Cross-validation holds out every seat on one board together and abstains on ties',()=>{
  const marketSignal=features('edit-upgrade',market(),1),armySignal=features('edit-army',army(),1)
  function seats(map,n,good){
    return Array.from({length:n},()=>({map,f:good?marketSignal:armySignal,base:!good,
      candidate:good,baseTimeout:false,candidateTimeout:false}))
  }
  // Holding out A leaves just one positive seat, below the four-example
  // threshold. Holding out B leaves all four positive seats on A.
  const rows=[...seats('A',4,true),...seats('B',1,true),...seats('C',3,false),...seats('D',3,false)]
  const {gate,table,method}=selectMethod(rows)
  assert.deepEqual(table.find(t=>t.method==='family'),{method:'family',reward:10,gained:1,lost:0,count:1})
  assert.equal(method,'family')
  assert.ok(activate(gate,marketSignal)&&!activate(gate,armySignal))
  assert.equal(selectMethod(rows.map(r=>({...r,base:false,candidate:false}))).method,'never')
  assert.equal(reward({...rows[0],candidateTimeout:true}),9)
  assert.equal(reward({...rows.at(-1),baseTimeout:true}),-9)
  assert.equal(fitGate(seats('A',3,true),'family'),false)
  const tree=fitGate([...seats('A',6,true),...seats('B',6,false)],'one')
  assert.ok(activate(tree,marketSignal)&&!activate(tree,armySignal))
  assert.throws(()=>fitGate(rows,'unknown'),/Unknown gate method/)
})
