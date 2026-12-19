// Browser parity is a reproduction test and does not estimate strength.
// The old FFA menu is never mirrored. Report the first native and public
// divergence independently. Future reference actions are kept in Node.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Script} from 'node:vm'
import {offline} from '../tests/mistvale-browser.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {observation} from './mistvale-evolution-harbor-port-browser.mjs'
import {panel,where,read} from './mistvale-evolution-delta-games.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {file,openDelta,exportTrial,fixed} from './mistvale-evolution-delta-port-core.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['delta-port-core','delta-policy','delta-games','delta-parity','bay-port-browser','bay-data',
    'harbor-port-browser','sentinel-browser','known-forts','adaptive-driver','beacon-orders'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const plain=x=>JSON.parse(JSON.stringify(x))
let archive
export function fixtures(arm,weights){
  const index=43
  archive??=data(index)
  const {dir,key,plan}=where(index),{rows}=panel(index)
  const {shared,intent}=weights
  assert.equal(plan.weights,digest({intent,shared}))
  return [[1566,0],[1567,1],[1562,3]].map(([i,seat])=>{
    const map=archive.maps.find(m=>m.i===i)
    const row=rows.find(t=>t.i===i&&t.seat===seat)
    const start=archive.load(map,null,'base')
    assert.equal(start.link,row.links.base)
    const {trace,combat}=start.one.data
    const n=trace.findIndex(([k,r])=>k===seat&&r>=4)
    const offset=n<0?trace.length:n,prefix=digest(trace.slice(0,offset))
    const {one:game,link}=read(dir,key,{i,seat,arm,combat,offset,prefix},map)
    assert.equal(link,row.links[arm])
    assert.equal(digest(game.data.trace.slice(0,offset)),prefix)
    assert.deepEqual(terminal(game.data,seat),row.results[arm])
    assert.deepEqual(game.data.repairs,[])
    assert.ok(game.observations.length)
    return {map,seat,game,link,key}
  })
}
function host(){
  if(navigator.onLine||typeof process!=='undefined'||typeof require!=='undefined')throw Error('Expected offline game')
  const M=globalThis.MV,model={...M.v1313Model,memory:{}}
  const original={scenarioMap:M.scenarioMap,moves:M.moves,wildAt:M.wildAt,wildUnits:M.wildUnits}
  let frame,round
  M.scenarioMap=s=>s.ffaId?frame.layout:original.scenarioMap(s)
  M.wildUnits=s=>frame.guards
  M.wildAt=(s,p)=>frame.guards.find(t=>!M.distance(t,p))
  M.moves=(s,id,avoid,...args)=>{
    const root=!s.side&&s.config===frame.v.config&&frame.routes?.[id]
    if(!root)return original.moves(s,id,avoid,...args)
    return root.filter(p=>!avoid||frame.avoid[id].some(q=>p.x===q.x&&p.y===q.y&&p.z===q.z))
  }
  return data=>{
    if(!data){Object.assign(M,original);return}
    frame=JSON.parse(data)
    const {v}=frame
    if(v.side||v.seed||v.config.seed||'rng' in v)throw Error('Unexpected private input')
    const t=M.v1313Turn(v,model,true)
    const vote=v.round!==round?t.sentryVote??null:null
    round=v.round
    const action=t.next(v)
    return JSON.stringify({action,vote,change:t.sentryChange??null})
  }
}
function player(M,weights,make,api,manual=false){
  const model={memory:{},weights:empty()},select=shared(weights.shared)
  let round,turn,vote,change
  const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:e=>{change=e}}
  const record=e=>{vote=e}
  const callback=(!api||manual)?make(weights.model):undefined
  const start=api?api.driver(M,ctx,undefined,record,callback):
    checked(M,ctx,openDelta(M,ctx,weights,record,callback),()=>assert.fail('Unexpected order repair'))
  return v=>{
    vote=change=null
    if(v.round!==round){turn=start(v);round=v.round}
    const action=turn.next(v)
    return plain({action,vote,change})
  }
}
function packet(M,host,v,seat){
  const seen=observation(M,v,seat),board=host.publicBoard(v)
  const neutral=publicOnly({...seen,...board})
  if(!v.fog)return [neutral,neutral]
  const tiles=M.mapOf(v).tiles
  const engine={...neutral,layout:{...board.layout,tiles,layers:[{...board.layout.layers[0],tiles}]}}
  return [engine,neutral]
}
async function compare(tabs,M,terrain,weights,make,api,sample){
  const {map,seat,key,link,game}=sample
  const g=open(map.config),controllers=[player(M,weights,make),player(M,weights,make,api),player(M,weights,make,api,true)]
  const runners=[],rows=tabs.map(()=>({matched:0,first:null})),orders=[],actions=[],votes=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),game.data.terrain)
    for(const tab of tabs)runners.push(await tab.evaluateHandle(host))
    for(const [offset,[k,round,a]] of game.data.trace.entries()){
      assert.deepEqual([k,round],[g.side,g.s.round])
      if(k===seat&&g.s.units.some(u=>!u.side&&u.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frames=packet(M,terrain,v,seat)
        const where='map '+map.i+' seat '+seat+' offset '+offset
        const expected=controllers[0](v)
        assert.deepEqual(expected.action,a,where)
        for(const peer of controllers.slice(1)){
          const next=peer({...frames[1].v,config:v.config})
          assert.deepEqual(next,expected,'standalone '+where)
        }
        for(const [i,runner] of runners.entries()){
          const row=rows[i]
          if(row.first)continue
          const actual=JSON.parse(await runner.evaluate((next,input)=>next(input),JSON.stringify(frames[i])))
          if(digest(expected)===digest(actual))row.matched++
          else row.first={round,offset,expected,actual}
        }
        actions.push([offset,a])
        if(expected.vote)votes.push({offset,value:expected.vote})
        if(expected.change)orders.push({...expected.change,offset,stage:'command/'+expected.change.stage})
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(votes,game.observations)
    assert.deepEqual(orders,game.orders[seat])
    assert.deepEqual(g.result(),game.data.result)
    return {source:key,link,trace:game.data.hash,seat,i:map.i,players:map.config.sides,fog:map.config.fog,
      decisions:votes.length,fields:digest(votes),commands:actions.length,actions:digest(actions),
      native:rows[0],neutral:rows[1]}
  }finally{
    g.dispose()
    for(const r of runners){await r.evaluate(run=>run(null));await r.dispose()}
  }
}
export async function check(pack,trials,makeSelect,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(trials.length>0)
  const {key,folder,weights,receipt}=pack
  const api=new Script(readFileSync(join(folder,'delta.js'),'utf8')+'\n;MistvaleDelta',{filename:'delta.js'}).runInNewContext({})
  const M=native(),undo=installKnownForts(M),terrain=installDelta(M),cleanup=[],requests=[],rows=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-delta-model"]').getAttribute('content'),receipt.hash)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const sample of trials){
      const row=await compare(tabs,M,terrain,weights,makeSelect,api,sample)
      console.log(row.i,row.seat,row.decisions,row.commands,row.native.matched,row.neutral.matched)
      rows.push(row)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const report={revision,key,requests:0,promotion:false,protocol:'archived FFA vs native browser, no arena mirror',rows}
  const stamp=digest([revision,trials.map(t=>t.link)])
  write(folder,'browser-'+stamp,report,verify)
  console.log(folder,stamp)
  return report
}
if(import.meta.main){
  const verify=process.argv.includes('--verify')
  const name=process.argv.slice(2).find(t=>!t.startsWith('--'))
  for(const arm of name?[name]:['spear','ward']){
    const pack=exportTrial(fixed(arm),verify)
    const report=await check(pack,fixtures(arm,pack.weights),model=>()=>model.arm,verify)
    if(report.rows.some(t=>t.native.first||t.neutral.first))process.exitCode=1
  }
}
