import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M,dir} from '../scripts/mistvale-v9-runtime.mjs'
import {wide9} from '../scripts/mistvale-v9-drills.mjs'

const model=M.v9Model
const digest=()=>createHash('sha256').update(JSON.stringify(model)).digest('hex')
const fit=JSON.parse(readFileSync(new URL('fit.json',dir)))
const range=(start,n)=>Array.from({length:n},(_,i)=>start+i)

const train=[...range(8000,96),...range(8200,48)]
const dev=[...range(9000,16),...range(9100,8)]
const ids=[...train,...dev]
const heldOut=[...range(9500,24),...range(3000,48),...range(6000,16),
  ...range(7000,48),...range(10000,144),...range(11000,72)]

function lessonMap(index){
  assert.ok(ids.includes(index)&&!heldOut.includes(index),'Only V9 lesson boards are permitted')
  return wide9(index)
}

test('V9 training and validation inputs are isolated from selection and final evaluation',()=>{
  assert.equal(new Set(ids).size,ids.length)
  const files=readdirSync(dir).filter(name=>/^lesson-\d+\.json\.gz$/.test(name))
  assert.deepEqual(files.sort(),ids.map(i=>'lesson-'+i+'.json.gz').sort())
  assert.deepEqual([fit.train.maps,fit.dev.maps],[train.length,dev.length])
  const seeds=new Set(),hash=createHash('sha256')
  for(const index of ids){
    const bytes=gunzipSync(readFileSync(new URL('lesson-'+index+'.json.gz',dir)))
    hash.update(bytes)
    const row=JSON.parse(bytes)
    assert.equal(row.index,index)
    assert.equal(row.meta.seed,581000000+index)
    assert.ok(!seeds.has(row.meta.seed))
    seeds.add(row.meta.seed)
    assert.ok([3,4].includes(row.meta.size))
    assert.equal(row.meta.difficulty,2)
    if(index>=8200&&index<9000||index>=9100){
      assert.equal(row.meta.fog,'all')
      assert.equal(row.meta.sides,4)
    }
    if([8000,8004,8009,8095,8200,8247,9000,9015,9100,9107].includes(index)){
      const {s,meta}=lessonMap(index)
      assert.deepEqual(row.meta,meta)
      assert.ok(M.valid(s)&&M.v7Supported(s))
      const x=M.v9State(s)
      assert.ok(x.every(v=>Number.isFinite(v)&&Math.abs(v)<=2))
      assert.ok(row.trials.length>0)
      assert.ok(model.nets.every(net=>net.dims[0]===x.length))
      for(const trial of row.trials)assert.deepEqual(trial.path[0].x,x)
    }
  }
  // Compare only index ranges. Never construct a held-out map here.
  for(const index of heldOut)assert.ok(!seeds.has(581000000+index))
  assert.equal(hash.digest('hex'),fit.dataSHA256)
})

test('published V9 scores select the model-only doctrine without spending search commands',()=>{
  assert.equal(digest(),fit.modelSHA256)
  assert.deepEqual(M.v9Names,['phalanx','rangers','relief','dash','steel','reserves'])
  assert.deepEqual(model.names,M.v9Names)
  assert.equal(model.nets.length,fit.report.members.length)
  assert.ok(model.nets.length)
  for(const {dims,w} of model.nets){
    assert.ok(dims.length>=2&&dims.every(n=>Number.isInteger(n)&&n>0))
    assert.equal(dims.at(-1),M.v9Names.length)
    assert.equal(w.length,dims.slice(1).reduce((sum,n,i)=>sum+n*(dims[i]+1),0))
    assert.ok(w.every(Number.isFinite))
  }
  for(const i of [8000,8001,8002,8004,8009,8200,8247]){
    const {s}=lessonMap(i),prior=M.companyChoice(M.v9State(s),model)
    assert.equal(prior.values.length,M.v9Names.length)
    assert.ok(prior.values.every(q=>Number.isFinite(q)&&Math.abs(q)<=1))
    const turn=M.v9Turn(s,undefined,false)
    assert.equal(turn.index,prior.values.indexOf(Math.max(...prior.values)))
    assert.equal(turn.plan.name,M.v9Names[turn.index])
    assert.deepEqual([turn.samples,turn.commands],[0,0])
    assert.deepEqual(turn.next(s),M.v9Commands(s,turn.index)(s))
  }
})

function guarded(source){
  const s=structuredClone(source)
  const seal=(obj,key)=>Object.defineProperty(obj,key,{get(){assert.fail('Private property '+key)}})
  seal(s,'seed')
  seal(s,'rng')
  seal(s.eco,'rng')
  for(const u of s.units.filter(u=>u.side&&!M.explored(s,u))){
    for(const k of ['hp','branch','xp','mp','type','gear','training'])seal(u,k)
  }
  return s
}

