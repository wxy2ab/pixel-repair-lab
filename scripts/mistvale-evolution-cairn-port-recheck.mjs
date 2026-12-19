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
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {file} from './mistvale-evolution-cairn-port-core.mjs'
import {packet,probabilities} from './mistvale-evolution-cairn-port-browser.mjs'
import {start,pack,fixtures,cli} from './mistvale-evolution-cairn-port-confirmed.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['cairn-port-core','cairn-port-games','cairn-port-confirmed','cairn-port-browser','delta-parity','bay-port-browser','harbor-port-browser','sentinel-browser',
    'known-forts','adaptive-driver','beacon-orders'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const plain=x=>JSON.parse(JSON.stringify(x))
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
    const t=await M.v1313Turn(v,model,true,()=>true)
    const action=t.next(v)
    return JSON.stringify({action,votes:t.sentryVote,changes:t.sentryChange})
  }
}

function player(M,weights,api){
  const model={memory:{},weights:empty()},select=shared(weights.shared)
  let round,turn
  const votes=[],changes=[]
  const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:e=>{changes.push(e)}}
  const record=e=>{votes.push(e)}
  const create=api?api.driver(M,ctx,record):checked(M,ctx,start(M,ctx,weights,record),
    ()=>assert.fail('Unexpected order repair'))
  return v=>{
    votes.length=changes.length=0
    if(v.round!==round){turn=create(v);round=v.round}
    const action=turn.next(v)
    return plain({action,votes,changes})
  }
}

// Capture only public diagnostics at the first fork. Checking each choice
// against the same live legal menu separates a masked preference change
// from an unavailable destination. No future input is sent to the browser.
export function diagnose(frame,expected,actual){
  const v=frame.v
  const inspect=({action:a,votes,changes})=>{
    const stage=changes.at(-1)?.stage??votes.at(-1)?.stage??'fallback'
    if(a?.kind!=='move')return {stage}
    const actor=v.units.find(t=>t.id===a.id)
    const pool=frame.routes?.[a.id]
    const step=pool?.find(t=>t.x===a.x&&t.y===a.y&&(t.z??0)===(a.z??0))
    const known=p=>!v.fog?.[p.z??0]||v.fog[p.z??0][p.y*frame.layout.w+p.x]==='0'
    return {stage,id:a.id,unit:actor?.type,from:[actor?.x,actor?.y],to:[a.x,a.y],known:known(a),
      legal:pool?!!step:null,choices:pool?.length??null,cost:step?.cost??null,
      unseen:step?.path.filter(p=>!known(p)).length??null}
  }
  return {training:inspect(expected),browser:inspect(actual)}
}
async function compare(tabs,M,terrain,weights,api,sample){
  const {map,seat,key,link,game,stats,index}=sample
  const g=open(map.config),controllers=[player(M,weights),player(M,weights,api)]
  const runners=[],rows=tabs.map(()=>({matched:0,exact:0,first:null,rounding:[]})),orders=[],actions=[],votes=[]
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
        assert.deepEqual(controllers[1]({...frames[1].v,config:v.config}),expected,'standalone '+where)
        for(const [i,runner] of runners.entries()){
          const row=rows[i]
          if(row.first)continue
          const actual=JSON.parse(await runner.evaluate((next,input)=>next(input),JSON.stringify(frames[i])))
          if(digest(expected)===digest(actual)){
            row.exact++
            row.matched++
          }else{
            const values=probabilities(expected,actual)
            if(values){row.rounding.push({round,offset,values});row.matched++}
            else row.first={round,offset,expected,actual,detail:diagnose(frames[i],expected,actual)}
          }
        }
        actions.push([offset,a])
        for(const value of expected.votes)votes.push({offset,value})
        for(const e of expected.changes)orders.push({...e,offset,stage:'command/'+e.stage})
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(votes,game.observations)
    assert.deepEqual(orders,game.orders[seat])
    assert.deepEqual(g.result(),game.data.result)
    return {source:key,link,trace:game.data.hash,seat,index,i:map.i,players:map.config.sides,fog:map.config.fog,
      stats,decisions:votes.length,fields:digest(votes),commands:actions.length,actions:digest(actions),
      native:rows[0],neutral:rows[1]}
  }finally{
    g.dispose()
    for(const r of runners){await r.evaluate(run=>run(null));await r.dispose()}
  }
}
export async function check(bundle,trials,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(trials.length>0)
  const {key,folder,weights,receipt}=bundle
  const api=new Script(readFileSync(join(folder,'cairn.js'),'utf8')+'\n;MistvaleCairn',{filename:'cairn.js'}).runInNewContext({})
  const M=native(),undo=installKnownForts(M),terrain=installDelta(M),cleanup=[],requests=[],rows=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-cairn-model"]').getAttribute('content'),receipt.hash)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const sample of trials){
      const row=await compare(tabs,M,terrain,weights,api,sample)
      console.log(row.i,row.seat,row.decisions,row.commands,row.native.matched,row.neutral.matched,
        JSON.stringify([row.native.first?.detail,row.neutral.first?.detail]))
      rows.push(row)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const report={revision,key,preset:bundle.name,requests:0,promotion:false,protocol:'archived FFA vs native browser, no arena mirror',
    precision:'Exact orders and decisions. Raw differences <= Number.EPSILON limited to hit/dead are listed in rounding. exact counts bit-identical commands and records.',rows}
  const stamp=digest([revision,trials.map(t=>t.link)])
  write(folder,'browser-'+stamp,report,verify)
  console.log(folder,stamp)
  return report
}
if(import.meta.main){
  const {name,verify,fit,list}=cli(),bundle=pack(name,verify,fit)
  const {games}=fixtures(bundle,verify,list)
  const report=await check(bundle,games,verify)
  if(report.rows.some(t=>t.native.first||t.neutral.first))process.exitCode=1
}
