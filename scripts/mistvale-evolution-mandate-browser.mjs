// Real stage-3 weights in the packaged FFA page. Chromium receives one
// public view at a time. The expected action and the next view stay in Node.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {setup,load} from './mistvale-evolution-routing-games.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {model} from './mistvale-evolution-duty-export.mjs'
import {weights} from './mistvale-evolution-mandate-arena.mjs'
import {panel} from './mistvale-evolution-mandate-data.mjs'
import {sequence,controller,chooseLive} from './mistvale-evolution-mandate-policy.mjs'
import {assertVotes} from './mistvale-evolution-mandate-play.mjs'
import {directory,exportTrial} from './mistvale-evolution-mandate-export.mjs'

const revision=version([import.meta.url,...['mandate-export','mandate-arena','mandate-policy',
  'mandate-play','mandate-data','mandate','adaptive-driver','routing-games','march-ffa','known-forts']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
const candidate='a8afcef0be16520b5cc1c6607411b99e44d26a5f4d7f9739d7ac96467cc175d5'

function cases(gate){
  const sets=[0,1,2].map(panel),envs=sets.map((_,i)=>setup('search',i,true))
  const rows=sets.flatMap(s=>s.rows)
  // Pick the earliest real divergence of each type on an unmasked board.
  // No selection by winner, score, damage or later performance.
  const selected=[4,3,1,2].map(arm=>{
    const at=r=>r.events.find(e=>e.arms.includes(arm)).offset
    const eligible=rows.filter(t=>t.seat===0&&sequence(gate,t.events)===arm&&
      t.games[arm].hash!==t.games[0].hash).sort((a,b)=>at(a)-at(b)||a.i-b.i)
    for(const r of eligible){
      const env=envs[r.index],task=env.input.tasks[r.j]
      assert.deepEqual(task,{i:r.i,players:r.players,seat:0})
      const proof=env.input.load(task)
      if(proof.row.config.fog==='off')return {arm,r,env,task,proof,at:at(r)}
    }
    throw Error('No training fixture for arm '+arm)
  })
  return {sources:sets.map(s=>s.summary.hash),selected}
}

function host(layout){
  const scenario=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:scenario(v)
  let last
  return async v=>{
    if(!v){
      MV.scenarioMap=scenario
      if(last)MV.v1313Carry(last,null)
      return null
    }
    if(navigator.onLine||v.config.seed!==0||v.seat||v.side||v.fog)throw Error('Unexpected browser input')
    if(last)MV.v1313Carry(last,v)
    last=v
    const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    return JSON.parse(JSON.stringify(driver.next(v)))
  }
}

async function compare(page,M,w,{arm,r,env,task,proof,at}){
  const {data,row}=load(env,task),base=data.shared??data.base
  assert.equal(r.key,base.terrain)
  assert.equal(r.games[0].hash,base.hash)
  assert.equal(r.games[3].hash,data.base.hash)
  const g=open(proof.row.config)
  let runner
  try{
    const layout=M.mapOf(g.view()),votes=[],orders=[]
    assert.equal(digest(layout.tiles),r.key)
    assert.equal(g.s.rng>>>0,base.combat)
    runner=await page.evaluateHandle(host,layout)
    const player={memory:{},weights:proof.pool.champion}
    const start=controller(M,{memory:player.memory,
      fallback:(v,select)=>adaptiveDriver(M,M.v1313Turn,v,player,select)},
      w.model,w.brain,shared(env.config.policy),(event,seen)=>{
        const pick=chooseLive(w.gate,event,seen)
        votes.push({event,arm:pick})
        return pick
      })
    let driver,round,changed
    async function step(){
      const v=g.view()
      v.config.seed=0
      const actual=await runner.evaluate((next,state)=>next(state),v)
      if(round!==v.round){round=v.round;driver=start(v)}
      const expected=JSON.parse(JSON.stringify(driver.next(v)))
      assert.deepEqual(actual,expected,'Browser differs on '+r.i+'/'+r.seat+' at order '+orders.length)
      orders.push(expected)
      return expected
    }
    for(const [offset,[k,n,original]] of base.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,n)
      if(k===r.seat){
        const action=await step()
        if(digest(original)!==digest(action)){
          assert.ok(offset>=at)
          changed={offset,round:n,ownOrder:orders.length-1,original,action}
          g.act(action)
          break
        }
      }
      g.act(structuredClone(original))
    }
    assert.ok(changed)
    while(g.s.phase==='playing'&&g.side===r.seat&&g.s.round===round){
      assert.ok(orders.length-changed.ownOrder<180)
      g.act(await step())
    }
    assertVotes(r,votes)
    assert.equal(votes.at(-1).arm,arm)
    if(arm===2)assert.equal(changed.round,r.later)
    if(arm===3)assert.deepEqual(data.base.trace[changed.offset],[r.seat,changed.round,changed.action])
    if(arm===4){
      assert.equal(changed.offset,at)
      assert.deepEqual(changed.original,r.trade.before.action)
      assert.deepEqual(changed.action,r.trade.after.action)
      assert.deepEqual(new Set([changed.action.kind,changed.original.kind]),new Set(['recruit','hireHero']))
    }
    return {index:r.index,i:r.i,seat:r.seat,source:row.link,arm,at,changed,
      offers:votes.map(t=>t.event.arms),orders:orders.length,hash:digest(orders)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}

export async function browser({verify=false}={}){
  const w=weights(),{gate,key}=w
  assert.equal(key,candidate)
  const folder=directory(key),receipt=exportTrial({gate,key,verify})
  const {sources,selected}=cases(gate)
  const spec={...model(),gate,march:w.model.march,brain:w.brain}
  const cleanup=[],rows=[],M=runtime(),undo=installKnownForts(M)
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:msg=>{throw Error(msg)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(join(folder,'Mistvale-Mandate-FFA.html')).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.evaluate(()=>typeof MV.marchFfaHeroes),'string')
    assert.equal(await page.locator('meta[name="mistvale-mandate-model"]').getAttribute('content'),digest(spec))
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),digest(spec))
    for(const item of selected){
      const row=await compare(page,M,w,item)
      rows.push(row)
      console.log(JSON.stringify(row))
    }
  }finally{
    undo()
    for(const done of cleanup)await done()
  }
  const summary={revision,key,environment:w.id,sources,receipt,model:digest(spec),rows,
    orders:rows.reduce((n,t)=>n+t.orders,0)}
  write(folder,'browser-'+revision,summary,verify)
  return {folder,summary}
}
if(import.meta.main){
  const {folder,summary}=await browser(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log(JSON.stringify({folder,orders:summary.orders,revision:summary.revision}))
}