// Execute only blue's first turn on a training board. Browser commits
// replace the state object after every order and can reveal new enemies.
function play(start,next,protect=false){
  let s=structuredClone(start)
  const actions=[]
  while(!s.side&&s.phase==='playing'&&s.round===start.round){
    const snapshot=structuredClone(s)
    const a=next(protect?guarded(s):s)
    assert.deepEqual(s,snapshot)
    assert.ok(a&&actions.length<6*s.units.length+150)
    actions.push(a)
    s=snapshot
    assert.ok(M.act(s,a),JSON.stringify(a))
    assert.ok(M.valid(s))
  }
  assert.ok(actions.length>0)
  assert.equal(next(s),null)
  return actions
}

test('all V9 doctrines honor legal orders, live board replacements and turn boundaries',()=>{
  for(const i of [8000,8004,8200]){
    const {s}=lessonMap(i)
    for(const k of M.v9Names.keys()){
      const next=M.v9Commands(s,k)
      for(const other of [{side:1},{phase:'won'},{round:s.round+1}])assert.equal(next({...s,...other}),null)
      const expected=play(s,next)
      assert.deepEqual(play(s,M.v9Commands(guarded(s),k),true),expected)
    }
    for(const k of [-1,.5,M.v9Names.length])assert.throws(()=>M.v9Commands(s,k))
  }
})

function decision(s,turn=M.v9Turn(s)){
  const {index,plan,samples,commands}=turn
  assert.ok(Number.isInteger(index)&&M.v9Names[index])
  assert.equal(plan.name,M.v9Names[index])
  assert.ok(Number.isInteger(samples)&&samples>=0)
  assert.ok(Number.isInteger(commands)&&commands>=samples)
  return {index,plan,samples,commands,action:turn.next(s)}
}

test('search cannot read the live random streams or hidden enemy attributes',()=>{
  for(const i of [8000,8004,8200]){
    const {s}=lessonMap(i),copy=structuredClone(s)
    const hidden=s.units.filter(u=>u.side&&!M.explored(s,u))
    if(i===8004)assert.ok(hidden.length&&s.units.some(u=>u.side&&M.explored(s,u)))
    if(i===8200)assert.equal(hidden.length,s.units.filter(u=>u.side).length)
    const view=guarded(s)
    assert.deepEqual(M.v9State(view),M.v9State(s))
    assert.deepEqual(decision(view),decision(s))
    assert.deepEqual(play(s,M.v9Turn(view).next,true),play(s,M.v9Turn(s).next))
    assert.deepEqual(s,copy)
  }
  assert.equal(digest(),fit.modelSHA256)
})

test('cooperative V9 search cancels safely, resumes deterministically and produces a legal turn',async()=>{
  const {s}=lessonMap(8000),copy=structuredClone(s)
  const stopped=M.v9Turn(s,model,true,()=>false)
  assert.ok(stopped instanceof Promise)
  assert.equal(await stopped,null)
  let checks=0
  assert.equal(await M.v9Turn(s,model,true,()=>++checks<2),null)
  assert.ok(checks>=2)
  assert.deepEqual(s,copy)
  const live=await M.v9Turn(s,model,true,()=>true)
  assert.deepEqual(decision(s,live),decision(s))
  const fast=await M.v9Turn(s,model,false,()=>true)
  assert.deepEqual(decision(s,fast),decision(s,M.v9Turn(s,model,false)))
  play(s,M.v9Turn(s).next)
  assert.deepEqual(s,copy)
  assert.equal(digest(),fit.modelSHA256)
})

test('unsupported maps, turns and missing model leave control to the fallback',()=>{
  const {s}=lessonMap(8000)
  assert.equal(M.v9Turn(s,null),null)
  for(const extra of [{side:1},{phase:'lost'},{config:undefined},{eco:undefined},
    {config:{...s.config,size:2}},{config:{...s.config,mode:'mixed'}}]){
    const other={...s,...extra}
    assert.equal(M.v9State(other),null)
    assert.equal(M.v9Turn(other),null)
  }
})

