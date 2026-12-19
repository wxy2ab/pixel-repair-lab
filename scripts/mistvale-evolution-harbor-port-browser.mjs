// Archives advance only the Node engine. The portable code receives
// its present observation and public legal path menus, never the reference
// command or another player's move. Fixtures are not performance estimates.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {masked} from './mistvale-evolution-beacon-browser.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {get} from './mistvale-evolution-harbor-eval-maps.mjs'
import {design} from './mistvale-evolution-harbor-eval-visible.mjs'
import {native,load} from './mistvale-evolution-harbor-eval-control.mjs'
import {driver,enabled} from './mistvale-evolution-harbor-select.mjs'
import {file,exportTrial} from './mistvale-evolution-harbor-port.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['harbor-port','harbor-eval-visible','harbor-select','sentinel-browser','beacon-browser',
    'council-browser','runtime','known-forts','adaptive-driver','reactive-format'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const json=x=>JSON.parse(JSON.stringify(x))

export function fixtures(weights){
  const result=[]
  for(const extra of [false,true]){
    const {old,plan,key,dir}=design(extra)
    assert.deepEqual(plan,get(dir,'plan'))
    assert.equal(plan.frozen,digest(weights))
    const rows=get(dir,'rows'),summary=get(dir,'summary')
    assert.equal(summary.key,key)
    assert.equal(summary.hash,digest(rows))
    const menu=extra?[rows.find(t=>t.fog==='all'&&t.seat===1&&t.diagnosis.change)]:
      [rows.find(t=>t.active&&t.fog==='off'&&t.reasons.repeat),
       rows.find(t=>t.active&&t.fog==='off'&&t.seat===1),
       rows.find(t=>t.active&&t.fog==='partial'&&t.diagnosis.change),
       rows.find(t=>t.active&&t.fog==='all'&&t.reasons.repeat),
       rows.find(t=>!t.active&&t.fog==='off'&&t.players===2&&t.town),
       rows.find(t=>!t.active&&t.fog==='off'&&t.players===3&&!t.town)]
    for(const t of menu){
      assert.ok(t)
      const {seat,i,active,anchor}=t
      const map=old.maps.find(m=>m.i===i)
      assert.equal(active,enabled(map.config))
      let game
      if(active){
        const legacy=packed(join(old.dir,'games',i+'-'+seat+'.json.gz'))
        const entry=packed(join(dir,'games',i+'-'+seat+'.json.gz'))
        assert.equal(entry.request,digest([key,map,seat,anchor,legacy.link]))
        assert.equal(t.link,entry.link)
        assert.equal(t.link,digest([entry.request,entry.game,entry.receipt,entry.probes]))
        game=entry.game
      }else{
        const control=load(old.db,map)
        assert.equal(control.link,anchor)
        assert.equal(t.link,digest([t.request,'truce(base)',anchor]))
        game=control.game
      }
      assert.equal(game.data.hash,traceHash(game.data.trace))
      assert.equal(game.data.hash,t.results.harbor.hash)
      assert.deepEqual(game.data.repairs,[])
      result.push({t,map,game,key})
    }
  }
  return result
}

export function observation(M,v,seat){
  if(!v.fog)return {v:publicFrame(M,v,seat)}
  const frame=masked(M,v,seat)
  const {layout}=frame,visible=p=>M.explored(v,p)
  const map=M.mapOf(v)
  // Keep indices for purchases and upgrades. Do not transmit unexplored
  // ground, objects, other armies' rosters, or an opponent's balance.
  layout.recruits=[...M.recruitTypes(v)]
  layout.armies=[layout.recruits]
  layout.fog={mode:map.fog.mode,sight:map.fog.sight}
  layout.mission=map.mission
  layout.fieldCap=map.fieldCap
  for(const k of ['plots','sources','villages','clearings']){
    const entries=map.economy[k]
    if(entries)layout.economy[k]=entries.map(p=>visible(p)?p:{x:-1,y:-1,home:-1,z:0})
  }
  layout.loot=map.loot.filter(visible)
  if(map.treasure&&visible(map.treasure))layout.treasure=map.treasure
  frame.guards=M.wildUnits(v).filter(visible)
  // Scouting unknown hexes is legal. The engine gives an acting unit
  // only coordinates, movement cost, and a path, not terrain at the end.
  const point=p=>({x:p.x,y:p.y,z:p.z??0})
  frame.avoid={}
  for(const k of Object.keys(frame.routes)){
    frame.routes[k]=M.moves(v,+k,false).map(p=>({...point(p),cost:p.cost,path:p.path.map(point)}))
    frame.avoid[k]=M.moves(v,+k,true).map(point)
  }
  return publicOnly(frame)
}

