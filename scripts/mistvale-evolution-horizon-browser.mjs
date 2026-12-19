// Read-only replay. The page receives only the hot-seat map and one live
// public view at a time. All archived commands and outcomes stay in Node.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {home,setup,block} from './mistvale-evolution-horizon-games.mjs'
import {loadFrozen} from './mistvale-evolution-horizon-fit.mjs'
import {route} from './mistvale-evolution-horizon-policy.mjs'
import {portable} from './mistvale-evolution-horizon-portable.mjs'

// Prefer several real interventions, then the first seat-zero example in
// training order. Unfogged maps need no private movement overlay.
function example({model,summary}){
  const env=setup(true),samples=[]
  assert.equal(env.key,summary.manifest)
  assert.equal(summary.training.length,summary.n)
  for(const [j,receipt] of summary.training.entries()){
    const book=block(j,env)
    assert.equal(receipt.n,j)
    assert.equal(receipt.batch,book.hash)
    for(const r of book.rows){
      if(!r.first||r.first.x.fog)continue
      const arm=route(model.gate.tree,r.first.x)
      const changes=r.results[arm]?.changes??[]
      samples.push({r,arm,changes})
    }
  }
  const score=s=>10*Math.min(2,s.changes.length)+Number(!s.r.seat)
  const sample=samples.sort((a,b)=>score(b)-score(a))[0]
  assert.ok(sample,'No unfogged training seat in this model')
  const {r,arm,changes}=sample,{i,players,seat}=r
  const {proof:{row},base}=env.get({i,players,seat})
  assert.equal(row.config.fog,'off')
  assert.equal(r.terrain,row.terrain)
  assert.deepEqual(r.original,terminal(base,seat))
  if(!changes.length){
    if(arm!=='keep')assert.deepEqual(r.results[arm],{...r.original,changes:[]})
    return {...sample,row,data:base}
  }
  const input=digest([env.key,{i,players,seat},base.hash,arm])
  assert.equal(r.results[arm].input,input)
  const {link,data}=packed(join(home,'games',input+'.json.gz'))
  assert.equal(link,digest([input,data]))
  assert.deepEqual(r.results[arm],{...terminal(data,seat),changes,input,link})
  assert.deepEqual(data.events,[{kind:'plan',arm,...r.first},...changes])
  assert.equal(data.terrain,row.terrain)
  assert.equal(data.combat,base.combat)
  const {offset,original,round}=changes[0]
  assert.deepEqual(base.trace[offset],[seat,round,original])
  assert.equal(traceHash(base.trace.slice(0,offset)),traceHash(data.trace.slice(0,offset)))
  for(const e of changes){
    assert.notDeepEqual(e.original,e.action)
    assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  }
  return {...sample,row,data}
}

// Mirror the arena's public enemy race/hero rules and its separate fallback
// once the leader has fallen. Never inject a model, choice or planned action.
function host(){
  const src=readFileSync(new URL('./mistvale-free-for-all.mjs',import.meta.url),'utf8')
  const at=src.indexOf('M.relicBonus='),end=src.indexOf('function board(')
  assert.ok(at>=0&&end>at)
  return `(layout=>{
    const M=globalThis.MV,{scenarioMap,relicBonus}=M
    M.scenarioMap=s=>s.ffaId?layout:scenarioMap(s)
    ${src.slice(at,end)}
    ${remnant.toString()}
    let previous,fallback
    return async v=>{
      if(navigator.onLine||v.config.seed!==0||v.side||v.fog)throw Error('Unexpected browser view')
      if(previous)M.v1313Carry(previous,v)
      if(previous?.round!==v.round)fallback=null
      previous=v
      if(!v.units.some(u=>!u.side&&u.type==='leader'))fallback??=remnant()
      const driver=fallback??await M.v1313Turn(v,M.v1313Model,true,()=>true)
      const action=driver.next(v)
      if(!action)throw Error('No browser command')
      return JSON.parse(JSON.stringify(action))
    }
  })`
}

async function replay(page,{row,r,arm,changes,data}){
  const M=runtime(),restore=installKnownForts(M)
  const game=open(row.config)
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    const factory=await page.evaluateHandle(host())
    let driver,orphan=false,commands=0,fallback=0
    for(const [offset,[seat,round,action]] of data.trace.entries()){
      assert.equal(game.s.phase,'playing')
      assert.equal(game.side,seat)
      assert.equal(game.s.round,round)
      if(!orphan&&!game.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        game.remnantTurns[seat]++
      }
      let command=action
      if(seat===row.seat){
        const v=game.view()
        v.config.seed=0
        driver??=await factory.evaluateHandle((install,map)=>install(map),M.mapOf(v))
        command=await driver.evaluate((next,v)=>next(v),v)
        assert.deepEqual(command,action,`Browser mismatch at offset ${offset} in round ${round}: `+
          JSON.stringify({expected:action,actual:command}))
        commands++
        if(orphan)fallback++
      }
      game.act(command)
      if(action.kind==='end'||game.side!==seat)orphan=false
    }
    assert.notEqual(game.s.phase,'playing')
    assert.deepEqual(game.result(),data.result)
    assert.equal(commands,data.result.commands[row.seat])
    assert.ok(commands>fallback)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    return {id:r.id,seat:r.seat,players:r.players,arm,edits:changes.map(({round,offset,action})=>
      ({round,offset,action})),commands,policy:commands-fallback,remnant:fallback,
      trace:data.trace.length,hash:data.hash,offline:true}
  }finally{game.dispose();restore()}
}

export async function verifyBrowser(n=4){
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=24,'Expected --n 1..24')
  const frozen=loadFrozen(n),{model,dir,summary}=frozen
  const receipt=portable(dir,true)
  assert.equal(receipt.model,summary.model)
  const sample=example(frozen)
  let close
  try{
    const page=await offline({after:fn=>{close=fn},skip:message=>{throw Error(message)}})
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(join(dir,'Mistvale-Horizon.html')).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
    const result=await replay(page,sample)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),model)
    return {n,model:receipt.model,html:receipt.html,...result}
  }finally{await close?.()}
}
if(import.meta.main){
  const {values:{n}}=parseArgs({options:{n:{type:'string',default:'4'}}})
  console.log(JSON.stringify(await verifyBrowser(Number(n))))
}
