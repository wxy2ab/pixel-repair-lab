import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v136-runtime.mjs'
import {createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {read,json,schedule} from '../scripts/arena-mistvale-v136.mjs'
import {armAt,utility} from '../scripts/search-mistvale-v136.mjs'
import {compare} from '../scripts/select-mistvale-v136.mjs'

test('Replacements affect only their interval. A later edit may temporarily interrupt an older one',()=>{
  const plan=[{start:8,length:6,arm:'column'},{start:10,length:2,arm:'fund'}]
  assert.deepEqual([7,8,10,11,12,13,14].map(r=>armAt(plan,r)),['base','column','fund','fund','column','column','base'])
})

test('An unresolved lead cannot displace a win. A defeat replacing a timeout does not help selection',()=>{
  const result=(winner,hp,rounds)=>({winner,reason:winner===null?'timeout':'expedition',rounds,hp,
    outAt:hp.map(x=>x?null:1),city:hp.map(()=>({complete:true}))})
  const win=result(0,[1,0],65),lead=result(null,[800,1],65),loss=result(1,[0,100],25)
  assert.ok(utility(win,0)>utility(lead,0))
  assert.ok(utility(lead,0)>utility(loss,0))
  assert.equal(utility(result(null,[0,10,1],65),0),0)
  const single=result=>[{seat:0,config:{sides:2},result}]
  const candidate=compare(single(loss),single(lead))
  assert.ok(candidate.dt===-1&&candidate.value<0)
})

test('No mutable state, unobserved board data or seed is needed for the learned decision',t=>{
  const game=createFFA({seed:1366,sides:3,size:3,races:[0,4,2],fog:'all',townLimits:{actions:1,trade:1}})
  t.after(()=>game.dispose())
  game.s.round=26
  const view=game.view(),before=structuredClone(view)
  const x=M.v136Frame(view),v=M.v136Inputs(x)
  assert.ok(v.every(Number.isFinite))
  assert.ok(M.v136Risk(v,M.v136Weights).every(n=>n>=0&&n<=1))
  const driver=M.v136Turn(view)
  assert.equal(M.v136Pick({...x,seed:1234,seat:5}),driver.plan.name)
  assert.equal(driver.plan.name,M.v136Names[driver.index])
  assert.ok(driver.next(view))
  assert.deepEqual(view,before)
  const raw=game.s
  const p=M.mapOf(raw).economy.plots.find(q=>q.home===1&&!M.explored(raw,q))
  const f=M.v136Frame(raw)
  raw.eco.forts[M.villageKey(p)]={level:3,side:1}
  raw.gold[1]+=600
  for(const u of raw.units)if(u.side&&!M.explored(raw,u))u.hp+=123
  assert.deepEqual(M.v136Frame(raw),f)
})

test('Cancellation and stale hot-seat drivers do not issue orders',async t=>{
  const game=createFFA(schedule('camp')[0].config)
  t.after(()=>game.dispose())
  game.s.round=25
  const v=game.view()
  assert.equal(M.v136Turn(v,null),null)
  let active=true
  const run=()=>active
  const turn=await M.v136Turn(v,M.v136Model,true,run)
  for(const stale of [{seat:7},{round:26},{side:1},{phase:'won'}])assert.equal(turn.next({...v,...stale}),null)
  active=false
  assert.equal(turn.next(),null)
  assert.equal(await M.v136Turn(v,M.v136Model,true,run),null)
})

test('Training, selection and new evaluation maps have disjoint seeds and terrain',()=>{
  const prior=new Set(),seeds=new Set()
  for(const group of ['camp','league','advanced','fresh','transfer']){
    for(const t of read(group+'/base').filter(t=>!t.seat)){
      assert.ok(!seeds.has(t.config.seed)&&!prior.has(t.terrainHash))
      seeds.add(t.config.seed)
      prior.add(t.terrainHash)
    }
  }
})

test('A changed development game per format exactly reproduces the exported orders on the regular engine',()=>{
  const {selected}=json('fit/selection-2')
  const targets=read('advanced/pass2-'+selected),base=read('advanced/base')
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v131Turn(s),v13Turn:s=>M.v136Turn(s)})
  for(const sides of [2,3,4]){
    const job=targets.find((t,i)=>t.config.sides===sides&&t.actionsSHA256!==base[i].actionsSHA256)
    assert.ok(job)
    const actual=match(job,{M:api,playFFA})
    assert.equal(actual.actionsSHA256,job.actionsSHA256)
    assert.deepEqual(actual.result,job.result)
  }
})
