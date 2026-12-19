import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,realpathSync,rmSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import test from 'node:test'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest,read,save} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed,compress} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {battle,schedule} from '../scripts/mistvale-evolution-arena.mjs'
import {slices} from '../scripts/mistvale-evolution-slices.mjs'
import {runSortieArena,sortieBattle,sortieSource} from '../scripts/mistvale-evolution-sortie-arena.mjs'

const name='test-sortie',candidate={...empty(),sortie:{split:'all',yes:'squad',no:null}}
const settings={maps:1,streams:2,split:'dev',seed:0}
function temporary(t){
  const parent=realpathSync(tmpdir())
  const root=mkdtempSync(join(parent,'mistvale-sortie-dev-'))
  t.after(()=>{
    assert.equal(dirname(realpathSync(root)),parent)
    rmSync(root,{recursive:true})
  })
  return {root,dir:join(root,'evolution-arena')}
}

test('the candidate alone receives the three-turn controller, then both hooks are restored',()=>{
  const [ref,job]=schedule({...settings,streams:1})
  ref.config.limit=9
  runtime()
  const turn=M.v1313Turn,carry=M.v1313Carry
  const actual=sortieBattle(job,candidate)
  assert.equal(M.v1313Turn,turn)
  assert.equal(M.v1313Carry,carry)
  const base=sortieBattle(ref,candidate)
  assert.equal(base.trigger,null)
  assert.equal(actual.trigger.mode,'rally')
  assert.equal(actual.trigger.round,2)
  const original=battle(ref,{candidate:empty(),baseline:'v1312'})
  assert.deepEqual(base.orders,original.orders)
  assert.deepEqual(base.result,original.result)
  assert.equal(base.terrain,actual.terrain)
  assert.equal(base.combat,actual.combat)
  const first=actual.orders.findIndex((o,i)=>digest(o)!==digest(base.orders[i]??null))
  assert.ok(first>=0)
  assert.equal(actual.orders[first][0],job.seat)
  assert.equal(actual.orders[first][1],2)
})

test('both seats and the all-baseline control use the same fog mask, including cleanup on failure',()=>{
  runtime()
  const [ref,job]=schedule({...settings,streams:1})
  Object.assign(ref.config,{fog:'all',limit:2})
  const saved={v1312Turn:M.v1312Turn,v1313Turn:M.v1313Turn,v1313Carry:M.v1313Carry,
    moves:M.moves,v4Visible:M.v4Visible,strategyView:M.strategyView,strategyFork:M.strategyFork}
  const seen=new Set()
  function restored(){
    for(const key of ['moves','strategyView','strategyFork','v4Visible','v1313Carry'])
      assert.equal(M[key],saved[key],key+' was not restored')
  }
  function observe(role,turn){
    return (live,model,...args)=>{
      // Inject into a separate view only, never into the live match.
      const p=M.mapOf(live).economy.villages.find(t=>!t.z&&!M.explored(live,t))
      assert.ok(p)
      const key='0:'+p.x+','+p.y
      const probe={...live,eco:{...live.eco,forts:{[key]:{side:1,level:1}}}}
      assert.equal(M.v4Visible(probe).eco.forts[key],undefined)
      assert.ok(probe.eco.forts[key])
      seen.add(role+'/'+live.seat)
      return turn(live,model,...args)
    }
  }
  try{
    M.v1312Turn=observe('baseline',saved.v1312Turn)
    M.v1313Turn=observe('candidate',saved.v1313Turn)
    sortieBattle(job,candidate)
    restored()
    assert.deepEqual(seen,new Set(['candidate/0','baseline/1']))
    seen.clear()
    sortieBattle(ref,candidate)
    restored()
    assert.deepEqual(seen,new Set(['baseline/0','baseline/1']))
    M.v1312Turn=()=>{throw Error('Interrupted test game')}
    assert.throws(()=>sortieBattle(ref,candidate),/Interrupted test game/)
    restored()
  }finally{Object.assign(M,saved)}
})

