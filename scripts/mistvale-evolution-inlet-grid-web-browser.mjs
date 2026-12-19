// Strict per-command public-observation audit of the frozen Inlet HTML.
// Only the single current observation and legal menu go to the browser.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {packet,probabilities} from './mistvale-evolution-cairn-port-browser.mjs'
import {reference} from './mistvale-evolution-cairn-port-public.mjs'
import {pack,cli} from './mistvale-evolution-inlet-grid-web.mjs'
import {fixtures} from './mistvale-evolution-inlet-grid-web-games.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',
  ...['inlet-grid-web','inlet-grid-web-games','inlet-model','cairn-port-public','cairn-port-browser','delta-parity',
    'bay-port-browser','harbor-port-browser','sentinel-browser','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])

function host(){
  if(navigator.onLine||typeof process!=='undefined'||typeof require!=='undefined')throw Error('Expected offline game')
  const M=globalThis.MV,model={...M.v1313Model,memory:{}}
  const original={scenarioMap:M.scenarioMap,moves:M.moves,wildAt:M.wildAt,wildUnits:M.wildUnits}
  let frame
  M.scenarioMap=s=>s.ffaId?frame.layout:original.scenarioMap(s)
  M.wildUnits=s=>frame.guards
  M.wildAt=(s,p)=>frame.guards.find(t=>!M.distance(t,p))
  M.moves=(s,id,avoid,...args)=>{
    const root=!s.side&&s.config===frame.v.config&&frame.routes?.[id]
    if(!root)return original.moves(s,id,avoid,...args)
    return root.filter(p=>!avoid||frame.avoid[id].some(q=>p.x===q.x&&p.y===q.y&&p.z===q.z))
  }
  return async data=>{
    if(!data){Object.assign(M,original);return}
    frame=JSON.parse(data)
    const {v}=frame
    if(v.side||v.seed||v.config.seed||'rng' in v)throw Error('Unexpected private input')
    const keys=[...Object.keys(original),'mapOf','inReach','preview','targets'],before=keys.map(k=>M[k])
    const t=await M.v1313Turn(v,model,true,()=>true)
    const action=t.next(v)
    if(before.some((f,i)=>M[keys[i]]!==f))throw Error('A decision left its mask active')
    return JSON.stringify({route:t.route,action,votes:t.sentryVote,changes:t.sentryChange})
  }
}


export async function compare(tabs,M,terrain,sample,api){
  const {map,seat,key,link,game,index,routing,arm}=sample
  const logs=[],events=[],blocked=[],begin=api.driver(M,e=>events.push(e),t=>logs.push(t),b=>blocked.push(b))
  let driver,lastRound,selected=null,orphan=false,remnants=0
  const g=open(map.config)
  const runners=[],rows=tabs.map(()=>({matched:0,exact:0,first:null,rounding:[]})),orders=[],actions=[],votes=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),game.data.terrain)
    for(const tab of tabs)runners.push(await tab.evaluateHandle(host))
    for(const [offset,[k,round,a]] of game.data.trace.entries()){
      assert.deepEqual([k,round],[g.side,g.s.round])
      const alive=g.s.units.some(u=>!u.side&&u.type==='leader')
      if(!alive&&!orphan){g.remnantTurns[k]++;orphan=true}
      if(!alive&&k===seat)remnants++
      if(k===seat&&alive){
        const v=g.view()
        v.config.seed=0
        const frames=tabs.length?packet(M,terrain,v,seat):[]
        const expected=reference(game,seat,offset)
        logs.length=events.length=0
        if(lastRound!==round){lastRound=round;driver=begin(v)}
        const action=driver.next(v)
        for(const t of expected.votes)if(t.stage==='routing')selected=t.arm
        assert.equal(begin.choice(),selected)
        const standalone=JSON.parse(JSON.stringify({action,votes:logs,changes:events}))
        assert.deepEqual(standalone,expected,'Standalone map '+map.i+' seat '+seat+' offset '+offset)
        for(const [i,runner] of runners.entries()){
          const row=rows[i]
          if(row.first)continue
          const {route,...actual}=JSON.parse(await runner.evaluate((next,input)=>next(input),JSON.stringify(frames[i])))
          assert.equal(route,selected,'Decision path differs')
          if(digest(expected)===digest(actual)){
            row.exact++
            row.matched++
          }else{
            const values=probabilities(expected,actual)
            if(values){row.rounding.push({round,offset,values});row.matched++}
            else assert.deepEqual(actual,expected,'Browser mismatch '+map.i+'/'+seat+' at '+offset)
          }
        }
        actions.push([offset,a])
        for(const value of expected.votes)votes.push({offset,value})
        for(const e of expected.changes)orders.push({...e,offset,stage:'command/'+e.stage})
      }
      assert.ok(g.act(a))
      if(k!==g.side||a.kind==='end')orphan=false
    }
    assert.equal(selected,arm)
    assert.deepEqual(votes,game.observations)
    assert.deepEqual(orders,game.orders[seat])
    assert.deepEqual(g.result(),game.data.result)
    return {source:key,link,arm,blocked:blocked.length,blockHash:digest(blocked),interventions:orders.length,remnants,standalone:actions.length,trace:game.data.hash,seat,index,i:map.i,players:map.config.sides,fog:map.config.fog,
      routes:routing.map(t=>[t.offset,t.value.window,t.value.arm]),decisions:votes.length,fields:digest(votes),commands:actions.length,actions:digest(actions),
      native:rows[0],neutral:rows[1]}
  }finally{
    g.dispose()
    for(const r of runners){await r.evaluate(run=>run(null));await r.dispose()}
  }
}


export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const artifact=await pack(verify)
  const {folder,receipt,key:bundle}=artifact
  const {key,games}=fixtures(artifact,verify)
  const js=readFileSync(join(folder,'grid.js'),'utf8')
  const api=new Script(js+'\n;MistvaleGrid').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
  const M=native(),undo=installKnownForts(M),terrain=installDelta(M),cleanup=[],requests=[],rows=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-grid-model"]').getAttribute('content'),receipt.hash)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const sample of games){
      const row=await compare(tabs,M,terrain,sample,api)
      rows.push(row)
      console.log(row.i,row.seat,row.arm,row.commands,row.native.matched,row.neutral.matched,row.neutral.exact)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const commands=rows.reduce((n,t)=>n+t.commands,0)
  assert.ok(rows.every(t=>t.native.matched===t.commands&&t.neutral.matched===t.commands))
  const report={revision,bundle,key,commands,requests:0,promotion:false,protocol:'All seats under protectedView vs Inlet Grid with embedded publicField sight boundary. Native layout and neutral layout are inputs to the same frozen code. No mirror of projected moves.',rows}
  const stamp=digest([revision,games.map(t=>t.link)])
  write(folder,'browser-'+stamp,report,verify)
  console.log(folder,stamp)
  return report
}
if(import.meta.main){
  const {rows}=await check(cli())
  if(rows.some(row=>row.native.first||row.neutral.first))process.exitCode=1
}