// Replay actual training games without editing resources, units or terrain.
function exercise(index,last,check){
  const {s}=lessonMap(index)
  for(let r=1;r<=last;r++){
    assert.equal(s.round,r)
    const next=M.v9Commands(s,0)
    let steps=0
    while(s.round===r&&s.phase==='playing'){
      const a=s.side?M.ai(s):next(s)
      assert.ok(a&&++steps<=6*s.units.length+150)
      const before=s.side?null:structuredClone(s)
      const events=M.act(s,a)
      assert.ok(events,JSON.stringify(a))
      if(before)check(before,a,s,events)
    }
    assert.ok(M.valid(s))
  }
}
test('market sales finance a front-line plate, then treatment fills the added HP',()=>{
  let sales=0,craft=false,wearer,restored=false
  exercise(8000,6,(before,a,after,events)=>{
    if(before.round!==6)return
    if(a.op==='sell'){
      assert.ok(M.economy.quote(before,a))
      sales+=after.gold[0]-before.gold[0]
    }
    if(a.op==='craft'&&a.type==='drakeplate'){
      assert.ok(sales>0&&M.economy.quote(before,a))
      assert.equal(after.bag.drakeplate,(before.bag.drakeplate??0)+1)
      craft=true
    }
    const u=before.units.find(u=>u.id===a.id),v=after.units.find(u=>u.id===a.id)
    if(a.kind==='equip'&&a.item==='drakeplate'&&craft){
      assert.equal(u.hp,v.hp)
      assert.ok(M.stats(v).hp>M.stats(u).hp)
      wearer=v.id
    }
    if(a.kind==='use'&&a.item==='potion'&&a.id===wearer){
      assert.ok(events.some(e=>e.kind==='heal'&&e.amount>0))
      assert.ok(v.hp>u.hp&&v.hp<=M.stats(v).hp)
      restored=true
    }
  })
  assert.ok(restored)
})
test('a wounded archer steps out of crossfire and a healthy ally continues the attack under a town cap',()=>{
  const risks=s=>M.v9Exposure(M.v7Context(M.v4Visible(s)))
  let withdrawn,followed=false
  exercise(8200,4,(before,a,after)=>{
    if(before.round!==4)return
    assert.equal(M.townLimits(before).actions,2)
    assert.ok(M.townCounts(after).actions<=2||after.side)
    if(a.kind==='move'&&!withdrawn){
      const danger=risks(before).find(x=>x.u.id===a.id)
      if(!danger||danger.u.hp>=M.stats(danger.u).hp*.59||danger.n<2)return
      const updated=risks(after).find(x=>x.u.id===a.id)
      assert.ok((updated?.n??0)<danger.n)
      withdrawn=a.id
    }
    if(withdrawn&&a.kind==='attack'){
      const actor=before.units.find(u=>u.id===a.id)
      assert.notEqual(a.id,withdrawn)
      if(actor.hp>=M.stats(actor).hp*.7)followed=true
    }
  })
  assert.ok(withdrawn&&followed)
})

test('the full-fog four-army opening keeps support close enough to finish a stalled training map',()=>{
  const {s,meta}=lessonMap(8242)
  assert.equal(meta.fog,'all')
  assert.equal(meta.sides,4)
  assert.ok(!meta.townLimits)
  let losses=0
  while(s.phase==='playing'){
    const t=s.round,next=M.v9Turn(s).next
    let n=0
    do{
      const ids=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
      const a=s.side?M.ai(s):next(s)
      assert.ok(a&&++n<=6*s.units.length+150)
      const events=M.act(s,a)
      assert.ok(events)
      for(const e of events)if(e.kind==='death'&&ids.has(e.id))losses++
    }while(s.phase==='playing'&&s.round===t)
    assert.ok(M.valid(s))
  }
  assert.equal(s.phase,'won')
  assert.ok(s.round*5<=meta.limit*2)
  assert.ok(losses<=7)
})

test('limited flight roster uses the same opening through cooperative and synchronous planning',async()=>{
  const {s,meta}=lessonMap(8005)
  assert.equal(meta.sides,4)
  assert.equal(meta.townLimits.actions,2)
  assert.ok(M.recruitTypes(s).includes('skybow'))
  const orders=play(s,M.v9Turn(s).next)
  assert.ok(orders.some(a=>a.op==='build'))
  const active=await M.v9Turn(guarded(s),model,true,()=>true)
  assert.deepEqual(play(s,active.next,true),orders)
  assert.equal(await M.v9Turn(s,model,true,()=>false),null)
})

test('a fully tradable two-action budget leaves spend order to the reserve planner',()=>{
  const {s}=lessonMap(8027)
  assert.deepEqual(M.townLimits(s).actions,2)
  assert.deepEqual(M.townLimits(s).trade,2)
  const turn=M.v9Turn(s)
  assert.equal(turn.plan.name,'reserves')
  assert.deepEqual(play(s,turn.next),play(s,M.v8Turn(s).next))
})

test('flight resupply never consumes a second trade when only one is allowed',()=>{
  const {s:start}=lessonMap(8027)
  const s=M.createExpedition({...start.config,townLimits:{actions:2,trade:1}})
  assert.equal(M.townLimits(s).trade,1)
  const actions=play(s,M.v9Turn(s).next,true)
  assert.ok(actions.filter(a=>a.op==='sell'||a.op==='buy').length<=1)
  assert.ok(actions.some(a=>a.op==='build'))
})
