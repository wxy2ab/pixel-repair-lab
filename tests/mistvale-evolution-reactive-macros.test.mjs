import assert from 'node:assert/strict'
import {test} from 'node:test'
import {macro,nextGenome,reward,sizes} from '../scripts/mistvale-evolution-reactive-macros.mjs'
import {scoreTransfer} from '../scripts/mistvale-evolution-reactive-transfer.mjs'
import {compile} from '../scripts/mistvale-evolution-reactive-merge.mjs'
import {dispatch} from '../scripts/mistvale-evolution-reactive-union.mjs'
import {resolve,shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {checkOutcomes} from '../scripts/mistvale-evolution-reactive-verify.mjs'

const army=[{name:'keep',x:{}},{name:'force',x:{power:24}},{name:'speed',x:{mp:6}}]
test('A strategic change persists across public offers but has a legal fallback',()=>{
  const decide=macro([1,1,1,1])
  for(let i=0;i<6;i++){
    assert.equal(decide('edit-army',army),1)
    assert.equal(decide('edit-army',[army[0],army[2]]),0)
    assert.equal(decide('edit-axis',[army[0],{name:'concentrate',x:{visible:i%2,span:1,ready:2}}]),i%2)
  }
  assert.equal(decide('edit-upgrade',[army[0],{name:'branch',x:{},plan:{actions:[{type:'market',branch:2}]}}]),1)
})
test('A new generation uses other games and avoids previously tried combinations',()=>{
  const first=nextGenome([[]],0)
  const own=[{genome:first,reward:-.3}]
  const evidence=Array.from({length:10},()=>({genome:first,reward:1}))
  assert.notDeepEqual(nextGenome([own,[]],0),nextGenome([own,evidence],0))
  const bank=[own,evidence]
  for(let i=0;i<48;i++){
    const genome=nextGenome(bank,0)
    assert.ok(genome.every((v,k)=>v>=0&&v<sizes[k]))
    assert.ok(!own.some(t=>String(t.genome)===String(genome)))
    if(own.length<12&&own.length%3===2)assert.equal(genome.filter((v,k)=>v!==own[0].genome[k]).length,1)
    own.push({genome,reward:-.32})
  }
  assert.equal(reward({}, {duplicate:true}),-.35)
  assert.equal(reward({}, {win:true}),1)
})
test('An incompatible witness cannot overwrite a preserved decision',()=>{
  const paths=[1,0,1].map((choice,i)=>({task:{stage:4,i},stream:0,hash:String(i),
    menus:[{kind:'edit-army',plans:army,choice}]}))
  const {policy,accepted,skipped}=compile(paths)
  assert.deepEqual(accepted.map(p=>p.task.i),[0,2])
  assert.deepEqual(skipped.map(p=>p.task.i),[1])
  assert.equal(dispatch(policy)('edit-army',army),1)
})
test('Paired transfer retains wins, losses and new timeouts',()=>{
  const games=[[true,false],[false,true],[true,true]].map(([base,candidate],i)=>({
    stage:7,i,players:3,at:i===2?-1:0,changed:base!==candidate,work:2,
    base,candidate,baseTimeout:false,candidateTimeout:i===0
  }))
  const s=scoreTransfer(games)
  assert.equal(s.gained,1)
  assert.equal(s.lost,1)
  assert.equal(s.net,0)
  assert.equal(s.triggered,2)
  assert.equal(s.candidateTimeouts,1)
  assert.equal(s.byPlayers[3].maps,3)
})

test('Only the conflicting recruitment rule needs a public game setting',()=>{
  function menu(city,choice){
    const plans=army.map(t=>({...t,x:{...t.x,sides:3,fog:1,limited:0,city}}))
    return {kind:'edit-army',plans,choice}
  }
  const a=menu(1,1),b=menu(0,0),c=menu(1,2)
  const policy=JSON.parse(JSON.stringify(resolve([[a],[b]])))
  assert.deepEqual(policy.split,{'edit-army':['city']})
  for(const m of [a,b])assert.equal(shared(policy)(m.kind,m.plans),m.choice)
  assert.equal(resolve([[a],[c]]),null)
  assert.deepEqual(resolve([[a]]).split,{})
})

test('A final loss cannot be relabeled as a win with the same trace hash',()=>{
  const a={hash:'same',win:false,timeout:false}
  const record={initial:[a],rounds:[{stream:4,root:{outcome:a},trials:[]}],final:[a]}
  assert.equal(checkOutcomes(record,[4],0),false)
  record.final[0]={...a,win:true}
  assert.throws(()=>checkOutcomes(record,[4],0),/Conflicting result/)
  record.final[0]={...a,hash:'new',win:true}
  assert.equal(checkOutcomes(record,[4],0),true)
})
