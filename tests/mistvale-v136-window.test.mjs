import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v136-runtime.mjs'
import {read,json,won} from '../scripts/arena-mistvale-v136.mjs'
import {match} from '../scripts/arena-mistvale-v13.mjs'
import {playFFA,createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v136-window.js')
await import('../games/mistvale/v136-safety.js')

const {selected}=json('safety/training')
const window=M.v136Windows[selected]

test('Endgame policy keeps promising lines, defends an exposed lord, and does not bypass the city objective',()=>{
  const frames=read('frames/camp').flatMap(t=>t.frames)
  let changed=0,prior=0
  for(const f of frames){
    const pick=M.v136WindowPick(f,window)
    const [win,stall]=M.v136Risk(M.v136Inputs(f),M.v136Weights)
    if(pick==='base'){prior++;continue}
    assert.ok(f.left<=window.limit&&f.round>=12)
    assert.ok(win<=window.protect&&stall>=window.risk)
    for(const restricted of [{lord:12},{threats:5},{round:11},{left:window.limit+1},{unmet:1,left:3}]){
      assert.equal(M.v136WindowPick({...f,...restricted},window),'base')
    }
    changed++
  }
  assert.ok(changed>0&&prior>changed)
})

test('Finisher respects cancellation, turn changes and disabled control',async t=>{
  const g=createFFA({seed:1364,sides:3,size:3,races:[0,4,2],fog:'all'})
  t.after(()=>g.dispose())
  const s=g.view()
  let run=true
  const driver=await M.v136bTurn(s,M.v136bModel,true,()=>run)
  assert.equal(driver.plan.name,'base')
  assert.deepEqual(driver.next(s),M.v135Turn(s).next(s))
  assert.equal(driver.next({...s,seat:8}),null)
  assert.equal(driver.next({...s,round:s.round+1}),null)
  run=false
  assert.equal(driver.next(s),null)
  assert.equal(await M.v136bTurn(s,null,true,()=>true),null)
})

test('A fresh native-engine run matches a winning late branch including every opponent response',()=>{
  const rows=read('safety/training'),base=[...read('camp/base'),...read('league/base')]
  const get=i=>rows[i].results[selected]
  const i=base.findIndex((t,i)=>get(i)?.result.winner===t.seat&&!won(t))
  assert.ok(i>=0)
  const api=Object.assign(Object.create(M),{v13Turn:s=>M.v136bTurn(s),v12dTurn:s=>M.v131Turn(s)})
  const real=match(base[i],{M:api,playFFA})
  assert.equal(real.actionsSHA256,get(i).actionsSHA256)
  assert.deepEqual(real.result,get(i).result)
})