function host(layout){
  if(navigator.onLine||typeof require!=='undefined'||typeof process!=='undefined')throw Error('Expected offline page')
  const {scenarioMap,moves,wildUnits,wildAt}=MV
  let last
  MV.scenarioMap=v=>v.ffaId?layout:scenarioMap(v)
  return async frame=>{
    if(!frame){
      if(last)MV.v1313Carry(last,null)
      Object.assign(MV,{scenarioMap,moves,wildUnits,wildAt})
      return
    }
    const {v}=frame
    if(v.seed||v.config.seed||'rng' in v||v.side)throw Error('Unexpected observer')
    if(v.fog){
      layout=frame.layout
      MV.moves=(s,id,avoid,...args)=>{
        const options=!s.side&&s.config===v.config&&frame.routes[id]
        if(!options)return moves(s,id,avoid,...args)
        return options.filter(p=>!avoid||frame.avoid[id].some(q=>q.x===p.x&&q.y===p.y&&q.z===p.z))
      }
      MV.wildUnits=()=>frame.guards
      MV.wildAt=(s,p)=>frame.guards.find(t=>!MV.distance(t,p))
    }
    if(last)MV.v1313Carry(last,v)
    last=v
    const turn=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
    const action=turn.next(v)
    return JSON.parse(JSON.stringify({action,change:turn.sentryChange,vote:turn.sentryVote}))
  }
}
function controller(M,weights,api){
  const select=shared(weights.shared),model={weights:empty(),memory:{}}
  let round,turn,change,vote
  const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:e=>{change=e}}
  const record=e=>{vote=e}
  const start=api?api.driver(M,ctx,undefined,record):
    checked(M,ctx,driver(M,ctx,{intent:weights.intent},record),()=>assert.fail('Unexpected repair'))
  return v=>{
    change=vote=null
    if(round!==v.round){turn=start(v);round=v.round}
    return json({action:turn.next(v),change,vote})
  }
}
export async function compare(page,M,weights,sample,api){
  const {game,map,t,key}=sample,{i,index,seat,players,active,fog,town,link}=t
  const ref=controller(M,weights),isolated=controller(M,weights,api)
  const g=open(map.config),orders=[],events=[],observations=[],started=new Set()
  let runner
  try{
    assert.equal(g.s.rng>>>0,game.data.combat)
    for(const [offset,[k,r,a]] of game.data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!started.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);started.add(k)}
      if(k===seat&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=observation(M,v,seat)
        if(!runner){
          const layout=v.fog?null:publicOnly(M.mapOf(frame.v))
          if(layout)assert.equal(digest(layout.tiles),game.data.terrain)
          runner=await page.evaluateHandle(host,layout)
        }
        // The native FFA overlay is keyed by the identity of this public
        // config. A clone would regenerate moves without live blockers.
        // Chromium gets equivalent route menus and no access to the board.
        assert.deepEqual(frame.v.config,v.config)
        const expected=ref(v),portable=isolated({...frame.v,config:v.config})
        const where='map '+i+' seat '+seat+' offset '+offset
        assert.deepEqual(expected.action,a,'Archive mismatch '+where)
        assert.deepEqual(portable,expected,'No-Node module mismatch '+where)
        const actual=await runner.evaluate((next,state)=>next(state),frame)
        if(digest(actual)!==digest(expected))console.error({where,expected,actual})
        assert.deepEqual(actual,expected,'Offline Chromium mismatch '+where)
        orders.push([offset,expected.action])
        if(expected.change)events.push({...expected.change,offset,stage:'command/'+expected.change.stage})
        if(expected.vote)observations.push({offset,value:expected.vote})
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(events,game.orders[seat])
    assert.deepEqual(observations,game.observations)
    assert.equal(observations.length,t.edits)
    return {i,index,seat,players,active,town,fog,corrected:!!t.diagnosis?.change,link,source:key,
      trace:game.data.hash,orders:orders.length,commands:digest(orders),
      signals:events.length,events:digest(events),changes:observations.length,reasons:t.reasons,
      records:digest(observations)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(next=>next(null));await runner.dispose()}
  }
}
export async function exercise(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,key,receipt,weights}=exportTrial(true)
  const js=readFileSync(join(folder,'harbor.js'),'utf8')
  const api=new Script(js+'\n;MistvaleHarbor',{filename:'harbor.js'}).runInNewContext({})
  const trials=fixtures(weights),M=native(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-harbor-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    for(const f of trials){
      console.log('checking',f.t.i,f.t.seat,f.t.fog)
      const row=await compare(page,M,weights,f,api)
      console.log(row.i,row.seat,row.orders,row.changes)
      rows.push(row)
    }
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  assert.ok(rows.some(t=>t.corrected&&t.fog==='all'))
  assert.ok(rows.some(t=>t.corrected&&t.fog==='partial'))
  assert.ok(rows.some(t=>!t.active&&t.town)&&rows.some(t=>!t.active&&t.players===3))
  const summary={revision,key,promotion:false,requests:requests.length,rows}
  write(folder,'browser-'+revision,summary,verify)
  console.log(folder,revision)
  return summary
}
if(import.meta.main)await exercise(process.argv.includes('--verify'))
