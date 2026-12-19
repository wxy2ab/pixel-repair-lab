// Only public observer data crosses the browser boundary. The test host
// advances opponent turns outside Chromium and compares all our actions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {file,exportTrial} from './mistvale-evolution-wardpair-port.mjs'
import {setup} from './mistvale-evolution-wardpair-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['wardpair-policy','wardpair-port','wardpair-games','council-browser','sentinel-browser',
  'known-forts','council-games','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
function host(layout){
  const old=MV.scenarioMap
  MV.scenarioMap=v=>v.ffaId?layout:old(v)
  let last
  return async v=>{
    if(!v){
      MV.scenarioMap=old
      if(last)MV.v1313Carry(last,null)
      return null
    }
    if(navigator.onLine||v.seed||v.config.seed||v.side||v.fog||'rng' in v)throw Error('Invalid test frame')
    if(last)MV.v1313Carry(last,v)
    last=v
    const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    // Reserve orders are proposed during construction, before next()
    // resets the per-action diagnostic fields.
    const proposal=driver.sentryVote
    const action=driver.next(v)
    return JSON.parse(JSON.stringify({action,change:driver.sentryChange,proposal}))
  }
}
export function fixtures(weights){
  // Fixed examples by player count, including medic and archer pairs.
  const db=setup(33),fetch=input()
  return [[1188,1],[1198,0],[1193,1]].map(([i,seat])=>{
    const t=db.tasks.find(t=>t.i===i&&t.seat===seat)
    const {env,proof}=fetch(t)
    assert.equal(proof.row.split,'search')
    assert.equal(proof.row.config.fog,'off')
    assert.deepEqual(env.config.policy,weights.shared)
    const {game,link,request}=packed(join(db.dir,'pair',i+'-'+seat+'.json.gz'))
    assert.equal(request,digest([db.key,t,proof,env.config.policy,'pair']))
    assert.equal(link,digest([request,game]))
    assert.ok(game.log.some(t=>t.sent.length))
    assert.deepEqual(game.repairs,[])
    terminal(game.data,seat)
    return {game,link,t,proof}
  })
}
async function compare(page,M,{game,t,proof,link}){
  const {i,seat,players}=t,{data,log}=game
  const g=open(proof.row.config),seen=new Set(),orders=[],plans=[],actions=[]
  let runner
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat&&g.s.units.some(u=>!u.side&&u.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=publicFrame(M,v,seat)
        if(!runner){
          const map=publicOnly(M.mapOf(frame))
          assert.equal(digest(map.tiles),data.terrain)
          runner=await page.evaluateHandle(host,map)
        }
        const result=await runner.evaluate((next,frame)=>next(frame),frame)
        assert.deepEqual(result.action,a,'Different browser order on '+i+'/'+seat+' at '+offset)
        if(result.change)orders.push({offset,...result.change})
        if(result.proposal)plans.push({round:r,pair:result.proposal.pair,path:result.proposal.plan.path})
        actions.push([offset,a])
      }
      g.act(a)
    }
    assert.deepEqual(g.result(),data.result)
    assert.deepEqual(orders,data.events)
    assert.deepEqual(plans,log.map(t=>({round:t.round,pair:t.pair,path:t.plan.path})))
    return {i,seat,players,link,rounds:data.result.rounds,n:actions.length,decisions:plans.length,
      hash:digest(actions),events:digest(orders),plans:digest(plans),role:log[0].pair.role}
  }finally{
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
    g.dispose()
  }
}
export async function exercise(verify=false,mobile=false){
  const {folder,receipt,weights}=exportTrial(true),cleanup=[]
  const M=runtime(),undo=installKnownForts(M)
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}},mobile)
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-wardpair-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    const rows=[]
    for(const t of fixtures(weights)){
      const a=await compare(page,M,t)
      rows.push(a)
      console.log(JSON.stringify([a.i,a.seat,a.rounds,a.n,a.decisions,a.role]))
    }
    const summary={revision,mobile,receipt,rows,n:rows.reduce((s,t)=>s+t.n,0)}
    write(folder,'offline-'+(mobile?'mobile-':'desktop-')+revision,summary,verify)
    console.log(JSON.stringify({folder,revision,mobile,n:summary.n}))
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
}
if(import.meta.main)await exercise(process.argv.includes('--verify'),process.argv.includes('--mobile'))
