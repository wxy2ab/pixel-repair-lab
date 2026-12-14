import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M,dir} from '../scripts/mistvale-v8-runtime.mjs'
import {wide} from '../scripts/mistvale-v7-drills.mjs'

const model=M.v8Model
const digest=()=>createHash('sha256').update(JSON.stringify(model)).digest('hex')
const fit=JSON.parse(readFileSync(new URL('fit.json',dir)))
const range=(start,n)=>Array.from({length:n},(_,i)=>start+i)

test('V8 training and validation inputs are isolated from selection and final evaluation',()=>{
  const train=range(4000,120),dev=range(5000,24)
  const heldOut=[...range(3000,48),...range(6000,16),...range(7000,48)]
  const ids=[...train,...dev]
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
    if([4000,4001,4003,4004,4009,4061,4119,5000,5023].includes(index)){
      const {s,meta}=wide(index)
      assert.deepEqual(row.meta,meta)
      assert.ok(M.valid(s)&&M.v7Supported(s))
      const x=M.v8State(s)
      assert.ok(x.every(Number.isFinite))
      assert.ok(model.nets.every(net=>net.dims[0]===x.length))
      for(const trial of row.trials)assert.deepEqual(trial.path[0].x,x)
    }
  }
  // Compare only index ranges. Never construct a held-out map here.
  for(const index of heldOut)assert.ok(!seeds.has(581000000+index))
  assert.equal(hash.digest('hex'),fit.dataSHA256)
})

