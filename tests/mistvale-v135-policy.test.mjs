import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v135-runtime.mjs'
import {read,path,schedule} from '../scripts/arena-mistvale-v135.mjs'
import {src} from '../scripts/mistvale-parallel.mjs'
import {createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {stratum,utility} from '../scripts/train-mistvale-v135.mjs'
import {verifyGames} from '../scripts/audit-mistvale-v135.mjs'

test('Offline public rule classes and the fitted plans agree across different factions',t=>{
  const {policy}=JSON.parse(src(path('league/fit.json')))
  const cases=new Set()
  for(const {config:c} of schedule('league')){
    const k=stratum(c)
    if(cases.has(k))continue
    const game=createFFA(c)
    try{
      const view=game.view()
      const before=structuredClone(view)
      const driver=M.v135Turn(view)
      assert.equal(driver.plan.name,policy[k])
      assert.equal(driver.plan.name,M.v135Names[driver.index])
      assert.deepEqual(view,before)
      assert.ok(driver.next(view))
      assert.deepEqual(view,before)
      cases.add(k)
    }finally{game.dispose()}
  }
  assert.equal(cases.size,4)
})

test('Stopping, changing seats, or moving to a later turn invalidates pending decisions',async t=>{
  const g=createFFA({sides:4,size:3,races:[4,2,0,3],mode:'city',fog:'all',seed:135012})
  t.after(()=>g.dispose())
  g.s.round=20
  const s=g.view()
  assert.equal(M.v135Turn(s,null),null)
  let active=true
  const driver=await M.v135Turn(s,M.v135Model,true,()=>active)
  assert.equal(driver.next({...s,seat:1}),null)
  assert.equal(driver.next({...s,round:s.round+1}),null)
  assert.equal(driver.next({...s,side:1}),null)
  assert.equal(driver.next({...s,phase:'won'}),null)
  active=false
  assert.equal(driver.next(s),null)
  assert.equal(await M.v135Turn(s,M.v135Model,true,()=>false),null)
})

test('The browser controller cannot read unexplored fort levels on the full engine board',t=>{
  const g=createFFA({seed:135,sides:3,size:3,races:[0,4,2],fog:'all',townLimits:{actions:2,trade:1}})
  t.after(()=>g.dispose())
  const s=g.s
  s.round=20
  const p=M.mapOf(s).economy.plots.find(q=>q.home===1&&!M.explored(s,q))
  const key=M.villageKey(p)
  s.eco.forts[key]={level:2,side:1}
  const before=structuredClone(s)
  let checked=0
  const original=M.v135Front
  t.after(()=>{M.v135Front=original})
  M.v135Front=initial=>{
    assert.equal(initial.eco.forts[key],undefined)
    checked++
    return live=>{
      assert.equal(live.eco.forts[key],undefined)
      checked++
      return {kind:'end'}
    }
  }
  const driver=M.v135Turn(s)
  assert.equal(driver.next(s).kind,'end')
  assert.equal(checked,2)
  assert.deepEqual(s,before)
})

test('An unresolved lead is worth less than victory. Elimination followed by a timeout earns no bonus',()=>{
  const game=(hp,winner)=>({seat:0,result:{hp,winner,reason:winner===null?'timeout':'expedition',
    outAt:hp.map(x=>x?null:30),rounds:60}})
  assert.ok(utility(game([1,0],0))>utility(game([1000,1],null)))
  assert.ok(utility(game([20,30],null))>utility(game([0,1],1)))
  assert.equal(utility(game([0,10,20],null)),utility(game([0,10,20],2)))
})

test('Verification rejects incomplete rotations, mismatched starting positions, and claimed wins with surviving opponents',()=>{
  const data=read('fresh/v134').slice(0,2)
  const jobs=schedule('fresh').slice(0,2)
  verifyGames(data,jobs)
  assert.throws(()=>verifyGames(data.slice(1),jobs))
  const mismatch=structuredClone(data)
  mismatch[1].openingHash='f'.repeat(64)
  assert.throws(()=>verifyGames(mismatch,jobs))
  const fake=structuredClone(data)
  const r=fake[0].result
  Object.assign(r,{winner:0,reason:'expedition',outAt:[null,null],hp:[1,1],survivors:[1,1]})
  assert.throws(()=>verifyGames(fake,jobs))
})

test('The unaccelerated engine reproduces a changed game in each player count',()=>{
  const games=read('fresh/final'),base=read('fresh/v134')
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v135Turn(s),v12dTurn:s=>M.v131Turn(s)})
  for(const sides of [2,3,4]){
    const pool=games.filter((g,j)=>g.config.sides===sides&&g.actionsSHA256!==base[j].actionsSHA256)
    assert.ok(pool.length,'No changed match at '+sides+' sides')
    const [row]=pool.sort((a,b)=>a.result.rounds-b.result.rounds)
    const {i,config,seat}=row
    const actual=match({i,config,seat},{M:api,playFFA})
    for(const k of ['actionsSHA256','openingHash','result','stats','terrainHash','turns'])
      assert.deepEqual(actual[k],row[k],k+' mismatch at '+sides+' sides')
  }
})
