import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {M,dir} from '../scripts/mistvale-v7-runtime.mjs'
import {wide} from '../scripts/mistvale-v7-drills.mjs'

const model=M.v7Model
const digest=()=>createHash('sha256').update(JSON.stringify(model)).digest('hex')
const fit=JSON.parse(readFileSync(new URL('fit.json',dir)))
const range=(start,n)=>Array.from({length:n},(_,i)=>start+i)

test('V7 training and validation inputs are isolated from selection and final evaluation',()=>{
  const train=range(0,96),dev=range(1000,16),selection=range(2000,16),evaluation=range(3000,48)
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
    if([0,4,9,25,61,95].includes(index)){
      const {s,meta}=wide(index)
      assert.deepEqual(row.meta,meta)
      assert.ok(M.valid(s)&&M.v7Supported(s))
      const x=M.v7State(s)
      assert.ok(x.every(Number.isFinite))
      assert.ok(model.nets.every(net=>net.dims[0]===x.length))
      for(const trial of row.trials)assert.deepEqual(trial.path[0].x,x)
    }
  }
  // Compare only index ranges. Never construct a held-out map here.
  for(const index of [...selection,...evaluation])assert.ok(!seeds.has(581000000+index))
  assert.equal(hash.digest('hex'),fit.dataSHA256)
})

test('published V7 scores select the model-only doctrine without spending search commands',()=>{
  assert.equal(digest(),fit.modelSHA256)
  assert.deepEqual(M.v7Names,['artillery','mobile','industry','breakthrough','reserve','columns'])
  assert.deepEqual(model.names,M.v7Names)
  assert.equal(model.nets.length,fit.report.members.length)
  assert.ok(model.nets.length)
  for(const {dims,w} of model.nets){
    assert.equal(dims.at(-1),M.v7Names.length)
    assert.equal(w.length,dims.slice(1).reduce((sum,n,i)=>sum+n*(dims[i]+1),0))
    assert.ok(w.every(Number.isFinite))
  }
  for(const i of [0,1,2,4,9,11]){
    const {s}=wide(i),prior=M.companyChoice(M.v7State(s),model)
    assert.equal(prior.values.length,M.v7Names.length)
    assert.ok(prior.values.every(q=>Number.isFinite(q)&&Math.abs(q)<=1))
    const turn=M.v7Turn(s,undefined,false)
    assert.equal(turn.index,prior.values.indexOf(Math.max(...prior.values)))
    assert.equal(turn.plan.name,M.v7Names[turn.index])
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

test('all V7 doctrines honor legal orders, live board replacements and turn boundaries',()=>{
  for(const i of [0,4,9]){
    const {s}=wide(i)
    for(const k of M.v7Names.keys()){
      const next=M.v7Commands(s,k)
      for(const other of [{side:1},{phase:'won'},{round:s.round+1}])assert.equal(next({...s,...other}),null)
      const expected=play(s,next)
      assert.deepEqual(play(s,M.v7Commands(guarded(s),k),true),expected)
    }
    for(const k of [-1,.5,M.v7Names.length])assert.throws(()=>M.v7Commands(s,k))
  }
})

function decision(s,turn=M.v7Turn(s)){
  const {index,plan,samples,commands}=turn
  assert.ok(Number.isInteger(index)&&M.v7Names[index])
  assert.equal(plan.name,M.v7Names[index])
  assert.ok(Number.isInteger(samples)&&samples>=0)
  assert.ok(Number.isInteger(commands)&&commands>=samples)
  return {index,plan,samples,commands,action:turn.next(s)}
}

test('search cannot read the live random streams or hidden enemy attributes',()=>{
  for(const i of [0,4,9]){
    const {s}=wide(i),copy=structuredClone(s)
    const hidden=s.units.filter(u=>u.side&&!M.explored(s,u))
    if(i===4)assert.ok(hidden.length&&s.units.some(u=>u.side&&M.explored(s,u)))
    if(i===9)assert.equal(hidden.length,s.units.filter(u=>u.side).length)
    const view=guarded(s)
    assert.deepEqual(M.v7State(view),M.v7State(s))
    assert.deepEqual(decision(view),decision(s))
    assert.deepEqual(play(s,M.v7Turn(view).next,true),play(s,M.v7Turn(s).next))
    assert.deepEqual(s,copy)
  }
  assert.equal(digest(),fit.modelSHA256)
})

test('cooperative V7 search cancels safely, resumes deterministically and produces a legal turn',async()=>{
  const {s}=wide(0),copy=structuredClone(s)
  const stopped=M.v7Turn(s,model,true,()=>false)
  assert.ok(stopped instanceof Promise)
  assert.equal(await stopped,null)
  let checks=0
  assert.equal(await M.v7Turn(s,model,true,()=>++checks<3),null)
  assert.ok(checks>=3)
  assert.deepEqual(s,copy)
  const live=await M.v7Turn(s,model,true,()=>true)
  assert.ok(live.samples>0&&live.commands>=live.samples)
  assert.deepEqual(decision(s,live),decision(s))
  play(s,M.v7Turn(s).next)
  assert.deepEqual(s,copy)
  assert.equal(digest(),fit.modelSHA256)
})

test('unsupported maps, turns and missing model leave control to the fallback',()=>{
  const {s}=wide(0)
  assert.equal(M.v7Turn(s,null),null)
  for(const extra of [{side:1},{phase:'lost'},{config:undefined},{eco:undefined},
    {config:{...s.config,size:2}},{config:{...s.config,mode:'mixed'}}]){
    const other={...s,...extra}
    assert.equal(M.v7Supported(other),false)
    assert.equal(M.v7State(other),null)
    assert.equal(M.v7Turn(other),null)
  }
})

test('the commander keeps its recruitment tile while hostile workshops are the only visible targets',()=>{
  const {s}=wide(36)
  const home=M.mapOf(s).spawns.find(u=>u.side===0&&u.type==='leader')
  for(let r=1;r<=3;r++){
    assert.equal(s.round,r)
    const turn=M.v7Turn(s)
    let steps=0
    while(s.round===r&&s.phase==='playing'){
      const action=s.side?M.ai(s):turn.next(s)
      assert.ok(++steps<350&&action&&M.act(s,action))
    }
    const chief=s.units.find(u=>u.side===0&&u.type==='leader')
    assert.ok(chief)
    assert.equal(M.distance(home,chief),0)
    assert.ok(M.valid(s))
  }
})

test('large-command example works on single and multiple fronts, with events and neutral sites',()=>{
  const file=new URL('../games/mistvale/examples/large-command.json',import.meta.url)
  const config=M.scenario(JSON.parse(readFileSync(file,'utf8')))
  for(let i=0;i<3;i++){
    const s=M.createExpedition(config,i)
    assert.deepEqual([M.mapOf(s).w,s.gold.length,M.mapOf(s).rules.difficulty],[i?41:33,i+2,2])
    if(i)assert.ok(s.fog&&s.shifts&&s.wards?.length)
    if(i===2)assert.ok(s.domains?.length)
    const turn=M.v7Turn(s)
    assert.ok(turn)
    play(s,turn.next)
  }
})
