import assert from 'node:assert/strict'
import test from 'node:test'
import {route,schedule,compare,summarize} from '../scripts/mistvale-evolution-harbor-four-trial.mjs'

test('only unrestricted four-seat leaders are in the developer panel',()=>{
  const config={sides:4,victory:'leaders',townLimits:{actions:0}}
  assert.equal(route(config),true)
  assert.equal(route({...config,sides:3}),false)
  assert.equal(route({...config,townLimits:{actions:1}}),false)
  assert.equal(route({...config,victory:'eliminate'}),false)
  assert.deepEqual(schedule,{start:5,fire:6,span:2,gate:8,axis:0,size:2,screen:false})
  assert.equal(Object.isFrozen(schedule),true)
})
function samples(){
  const base={data:{trace:[[0,4,{kind:'end'}],[1,5,{kind:'use',id:7}],[1,5,{kind:'end'}]],hash:'old',terrain:'map',combat:6},
    orders:[[],[],[],[]],observations:[]}
  const trial=structuredClone(base)
  const event={stage:'harbor',reason:'prepare',round:5,action:trial.data.trace[1][2]}
  trial.orders[1].push({...event,stage:'command/harbor',offset:1})
  trial.observations.push({offset:1,value:event})
  return {base,trial}
}
test('measure the actual command difference independently from the first intervention',()=>{
  const {base,trial}=samples()
  assert.equal(compare(base,trial,1).difference,null)
  trial.data.trace[2][2]={kind:'move',id:7}
  trial.data.hash='changed'
  const result=compare(base,trial,1)
  assert.equal(result.opening.offset,1)
  assert.equal(result.difference.offset,2)
  assert.equal(result.early,false)
  trial.data.trace[0][2].kind='attack'
  assert.throws(()=>compare(base,trial,1))
})
test('detect a visibility-only change and reject a different random stream',()=>{
  const {base,trial}=samples()
  trial.orders[1]=[]
  trial.observations=[]
  trial.data.trace[1][2]={kind:'end'}
  trial.data.hash='changed'
  assert.equal(compare(base,trial,1).early,true)
  trial.data.combat=7
  assert.throws(()=>compare(base,trial,1))
})
test('pair by map and seat with no incomplete rotation or repeated seat',()=>{
  const rows=[0,1,2,3].map(seat=>({seat,i:1,players:4,active:true,repairs:[0,0],difference:seat<3?{}:null,
    results:{base:{win:seat===1,timeout:false,hash:'base'},harbor:{win:seat===0||seat===2,timeout:false,hash:seat===3?'base':'seat'+seat}}}))
  const s=summarize(rows)
  assert.deepEqual([s.play.all.maps,s.play.all.games,s.changed],[1,4,3])
  assert.deepEqual(s.gained,['1/0','1/2'])
  assert.deepEqual(s.lost,['1/1'])
  assert.throws(()=>summarize(rows.slice(1)))
  assert.throws(()=>summarize([...rows,rows[0]]))
})
