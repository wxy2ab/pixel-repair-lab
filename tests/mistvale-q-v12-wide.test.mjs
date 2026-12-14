import {M} from '../scripts/mistvale-v12-runtime.mjs'
import {src,rows,sha} from '../scripts/mistvale-parallel.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
await import('../games/mistvale/v12-wide.js')
await import('../games/mistvale/v12-wide-weights.js')

const dir=new URL('../training/mistvale/q-v12x/wide/',import.meta.url)
const datafile=new URL('games.jsonl',dir)
const all=rows(datafile)
const json=name=>JSON.parse(src(new URL(name,dir)))
const opening=(sides,changes={})=>M.createExpedition({...all.find(g=>g.config.sides===sides&&g.config.fog==='all'&&g.config.townLimits).config,...changes})

test('V12 wide learns on paired, distinct training maps with deliberate full-fog coverage',()=>{
  const meta=json('games.json'),fit=json('fit.json')
  assert.equal(sha(src(datafile)),meta.sha256)
  assert.equal(fit.training,meta.sha256)
  const source=path=>src(new URL(path,import.meta.url))
  assert.equal(fit.trainer,sha(source('../scripts/train-mistvale-v12-wide.mjs')))
  assert.equal(meta.digest,sha([source('../scripts/sample-mistvale-v12-wide.mjs'),
    source('../games/mistvale/v12-wide.js'),JSON.stringify([M.v11Model,M.v10Model,M.v12Model])].join('\n')))
  assert.equal(sha(JSON.stringify(M.v12WideModel)),fit.model)
  const groups=Object.values(Object.groupBy(all,g=>g.opening))
  assert.equal(groups.length,meta.maps)
  assert.equal(meta.maps,168)
  const shifting=groups.map(g=>g[0].config).filter(c=>c.frontier==='all')
  assert.equal(shifting.length,24)
  assert.ok(shifting.every(c=>c.townLimits.actions===1&&c.townLimits.trade===1&&c.neutral==='random'))
  assert.equal(new Set(all.map(g=>g.config.seed)).size,meta.maps)
  const selections=[]
  for(const group of groups){
    const first=group[0]
    assert.equal(group.length,M.v12WideNames.length)
    assert.ok(first.config.seed>=87100000&&first.config.seed<88000000)
    for(const [k,g] of group.entries()){
      assert.equal(k,g.k)
      assert.deepEqual(g.x,first.x)
      assert.deepEqual(g.config,first.config)
      assert.equal(g.ordersSHA256.length,64)
      assert.ok(g.rounds>=1&&g.rounds<=g.limit)
      assert.equal(g.decisive,g.won&&g.rounds*5<=g.limit*2&&g.lost<=1&&g.hp*4>=g.maxHP*3)
    }
    selections.push(group[M.v12WideChoice(first.x,M.v12WideModel)])
  }
  assert.equal(selections.filter(g=>g.won).length,fit.fitted.wins)
  assert.equal(selections.filter(g=>g.decisive).length,fit.fitted.decisive)
  for(const sides of [2,3,4]){
    const set=selections.filter(g=>g.config.sides===sides)
    assert.equal(set.length,meta.maps/3)
    assert.equal(set.filter(g=>g.config.fog==='all').length,set.length/2)
    for(const mode of ['war','city'])for(const size of [3,4]){
      const part=set.filter(g=>g.config.mode===mode&&g.config.size===size)
      assert.ok(part.some(g=>g.config.victory==='eliminate'))
      if(sides>2||mode==='city')assert.ok(part.some(g=>g.config.victory==='leaders'))
    }
  }
})

function masked(s){
  const copy=structuredClone(s)
  function hide(obj,key){
    Object.defineProperty(obj,key,{get(){assert.fail('Unexpected private input: '+key)}})
  }
  hide(copy,'seed')
  hide(copy,'rng')
  hide(copy.eco,'rng')
  for(const u of copy.units)if(u.side&&!M.explored(copy,u)){
    for(const key of ['type','hp','branch','training','gear','mp','xp'])hide(u,key)
  }
  return copy
}

