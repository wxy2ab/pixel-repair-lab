import assert from 'node:assert/strict'
import test from 'node:test'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {M} from '../scripts/mistvale-v1311-runtime.mjs'
import {choice,label} from '../scripts/fit-mistvale-v1311.mjs'
import {panel,json} from '../scripts/mistvale-v1311-data.mjs'
import {resolve,sampleTurns} from '../scripts/learn-mistvale-v1311.mjs'

test('Zero-opportunity games remain in the archive without entering a shuffle',()=>{
  const random={shuffle:xs=>{assert.ok(xs.length);return xs.slice().reverse()}}
  assert.deepEqual(sampleTurns([],random,'train'),[])
  assert.deepEqual(sampleTurns([],random,'holdout'),[])
  assert.deepEqual(sampleTurns([1],random,'train'),[1])
  assert.equal(sampleTurns(Array(20).fill(1),random,'holdout').length,12)
})

function fight(t){
  const game=open({seed:135,size:3,races:[0,4]}),s=game.s
  t.after(()=>game.dispose())
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const place=(type,y,side=0,branch=0)=>{
    const u=Object.assign(M.spawn(s,{type,x:14,y,z:0,side}),{mp:0,ffa:true,branch})
    u.hp=M.stats(u).hp
    return u
  }
  const a=place('skybow',7),c=place('rider',8,0,1),v=place('archer',10,1)
  const attack={kind:'attack',id:a.id,target:v.id,attack:M.stats(a).attacks.findIndex(w=>w.reach>=3)}
  const plans=()=>M.v1311Options(game.view(),attack)
  return {game,s,a,c,v,attack,plans,place}
}
test('Skill value is the difference between the very same attack before and after a legal cast',t=>{
  const {game,c,v,attack}=fight(t)
  const view=game.view(),copy=structuredClone(view)
  const plan=M.v1311Options(view,attack).find(r=>r.cast.id===c.id)
  assert.deepEqual(view,copy)
  assert.equal(plan.cast.skill,'mark')
  assert.equal(plan.cast.target,v.id)
  const first=M.v1311Exchange(view,attack)
  const sp=M.skillPoints(c)
  game.act(plan.cast)
  const last=M.v1311Exchange(game.view(),attack)
  assert.ok(Math.abs(last.score-first.score-plan.x.gain)<.001)
  assert.equal(sp-M.skillPoints(c),plan.x.cost)
  assert.ok(c.acted)
  game.act(attack)
})
test('No caster can spend an unavailable action or stack an existing status',t=>{
  const {c,v,plans,attack,s,game}=fight(t)
  assert.ok(plans().length)
  c.acted=true
  assert.equal(plans().length,0)
  c.acted=false;c.sp=0
  assert.equal(plans().length,0)
  delete c.sp
  v.effects=[{skill:'mark',source:c.id,until:s.round+2}]
  assert.equal(plans().length,0)
  delete v.effects
  assert.deepEqual(M.v1311Options(game.view(),{kind:'end'}),[])
  assert.deepEqual(M.v1311Options(game.view(),{...attack,id:c.id}),[])
})
test('Shared debuff estimates only count allies who can still shoot',t=>{
  const {place,plans}=fight(t)
  const helper=place('archer',13)
  assert.equal(plans()[0].x.ready,1)
  assert.ok(plans()[0].x.extra>0)
  helper.acted=true
  assert.equal(plans()[0].x.ready,0)
  assert.equal(plans()[0].x.extra,0)
})
test('Combat random state does not select a support plan or affect its features',t=>{
  const {s,plans}=fight(t)
  const before=plans()
  s.rng=123;s.seed=456
  assert.deepEqual(plans(),before)
})
test('An auxiliary cast preserves the requested strike, stays in this turn and cancels a stale target',async t=>{
  const {game,attack,v}=fight(t)
  // Force only the declaration. Use the real proposal, cast and follow-up.
  t.mock.method(M,'v1310Turn',()=>{let used=false;return {next(){
    if(used)return {kind:'end'}
    used=true
    return attack
  }}})
  let active=true
  const origin=game.view(),events=[]
  const create=()=>M.v1311Turn(origin,{assist:()=>0,track:k=>events.push(k)},true,()=>active)
  const normal=await create(),stale=await create(),cancel=await create()
  const cast=normal.next(origin)
  assert.deepEqual(stale.next(origin),cast)
  assert.deepEqual(cancel.next(origin),cast)
  game.act(cast)
  const live=game.view()
  assert.equal(cancel.next({...live,round:live.round+1}),null)
  assert.equal(cancel.next({...live,seat:1}),null)
  assert.deepEqual(normal.next(live),attack)
  assert.ok(events.includes('debuff/complete'))
  assert.deepEqual(stale.next({...live,units:live.units.filter(u=>u.id!==v.id)}),{kind:'end'})
  assert.ok(events.includes('debuff/stop'))
  active=false
  assert.equal(cancel.next(live),null)
  assert.equal(await create(),null)
})
test('A spell seed is scoped to the single attack and restored even if the simulator fails',()=>{
  const game={s:{seed:91,units:[]},act(){assert.equal(this.s.seed,91^345);throw Error('stop')}}
  const skill=Object.keys(M.skills).find(k=>M.skills[k].kind==='attack')
  assert.throws(()=>resolve(game,{units:[]},{kind:'skill',skill,id:4,target:8},345),/stop/)
  assert.equal(game.s.seed,91)
})
test('Calibrated residual can overturn immediate gain, while the parent strike stays available',()=>{
  const rows=[{x:{net:8,direct:20}},{x:{net:3,direct:0}}]
  const w={trees:[['direct',1,-1,-10]],margin:.5}
  assert.equal(M.v1311Pick(rows,w),1)
  assert.equal(M.v1311Pick(rows.slice(0,1),w),-1)
  assert.equal(choice({slots:[rows.slice(0,1),rows]},r=>M.v1311Q(r.x,w)),rows[1])
  const arm=(score,noise)=>({x:{net:3},results:[{score,noise}]})
  assert.equal(label(arm(20,15),arm(3,1)).residual,0)
})
test('Published model, training maps and evaluation draws can be audited independently',()=>{
  const seeds=new Set(),terrain=new Set()
  for(const file of ['school','train','exam','holdout']){
    const data=panel(file)
    assert.equal(data.length,json(file).maps)
    for(const t of data){
      assert.ok(!seeds.has(t.config.seed)&&!terrain.has(t.terrainHash))
      seeds.add(t.config.seed);terrain.add(t.terrainHash)
      for(const turn of t.turns)for(const slot of turn.slots){
        assert.ok(slot.rows.length>=2)
        assert.equal(slot.draws.length,['train','school'].includes(file)?4:10)
        assert.equal(slot.draws[0].rng,null)
        assert.equal(slot.draws[0].salt,0)
        for(const r of slot.rows.slice(1)){
          assert.equal(r.results.length,slot.draws.length)
          assert.ok(Object.values(r.x).every(Number.isFinite))
          assert.ok(!['rng','seed','seat','id','round','winner'].some(k=>Object.hasOwn(r.x,k)))
        }
      }
    }
  }
  assert.deepEqual(json('fit').inputs,['school','train'].map(k=>json(k).sha))
  assert.deepEqual(json('fit').weights,M.v1311Weights)
  assert.equal(M.v1311Weights.trees.length,64)
  assert.deepEqual(Object.keys(json('school').bySkill).sort(),
    ['aim','fracture','haze','mark','rally','veil','ward','weaken'])
})
