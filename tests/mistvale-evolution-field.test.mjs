import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {installField} from '../scripts/mistvale-evolution-field.mjs'
import {trialModel,pairedSummary,adjustOrders} from '../scripts/mistvale-evolution-trials.mjs'
import {installAcademy} from '../scripts/mistvale-evolution-academy.mjs'
import {exportOffline} from '../scripts/mistvale-v13-auto-export.mjs'

const attack={kind:'attack',id:2,target:5,attack:0},end={kind:'end'}
const ward={kind:'order',id:1,order:'ward'}
function setup(first=attack){
  const unit=(id,x,hp)=>({id,x,hp,mp:3,side:0,type:id===1?'leader':'archer'})
  const s={phase:'playing',seat:0,side:0,chapter:1,round:8,commands:[{points:3,used:false}],
    gold:[22,0],eco:{wood:5,stone:5},units:[unit(1,0,40),{...unit(2,10,25),hero:{level:2}},
      unit(3,9,23),unit(4,11,15),{...unit(5,12,40),side:1},unit(6,5,40)]}
  const M={v1313Turn(){const queue=[first,end];return {next:()=>queue.shift()}},
    distance:(a,b)=>Math.abs(a.x-b.x),v4Visible:v=>v,
    stats:()=>({mp:3,hp:40,reach:3,attacks:[{strikes:2,reach:3}]}),
    townBlocked:()=>false,economy:{has:()=>true},ecoStock:s=>s.eco,
    heroUpgrade:()=>({methods:[{id:'xp',reason:'xp'},{id:'resources'}]}),
    heroTree:()=>[{id:'strength'}]}
  installField(M)
  const driver=arm=>M.v1313Turn(s,{weights:trialModel(arm)})
  return {s,M,driver}
}
test('A wounded group can use Rally once without dropping a queued strike',()=>{
  const {driver,s}=setup()
  const pilot=driver('orders')
  assert.deepEqual(pilot.next(s),{kind:'order',order:'heal',id:2})
  s.commands[0].used=true
  assert.equal(pilot.next(s),attack)
  assert.equal(pilot.next(s),end)
})
test('Keep the existing order when nothing can improve it and never consume a second order',()=>{
  const {driver,s}=setup(ward)
  s.units=s.units.filter(t=>!t.side)
  for(const u of s.units)u.hp=40
  assert.equal(driver('orders').next(s),ward)
  const t=setup()
  t.s.commands[0].used=true
  assert.equal(t.driver('orders').next(t.s),attack)
})
test('A paid hero level and Endurance precede the same strike and respect reserves, XP and town limits',async()=>{
  const {s,M,driver}=setup(),pilot=driver('school')
  assert.deepEqual(pilot.next(s),{kind:'levelHero',id:2,method:'resources'})
  s.units[1].hero.level=3
  assert.deepEqual(pilot.next(s),{kind:'talent',id:2,talent:'strength'})
  assert.equal(pilot.next(s),attack)
  assert.equal(pilot.next(s),end)
  s.units[1].hero.level=2
  s.gold[0]=18
  assert.equal(driver('school').next(s),attack)
  s.gold[0]=19
  M.townBlocked=()=>true
  assert.equal(driver('school').next(s),attack)
  M.townBlocked=()=>false
  M.heroUpgrade=()=>({methods:[{id:'resources'},{id:'xp'}]})
  assert.equal(driver('school').next(s),attack)
  let run=true
  const asyncPilot=await M.v1313Turn(s,{weights:trialModel('school')},true,()=>run)
  run=false
  assert.equal(asyncPilot.next(s),null)
})
test('Each experimental arm exports a self-contained policy and rejects invalid knobs',t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-field-')),file=join(dir,'field.html')
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  for(const name of ['school','orders','screen','shield','academy']){
    const weights=trialModel(name)
    assert.ok(exportOffline(weights,file))
    const html=readFileSync(file,'utf8')
    const from=html.indexOf('<script>globalThis.MV.v1313Model=')
    assert.ok(from>=0)
    const MV={v1313Turn:()=>8}
    runInNewContext(html.slice(from+8,html.indexOf('</script>',from)),{MV})
    assert.deepEqual(JSON.parse(JSON.stringify(MV.v1313Model.weights)),weights)
    assert.equal(MV.v1313Turn({},{weights:{heads:{}}}),8)
  }
  for(const field of [{},{school:{reserve:-1}},{command:{insert:4}}])
    assert.throws(()=>exportOffline({...trialModel('orders'),field},file))
  assert.throws(()=>exportOffline({...trialModel('screen'),screen:{min:0}},file))
  assert.throws(()=>exportOffline({...trialModel('screen'),screen:{min:1,early:'yes'}},file))
  assert.throws(()=>exportOffline({...trialModel('academy'),academy:{force:4}},file))
  assert.throws(()=>trialModel('__proto__'))
})