test('V12 wide honors town quotas and never inspects hidden armies to choose a plan',async()=>{
  for(const sides of [2,3,4]){
    let s=opening(sides)
    const original=JSON.stringify(s),x=M.v12WideInputs(masked(s)),limits=M.townLimits(s)
    assert.ok(s.units.some(u=>u.side&&!M.explored(s,u)))
    assert.equal(M.v12WideSupported(s),true)
    assert.equal(await M.v12WideTurn(s,M.v12WideModel,true,()=>false),null)
    const a=M.v12WideTurn(masked(s)),b=await M.v12WideTurn(masked(s),M.v12WideModel,true,()=>true)
    assert.equal(a.index,M.v12WideChoice(x,M.v12WideModel))
    assert.equal(b.index,a.index)
    assert.equal(a.plan.name,M.v12WideNames[a.index])
    assert.equal(JSON.stringify(s),original)
    let n=0
    while(!s.side&&s.phase==='playing'){
      const action=a.next(masked(s))
      assert.deepEqual(action,b.next(masked(s)))
      if(action.kind==='economy')assert.ok(M.economy.quote(s,action))
      assert.ok(++n<200)
      s=structuredClone(s)
      assert.ok(M.act(s,action)&&M.valid(s))
      const used=M.townCounts(s)
      assert.ok(used.actions<=limits.actions&&used.trade<=limits.trade)
    }
    assert.equal(a.next(s),null)
    assert.equal(b.next(s),null)
  }
})

test('V12 wide rejects unsupported contracts, keeps direct two-army wars separate and distinguishes fog modes',()=>{
  const s=opening(4)
  const duel=opening(2,{mode:'war',victory:'leaders'})
  assert.ok(M.v12Eligible(duel))
  for(const state of [duel,{...s,side:1},{...s,phase:'won'},opening(4,{size:2})]){
    assert.equal(M.v12WideSupported(state),false)
    assert.equal(M.v12WideTurn(state),null)
  }
  assert.equal(M.v12WideTurn(s,null),null)
  for(const [n,fog] of ['off','partial','all'].entries()){
    const start=opening(3,{fog})
    assert.equal(M.v12WideInputs(start)[5],n)
    assert.equal(M.v12WideTurn(start,M.v12WideModel,false).samples,0)
  }
})
test('V12 wide can finish a patrol after the keep falls on elimination maps',()=>{
  const s=opening(3,{mode:'war',victory:'eliminate',fog:'off'})
  // Place a single soldier next to our archer. A last-turn attack on
  // a non-lord needs to be possible without recruiting another wave.
  const archer=s.units.find(u=>!u.side&&u.type!=='leader'&&M.stats(u).reach>=2)
  const enemy=s.units.find(u=>u.side&&u.type!=='leader')
  const point=M.neighbors(archer.x,archer.y,0).find(p=>!s.units.some(u=>!M.distance(u,p))&&
    Number.isFinite(M.terrainInfo(s,p.x,p.y,enemy,0).cost))
  assert.ok(point)
  Object.assign(enemy,point,{hp:1})
  s.units=s.units.filter(u=>!u.side||u===enemy)
  s.round=M.mapOf(s).limit-1
  const turn=M.v12WideTurn(s,M.v12WideModel,false)
  let shot
  for(let i=0;i<8;i++){
    const a=turn.next(s)
    assert.ok(a&&M.act(s,a))
    if(a.kind==='attack'){shot=a;break}
  }
  assert.equal(shot?.target,enemy.id)
})

test('relief buys the matching project prerequisite and respects an exhausted town',()=>{
  for(const [project,first] of [['trade','mill'],['beacon','quarry'],['either','mill']]){
    const s=opening(3,{mode:'city',project,townLimits:{actions:1,trade:1},richness:3})
    s.round=3
    const turn=M.v12WideOption(s,1,undefined,false)
    const a=turn.next(s)
    assert.equal(a.op,'build')
    assert.equal(a.type,first)
    assert.ok(M.act(s,a))
    assert.ok(M.townBlocked(s,'build')&&M.townBlocked(s,'trade'))
    assert.notEqual(turn.next(s).kind,'economy')
    assert.equal(M.townCounts(s).actions,1)
  }
})
