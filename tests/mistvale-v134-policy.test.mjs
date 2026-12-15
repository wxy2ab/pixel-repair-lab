import test from 'node:test'
import assert from 'node:assert/strict'
import {M,dir} from '../scripts/mistvale-v134-runtime.mjs'
import {createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {rows,src} from '../scripts/mistvale-parallel.mjs'

const games=rows(new URL('war/final.jsonl',dir))
test('The offline V13.4 risk gate matches the fitted model and uses only visible state',t=>{
  const fit=JSON.parse(src(new URL('league/fit.json',dir)))
  assert.deepEqual(M.v134Weights,fit.model)
  assert.ok(fit.timing.brier<fit.timing.constant)
  const game=createFFA({seed:134,size:3,races:[4,1],fog:'all',townLimits:{actions:1,trade:1}})
  t.after(()=>game.dispose())
  const {s}=game
  s.round=15
  const x=M.v134Features(s),p=M.v134Risk(s),w=fit.model.risk
  assert.equal(x.length,w.length)
  assert.ok(x.every(Number.isFinite)&&p>0&&p<1)
  assert.equal(p,1/(1+Math.exp(-x.reduce((sum,x,i)=>sum+x*w[i],0))))
  assert.equal(M.v7Context(M.v4Visible(s)).foes.length,0)
  s.gold[1]+=1000
  for(const u of s.units)if(u.side)u.hp=1
  assert.deepEqual(M.v134Features(s),x)
  assert.equal(M.v134Risk(s),p)
  const pick=threshold=>M.v134Pick(s,{...fit.model,threshold})
  assert.equal(pick(1),'patient')
  assert.equal(pick(0),'front')
  s.round=21
  assert.equal(pick(1),'front')
})

test('V13.4 is cancellable and leaves no siege state on the board',async t=>{
  const g=createFFA(games[0].config)
  t.after(()=>g.dispose())
  const s=g.view()
  s.round=20
  const before=structuredClone(s)
  let running=false
  const run=()=>M.v134Turn(s,M.v134Model,true,()=>running)
  assert.equal(await run(),null)
  running=true
  const driver=await run()
  assert.equal(driver.plan.name,M.v134Pick(s))
  assert.equal(driver.next({...s,round:21}),null)
  assert.equal(driver.next({...s,side:1}),null)
  assert.ok(driver.next(s))
  running=false
  assert.equal(driver.next(s),null)
  assert.deepEqual(s,before)
  assert.equal(M.v134Turn({...s,side:1}),null)
})

test('Native V13.4 plays exactly the recorded actions in a duel, three-way and four-way siege',()=>{
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v134Turn(s)})
  for(const n of [2,3,4]){
    const [g]=games.filter(t=>t.config.sides===n&&t.attacks>0).sort((a,b)=>a.result.rounds-b.result.rounds)
    assert.ok(g)
    const {i,seat,config}=g
    const played=match({i,config,seat},{M:api,playFFA})
    assert.equal(played.actionsSHA256,g.actionsSHA256)
    assert.deepEqual(played.result,g.result)
  }
})