test('A drop in both movement orders per turn and attack tempo raises the intervention threshold only',()=>{
  const model=trialModel('orders')
  const stats={gate:{base:{turns:1791},candidate:{turns:1795},reason:'slower-attacks'},
    commands:{base:{march:250},candidate:{march:107}}}
  const next=adjustOrders(model,stats)
  assert.equal(model.field.command.insert,10)
  assert.equal(next.field.command.insert,23)
  assert.equal(next.field.command.charge,model.field.command.charge)
  stats.commands.candidate.march=0
  assert.equal(adjustOrders(model,stats).field.command.insert,100)
  stats.gate.reason='uncertain'
  assert.deepEqual(adjustOrders(model,stats),model)
})

test('A capped town invests only when legal, then trains the strongest reachable first attack',async()=>{
  const {s,M}=setup()
  s.units.push({id:7,side:0,hp:40,x:18,mp:4,type:'archer'},{id:8,side:0,hp:40,x:14,mp:4,type:'archer'})
  s.eco={gem:4,metal:2}
  let level=1,cap=1,blocked=false
  Object.assign(M,{capitalLevel:()=>2,townLimits:()=>({actions:cap}),inReach:()=>true,
    stats:u=>({hp:40,mp:3,reach:3,attacks:[{damage:u.id===8?25:8,reach:3}]}),
    economy:{has:(s,k,type,branch)=>!branch||branch===1&&level===2,
      plotIndex:()=>2,quote:()=>!blocked}})
  const model={weights:trialModel('academy')}
  installAcademy(M)
  const run=()=>M.v1313Turn(s,model)
  const driver=run()
  assert.deepEqual(driver.next(s),{kind:'economy',op:'upgrade',type:'academy',index:2,branch:1})
  assert.equal(driver.next(s),attack)
  s.eco.gem=3
  assert.equal(run().next(s),attack)
  level=2
  assert.deepEqual(run().next(s),{kind:'economy',op:'train',type:'flurry',id:8})
  blocked=true
  assert.equal(run().next(s),attack)
  blocked=false
  cap=0
  assert.equal(run().next(s),attack)
  cap=1
  s.units[0].hp=10
  assert.equal(run().next(s),attack)
  assert.equal(await M.v1313Turn(s,model,true,()=>false),null)
})
test('Paired outcomes retain unchanged trials and bootstrap complete maps only',()=>{
  const out={win:false,score:-.85,turns:9,attacks:14,hash:'a',timeout:false}
  const row={base:out,candidate:out,sides:2,seat:0,calls:{base:{ward:1},candidate:{ward:1}},reused:8}
  const result=pairedSummary([{...row,seed:1},{...row,seed:2,candidate:{...out,win:true,hash:'b'}}])
  assert.equal(result.changed,1)
  assert.equal(result.gate.games,2)
  assert.equal(result.gate.delta,.5)
  assert.equal(result.reused,16)
  assert.equal(result.gate.promote,false)
})