test('published V8 scores select the model-only doctrine without spending search commands',()=>{
  assert.equal(digest(),fit.modelSHA256)
  assert.deepEqual(M.v8Names,['volley','outriders','muster','storm','wind','pincer'])
  assert.deepEqual(model.names,M.v8Names)
  assert.equal(model.nets.length,fit.report.members.length)
  assert.ok(model.nets.length)
  for(const {dims,w} of model.nets){
    assert.equal(dims.at(-1),M.v8Names.length)
    assert.equal(w.length,dims.slice(1).reduce((sum,n,i)=>sum+n*(dims[i]+1),0))
    assert.ok(w.every(Number.isFinite))
  }
  for(const i of [4000,4001,4002,4004,4009,4011]){
    const {s}=wide(i),prior=M.companyChoice(M.v8State(s),model)
    assert.equal(prior.values.length,M.v8Names.length)
    assert.ok(prior.values.every(q=>Number.isFinite(q)&&Math.abs(q)<=1))
    const turn=M.v8Turn(s,undefined,false)
    assert.equal(turn.index,prior.values.indexOf(Math.max(...prior.values)))
    assert.equal(turn.plan.name,M.v8Names[turn.index])
    assert.deepEqual([turn.samples,turn.commands],[0,0])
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

test('all V8 doctrines honor legal orders, live board replacements and turn boundaries',()=>{
  for(const i of [4000,4004,4009]){
    const {s}=wide(i)
    for(const k of M.v8Names.keys()){
      const next=M.v8Commands(s,k)
      for(const other of [{side:1},{phase:'won'},{round:s.round+1}])assert.equal(next({...s,...other}),null)
      const expected=play(s,next)
      assert.deepEqual(play(s,M.v8Commands(guarded(s),k),true),expected)
    }
    for(const k of [-1,.5,M.v8Names.length])assert.throws(()=>M.v8Commands(s,k))
  }
})

function decision(s,turn=M.v8Turn(s)){
  const {index,plan,samples,commands}=turn
  assert.ok(Number.isInteger(index)&&M.v8Names[index])
  assert.equal(plan.name,M.v8Names[index])
  assert.ok(Number.isInteger(samples)&&samples>=0)
  assert.ok(Number.isInteger(commands)&&commands>=samples)
  return {index,plan,samples,commands,action:turn.next(s)}
}

test('search cannot read the live random streams or hidden enemy attributes',()=>{
  for(const i of [4000,4004,4009]){
    const {s}=wide(i),copy=structuredClone(s)
    const hidden=s.units.filter(u=>u.side&&!M.explored(s,u))
    if(i===4004)assert.ok(hidden.length&&s.units.some(u=>u.side&&M.explored(s,u)))
    if(i===4009)assert.equal(hidden.length,s.units.filter(u=>u.side).length)
    const view=guarded(s)
    assert.deepEqual(M.v8State(view),M.v8State(s))
    assert.deepEqual(decision(view),decision(s))
    assert.deepEqual(play(s,M.v8Turn(view).next,true),play(s,M.v8Turn(s).next))
    assert.deepEqual(s,copy)
  }
  assert.equal(digest(),fit.modelSHA256)
})

test('cooperative V8 search cancels safely, resumes deterministically and produces a legal turn',async()=>{
  const {s}=wide(4000),copy=structuredClone(s)
  const stopped=M.v8Turn(s,model,true,()=>false)
  assert.ok(stopped instanceof Promise)
  assert.equal(await stopped,null)
  let checks=0
  assert.equal(await M.v8Turn(s,model,true,()=>++checks<2),null)
  assert.ok(checks>=2)
  assert.deepEqual(s,copy)
  const live=await M.v8Turn(s,model,true,()=>true)
  assert.deepEqual(decision(s,live),decision(s))
  const fast=await M.v8Turn(s,model,false,()=>true)
  assert.deepEqual(decision(s,fast),decision(s,M.v8Turn(s,model,false)))
  play(s,M.v8Turn(s).next)
  assert.deepEqual(s,copy)
  assert.equal(digest(),fit.modelSHA256)
})

test('unsupported maps, turns and missing model leave control to the fallback',()=>{
  const {s}=wide(4000)
  assert.equal(M.v8Turn(s,null),null)
  for(const extra of [{side:1},{phase:'lost'},{config:undefined},{eco:undefined},
    {config:{...s.config,size:2}},{config:{...s.config,mode:'mixed'}}]){
    const other={...s,...extra}
    assert.equal(M.v8State(other),null)
    assert.equal(M.v8Turn(other),null)
  }
})

// Use the same expedition and enemy turns as training. Do not grant any
// extra gold, buildings, commands, inventory or movement to either side.
function windCampaign(index,until,inspect){
  let {s}=wide(index)
  const mode=M.v8Names.indexOf('wind')
  for(let round=1;round<=until;round++){
    assert.ok(s.phase==='playing'&&s.round===round&&!s.side)
    const next=M.v8Commands(s,mode)
    let steps=0
    while(s.phase==='playing'&&s.round===round){
      const before=s
      const action=before.side?M.ai(before):next(before)
      assert.ok(action&&++steps<450)
      s=structuredClone(before)
      assert.ok(M.act(s,action),JSON.stringify(action))
      if(!before.side&&action.kind!=='end')inspect(before,action,s)
      if(!before.side||action.kind==='end')assert.ok(M.valid(s))
    }
  }
}

test('limited trades buy the missing material and finance a recruit within both town caps',()=>{
  let bought=false,upgraded=false,sold=false,funded=false
  windCampaign(4001,3,(before,a,after)=>{
    const caps=M.townLimits(before),counts=M.townCounts(after)
    assert.equal(caps.actions,3)
    assert.equal(caps.trade,2)
    assert.ok(counts.actions<=caps.actions&&counts.trade<=caps.trade)
    if(before.round!==3)return
    if(a.kind==='economy'){
      assert.ok(M.economy.quote(before,a))
      if(a.op==='buy'||a.op==='sell'){
        const k=a.type,sign=a.op==='buy'?1:-1
        const delta=sign*a.amount
        assert.equal(M.ecoStock(after,0)[k]-M.ecoStock(before,0)[k],delta)
        assert.equal(before.gold[0]-after.gold[0],delta*M.economy.prices(before,k)[a.op])
        assert.equal(counts.trade,M.townCounts(before).trade+1)
        if(a.op==='buy')bought=k==='stone'
        else sold=before.gold[0]
      }
      if(a.op==='upgrade'&&bought)upgraded=true
    }
    if(a.kind==='recruit'&&sold!==false){
      const cost=before.gold[0]-after.gold[0]
      assert.ok(cost>sold&&before.gold[0]>=cost)
      assert.equal(counts.actions,caps.actions)
      assert.equal(counts.trade,caps.trade)
      funded=true
    }
  })
  assert.ok(bought&&upgraded&&funded)
})

test('March, crafted wind incense and wind dew restore movement that the driver uses again',()=>{
  let crafted=false
  const restored=new Map(),advanced=new Set()
  windCampaign(4003,7,(before,a,after)=>{
    if(before.round!==7)return
    if(a.kind==='economy'&&a.op==='craft'&&a.type==='tailwind'){
      assert.equal(after.bag.tailwind,(before.bag.tailwind??0)+1)
      crafted=true
    }
    if(a.kind==='move'){
      for(const [kind,ids] of restored)if(ids.has(a.id))advanced.add(kind)
      return
    }
    const kind=a.kind==='order'?a.order:a.kind==='use'?a.item:null
    if(!['march','tailwind','elixir'].includes(kind))return
    const ids=new Set()
    const recipients=kind==='march'?M.recipients(before,a.id,kind):before.units.filter(u=>
      !u.side&&!u.acted&&(kind==='tailwind'||u.id===a.id)&&u.mp<M.stats(u).mp)
    if(kind==='march'){
      assert.equal(after.commands[0].points,before.commands[0].points-2)
      assert.ok(after.commands[0].used)
    }else{
      assert.equal(after.bag[kind]??0,before.bag[kind]-1)
      if(kind==='tailwind')assert.ok(crafted&&recipients.length>=2)
    }
    for(const u of recipients){
      const limit=M.stats(u).mp,mp=after.units.find(v=>v.id===u.id).mp
      assert.equal(mp,kind==='march'?Math.min(limit,u.mp+3):limit)
      assert.ok(mp>u.mp)
      ids.add(u.id)
    }
    assert.ok(ids.size)
    restored.set(kind,ids)
  })
  assert.deepEqual(advanced,new Set(['march','tailwind','elixir']))
})

// Reproduce the old fog timeout that also exposed a one-turn lord loss.
// No commands or target IDs are read from the archived game.
test('a visible veteran threatening the keep is screened before it can kill the lord',()=>{
  const {s}=wide(3020)
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  let ward=false,intercept=false
  for(let turn=1;turn<=12;turn++){
    assert.ok(s.phase==='playing'&&!s.side&&s.round===turn)
    const driver=M.v8Turn(s)
    let actions=0
    while(s.phase==='playing'&&s.round===turn){
      const a=s.side?M.ai(s):driver.next(s)
      assert.ok(a&&++actions<600)
      if(!s.side){
        if(a.kind==='order'&&a.order==='ward'&&a.id===lord.id)ward=true
        if(a.kind==='attack'){
          const target=s.units.find(u=>u.id===a.target)
          if(target.type==='runist'&&target.branch){
            const r=M.stats(target)
            assert.ok(M.explored(s,target))
            if(M.distance(target,lord)<=r.mp+r.reach)intercept=true
          }
        }
      }
      assert.ok(M.act(s,a))
    }
    assert.ok(M.valid(s))
  }
  assert.ok(ward&&intercept)
  assert.ok(s.phase==='playing'&&s.units.find(u=>u.id===lord.id)?.hp>0)
})