// No games are simulated in the archive and collision tests.
function fixture(t){
  const {root,dir}=temporary(t),panel=join(dir,name)
  const frozen={settings,candidate,baseline:'v1312',source:sortieSource()},key=digest(frozen)
  save(join(panel,'frozen.json'),frozen)
  const file=i=>join(panel,'games',String(i).padStart(7,'0')+'.json.gz')
  schedule(settings).forEach((job,i)=>{
    const {config,seat,stream}=job,winner=seat<0?0:seat
    const list=f=>config.races.map((_,k)=>f(k))
    const result={winner,reason:'expedition',rounds:1,commands:list(()=>1),losses:list(()=>0),
      outAt:list(k=>k===winner?null:1),hp:list(k=>k===winner?1:0)}
    const row={job,result,terrain:digest([config.seed]),combat:stream,
      orders:list(k=>[k,1,{kind:'end'}]),stats:list(()=>({turns:1,attacks:0,decisions:1,ms:1}))}
    compress(file(i),{key,hash:digest(row),row})
  })
  return {root,dir,panel,file,options:{dir,name}}
}

test('a complete panel resumes by name, verifies without writes and supports the original slice audit',async t=>{
  const {options,root,panel}=fixture(t)
  await assert.rejects(runSortieArena({...options,verify:true}),/No completed/)
  const summary=await runSortieArena(options)
  assert.equal(summary.simulations,24)
  assert.equal(summary.referenceGames,6)
  assert.equal(summary.all.candidate.wins,18)
  assert.equal(summary.all.base.wins,6)
  assert.equal(summary.all.maps,3)
  assert.equal(summary.all.delta.winCI,null)
  assert.equal(slices(name,{root}).records,summary.records)
  assert.deepEqual(await runSortieArena({...options,verify:true}),summary)
  await assert.rejects(runSortieArena({...options,maps:2}),/Changed simulation/)
  await assert.rejects(runSortieArena({...options,candidate:{...candidate,sortie:{...candidate.sortie,yes:'rush'}}}),
    /Changed simulation/)
  const path=join(panel,'drift.json')
  save(path,{...read(path),pairs:100})
  await assert.rejects(runSortieArena({...options,verify:true}),/Changed action drift/)
  assert.equal(read(path).pairs,100)
})

test('repacked games cannot change the schedule, counts, hash or completed manifest',async t=>{
  const {options,file}=fixture(t)
  await runSortieArena(options)
  const check=async error=>assert.rejects(runSortieArena({...options,verify:true}),error)
  const record=packed(file(1)),{row}=record
  function replace(){compress(file(1),{...record,hash:digest(row)})}
  row.orders[0][2].kind='move'
  compress(file(1),record)
  await check(/Changed game/)
  replace()
  await check(/Changed arena summary|Changed action drift/)
  row.orders[0][0]=1
  replace()
  await check(/Wrong order counts/)
  row.job.seat=1
  replace()
  await check(/Wrong assignment/)
  unlinkSync(file(1))
  await assert.rejects(runSortieArena(options),/Missing archived games/)
  assert.equal(existsSync(file(1)),false)
})

test('reject unsupported models, non-development splits and seed collisions before creating a panel',async t=>{
  const {dir}=temporary(t),options={dir,name,candidate,seed:0}
  await assert.rejects(runSortieArena({...options,split:'final'}),/Only development/)
  await assert.rejects(runSortieArena({...options,candidate:{...candidate,strategyLimit:1}}),/only a sortie/)
  await assert.rejects(runSortieArena({...options,candidate:{...candidate,sortie:{...candidate.sortie,seed:0}}}))
  await assert.rejects(runSortieArena({...options,name:'../other'}))
  assert.equal(existsSync(dir),false)
  const old=join(dir,'older','frozen.json')
  save(old,{settings,source:'archived'})
  await assert.rejects(runSortieArena(options),/Development seed already used/)
  assert.equal(existsSync(join(dir,name)),false)
  assert.deepEqual(read(old),{settings,source:'archived'})
})
