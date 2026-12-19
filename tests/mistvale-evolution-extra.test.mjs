import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {installLimit} from '../scripts/mistvale-evolution-limit.mjs'
import {battle,schedule} from '../scripts/mistvale-evolution-arena.mjs'
import {drift} from '../scripts/mistvale-evolution-drift.mjs'
import {exportOffline} from '../scripts/mistvale-v13-auto-export.mjs'

test('Strategy edits are charged to the actual choice and carry to a cloned board only',()=>{
  const game={v1313Carry(){},v1313Turn(s,m){return ['assist','strategy'].map(k=>m.decide(k,[],1))}}
  installLimit(game)
  const first={round:1,chapter:1,seat:0},model={weights:{strategyLimit:1}}
  assert.deepEqual(game.v1313Turn(first,model),[1,1])
  const second={...first,round:2}
  game.v1313Carry(first,second)
  assert.deepEqual(game.v1313Turn(second,model),[1,0])
  assert.deepEqual(game.v1313Turn({...second},model),[1,1])
  const third={...second,round:3,chapter:2}
  game.v1313Carry(second,third)
  assert.deepEqual(game.v1313Turn(third,model),[1,1])
  assert.deepEqual(game.v1313Turn(first,{weights:{strategyLimit:0}}),[1,0])
})

test('Paired drift distinguishes an unchanged game from a repeated change to hiring',()=>{
  const audit=drift()
  const ref={job:{i:0,seat:-1},result:{winner:0},orders:[[0,4,{kind:'end'}],[0,5,{kind:'hireHero'}]]}
  const test={...ref,job:{i:0,seat:0}}
  audit.observe(ref,test)
  for(let i=0;i<14;i++)audit.observe(ref,{...test,result:{winner:1},
    orders:[ref.orders[0],[0,5,{kind:'recruit'}]]})
  const r=audit.result()
  assert.equal(r.pairs,15)
  assert.equal(r.firstDifference.same.games,1)
  assert.deepEqual(r.firstDifference[5],{games:14,baseWins:14,candidateWins:0})
  assert.deepEqual(r.flags.map(t=>t.action),['hires','recruits'])
})

test('The exported wind and strategy budget code loads without Node or network access',t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-wind-')),file=join(dir,'wind.html')
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const program={wind:2,horn:1,armor:1,force:6,commit:85}
  const weights={...empty(),program,strategyLimit:1}
  assert.ok(exportOffline(weights,file))
  const html=readFileSync(file,'utf8')
  const offset=html.indexOf('<script>globalThis.MV.v1313Model=')
  assert.ok(offset>0)
  const script=html.slice(offset+8,html.indexOf('</script>',offset))
  const MV={v1313Turn:()=>17,v1313Carry(){},v11Orders:{},economy:{}}
  runInNewContext(script,{MV})
  assert.deepEqual(JSON.parse(JSON.stringify(MV.v1313Model.weights)),weights)
  assert.equal(MV.v1313Turn({},{weights:empty()}),17)
  for(const bad of [{...weights,program:{...program,wind:0}},{...weights,strategyLimit:1.5}])
    assert.throws(()=>exportOffline(bad,file))
})

test('A zero edit budget reproduces the original strategy throughout an actual match',()=>{
  const trial=schedule({maps:1,streams:1,seed:10})[1]
  trial.config.limit=11
  const pool={baseline:'v1312',candidate:empty()}
  const ref=battle(trial,pool)
  const weights=JSON.parse(readFileSync(new URL('../training/mistvale/evolution/warmup/model.json',import.meta.url)))
  const heads={strategy:weights.heads.strategy}
  const held=battle(trial,{...pool,candidate:{...empty(),heads,strategyLimit:0}})
  assert.deepEqual(held.orders,ref.orders)
  const unconstrained=battle(trial,{...pool,candidate:{...empty(),heads}})
  assert.notDeepEqual(unconstrained.orders,ref.orders)
  assert.equal(typeof M.v1313Carry,'function')
})
