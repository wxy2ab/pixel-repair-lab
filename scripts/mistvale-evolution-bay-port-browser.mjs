// Archives advance only the Node engine. The portable code receives
// its present observation and public legal path menus, never the reference
// command or another player's move. Fixtures are not performance estimates.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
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
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {direct,observe,deferred} from './mistvale-evolution-bay-policy.mjs'
import {selector} from './mistvale-evolution-bay-port-core.mjs'
import {parameters} from './mistvale-evolution-detach-port.mjs'
import {home as harbor} from './mistvale-evolution-harbor-games.mjs'
import {additional} from './mistvale-evolution-harbor-family.mjs'
import {observation} from './mistvale-evolution-harbor-port-browser.mjs'
import {file,home,render,renderJS,openDriver,choices,exportTrial} from './mistvale-evolution-bay-port-core.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['bay-port-core','harbor-port-browser','sentinel-browser','beacon-browser','council-browser','runtime',
    'known-forts','adaptive-driver','reactive-format'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const json=x=>JSON.parse(JSON.stringify(x))
const family='e22d6cd679c3123fcf0c5d63c1282198ef4b6b7adf7ad5c96cd2a25941d6322e'

// Construct a single-option model for each executable branch. Real play
// receives the automatically fitted model, without any test override.
function narrow(name,round){
  return {kind:'bay-1',round,model:{arms:[name],keys:[],means:[],inverse:[],bias:[1],floor:0}}
}
export function fixtures(weights){
  const dir=join(harbor,'family',family),a=get(dir,'plan'),rows=get(dir,'rows')
  const {source}=a,league=join(harbor,'league',source),b=get(league,'plan')
  assert.equal(digest(a),family)
  assert.equal(digest(b),source)
  assert.equal(a.weights,digest(weights))
  assert.equal(b.weights,a.weights)
  assert.equal(get(dir,'summary').hash,digest(rows))
  const row=(i,seat,name,round=1)=>{
    const t=rows.find(t=>t.i===i&&t.seat===seat)
    const map=b.maps.find(m=>m.i===i)
    const extra=additional.includes(name)
    const key=extra?family:source
    const file=join(extra?dir:league,name,i+'-'+(name==='base'?'all':seat)+'.json.gz')
    const {one:game,receipt,request,link}=packed(file)
    const job=name==='base'?{map,arm:name,seat:null}:{map,seat,arm:name}
    assert.equal(request,extra?digest([key,{map,seat,name}]):digest([key,job,b.weights]))
    assert.equal(link,digest([request,game,receipt]))
    assert.equal(link,t.links[name])
    assert.equal(game.data.hash,traceHash(game.data.trace))
    assert.equal(game.data.hash,t.results[name].hash)
    assert.deepEqual(game.data.repairs,[])
    if(name!=='base')assert.ok(game.observations.length)
    return {map,game,key,name,link,seat,round}
  }
  return [...choices.map(name=>row(1591,1,name)),...deferred.map(name=>row(1591,1,name,4)),
    row(1566,0,'march'),row(1562,0,'surge')]
}

// Compare the same observation on a board whose private metadata is
// inaccessible. Engine lookup receives the public map provided by the test.
function publicScores(M,frame,layout,observe){
  const deny=()=>{throw Error('Private field read by Bay observer')}
  const block=s=>{
    for(const key of ['seed','seat','rng'])Object.defineProperty(s,key,{get:deny,enumerable:false})
    return s
  }
  const s=block({...frame,config:block({...frame.config})})
  // Engine helpers (e.g. explored) close over M and normally use the
  // physical seat to find the active map. Bind only this private frame.
  const scenario=M.scenarioMap
  M.scenarioMap=v=>v.config===s.config?layout:scenario(v)
  try{return observe(M,s)}finally{M.scenarioMap=scenario}
}
// The old test host filled every unknown tile with an impassable mountain.
// This removes every scoutGoals frontier after the last visible objective,
// including goals beyond this turn's reach. Keep the visibility mask and
// authoritative legal routes. Use neutral ground for unobserved cells
// without consulting their real terrain or guessing where opponents are.
function publicBoard(M,v,seat){
  const frame=observation(M,v,seat)
  if(!v.fog)return frame
  const {layout}=frame
  // taken[] stores indices into the original ordered loot table. Removing
  // unseen entries shifts visible indices and assigns pickups to the wrong
  // locations. Preserve the slots, but not hidden coordinates or contents.
  layout.loot=M.mapOf(v).loot.map(p=>M.explored(v,p)?p:{x:-1,y:-1,z:0})
  layout.tiles=layout.layers[0].tiles=layout.tiles.map((line,y)=>
    [...line].map((code,x)=>M.explored(frame.v,{x,y,z:0})?code:'.').join(''))
  return frame
}
function host(layout){
  if(navigator.onLine||typeof require!=='undefined'||typeof process!=='undefined')throw Error('Expected offline page')
  const {scenarioMap,moves,wildUnits,wildAt}=MV
  let last,lastRound
  MV.scenarioMap=v=>v.ffaId?layout:scenarioMap(v)
  return async frame=>{
    if(!frame){
      if(last)MV.v1313Carry(last,null)
      Object.assign(MV,{scenarioMap,moves,wildUnits,wildAt})
      return
    }
    const {v}=frame
    if(v.seed||v.config.seed||'rng' in v||v.side)throw Error('Unexpected observer')
    const denied=[]
    if(v.fog){
      layout=frame.layout
      MV.moves=(s,id,avoid,...args)=>{
        // Optional diagnostic only. The training arena binds moves for
        // this config to the active board even for a hypothetical other
        // side. Simulated enemy moves then yield an empty legal menu.
        if(frame.arena&&s.config===v.config&&s.side&&v.units.some(t=>t.id===id&&t.side)){
          const ordinary=moves(s,id,avoid,...args)
          denied.push({unit:id,side:s.side,possible:ordinary.length})
          return []
        }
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
    const early=lastRound!==v.round?turn.sentryVote??null:null
    lastRound=v.round
    const action=turn.next(v)
    return JSON.parse(JSON.stringify({action,early,vote:turn.sentryVote,change:turn.sentryChange,
      denied:denied.length?denied:undefined}))
  }
}
function controller(M,weights,direct,records,api){
  const select=shared(weights.shared),model={weights:empty(),memory:{}}
  let round,turn,change,vote,offset
  const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:e=>{change=e}}
  const record=value=>{vote=value;records.push(json({offset,value}))}
  const start=api?api.driver(M,ctx,weights,record):
    checked(M,ctx,openDriver(M,ctx,weights,record,direct),()=>assert.fail('Unexpected repair'))
  return (v,at)=>{
    change=vote=null
    offset=at
    if(round!==v.round){turn=start(v);round=v.round}
    const early=vote
    vote=null
    return json({action:turn.next(v),early,vote,change})
  }
}
export async function compare(page,M,weights,sample,api,direct,maskedPage=null){
  const {game,map,seat,key,name,link}=sample,{i,index,config:{sides:players,fog}}=map
  const observations=[],votes=[],features={}
  const ref=controller(M,weights,direct,observations),isolated=controller(M,weights,direct,votes,api)
  const g=open(map.config),orders=[],events=[],started=new Set()
  let runner,shadow,first=null,matched=0
  const ordinary={matched:0,first:null},overlays=[]
  const step=(host,frame)=>host.evaluate((next,state)=>next(JSON.parse(state)),JSON.stringify(frame))
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.data.combat)
    for(const [offset,[k,r,a]] of game.data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!started.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);started.add(k)}
      if(k===seat&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=publicBoard(M,v,seat)
        if((r===1||r===4)&&!features[r]){
          const scores=observe(M,v)
          assert.ok(scores)
          const layout=frame.layout??publicOnly(M.mapOf(frame.v))
          assert.deepEqual(publicScores(M,frame.v,layout,observe),scores)
          features[r]=digest(scores)
        }
        if(page&&!runner){
          const layout=v.fog?null:publicOnly(M.mapOf(frame.v))
          if(layout)assert.equal(digest(layout.tiles),game.data.terrain)
          runner=await page.evaluateHandle(host,layout)
          if(maskedPage&&v.fog)shadow=await maskedPage.evaluateHandle(host,null)
        }
        assert.deepEqual(frame.v.config,v.config)
        const expected=ref(v,offset),portable=isolated({...frame.v,config:v.config},offset)
        const where='map '+i+' seat '+seat+' branch '+name+' offset '+offset
        assert.deepEqual(expected.action,a,'Archive mismatch '+where)
        if(digest(portable)!==digest(expected))console.error({where,expected,portable})
        assert.deepEqual(portable,expected,'No-Node module mismatch '+where)
        if(runner){
          // Serialize the whole public observation once instead of
          // marshalling every coordinate separately over the test bridge.
          // In the game the engine holds the terrain and exposes it to
          // its own helpers. A second offline tab receives no hidden tile.
          // Each has independent model memory. Do not feed a diverging
          // shadow the archived continuation as if it had chosen that move.
          let engine=frame
          if(maskedPage&&v.fog){
            const tiles=M.mapOf(v).tiles
            engine={...frame,layout:{...frame.layout,tiles,layers:[{...frame.layout.layers[0],tiles}]}}
          }
          let actual
          if(!ordinary.first){
            if(sample.arena)engine={...engine,arena:true}
            actual=await step(runner,engine)
            if(actual.denied){
              assert.ok(sample.arena)
              overlays.push({offset,round:r,denied:actual.denied})
              delete actual.denied
            }
            if(digest(actual)===digest(expected))ordinary.matched++
            else{
              ordinary.first={offset,round:r,expected,actual}
              if(!sample.audit)assert.deepEqual(actual,expected,'Offline Chromium mismatch '+where)
            }
          }
          if(!first){
            const blind=shadow?await step(shadow,sample.arena?{...frame,arena:true}:frame):actual
            if(blind?.denied)delete blind.denied
            if(digest(blind)===digest(expected))matched++
            else first={offset,round:r,expected,actual:blind}
          }
        }
        orders.push([offset,expected.action])
        if(expected.change)events.push({...expected.change,offset,stage:'command/'+expected.change.stage})
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(events,game.orders[seat])
    assert.deepEqual(observations.filter(t=>t.value.stage!=='bay'),game.observations)
    const selections=observations.filter(t=>t.value.stage==='bay')
    assert.deepEqual(selections.map(t=>t.value),[{stage:'bay',round:weights.policy.round,arm:name}])
    assert.deepEqual(votes,observations)
    return {i,index,seat,players,fog,name,round:weights.policy.round,link,source:key,trace:game.data.hash,
      orders:orders.length,commands:digest(orders),signals:events.length,events:digest(events),
      decisions:observations.length,records:digest(observations),features,
      engine:sample.arena?'training-arena-mirror':maskedPage?'browser-native':'standalone',
      comparison:page?ordinary:null,overlays,
      publicOnly:page?{matched,first}:null}
  }finally{
    g.dispose()
    for(const r of [runner,shadow])if(r){await r.evaluate(next=>next(null));await r.dispose()}
  }
}

export async function twin(page,hash,requests){
  const other=await page.context().browser().newPage({offline:true,viewport:page.viewportSize()})
  other.setDefaultTimeout(120000)
  other.setDefaultNavigationTimeout(120000)
  other.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
  other.on('requestfailed',r=>requests.push(r.url()))
  other.on('pageerror',e=>requests.push(e.message))
  await other.goto(page.url())
  await other.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await other.evaluate(()=>navigator.onLine),false)
  assert.equal(digest(await other.evaluate(()=>MV.v1313Model.weights.campaign)),hash)
  return other
}
export async function exercise({verify=false,browser=true}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const weights=parameters(),samples=fixtures(weights)
  const probe={...weights,policy:narrow('base',1)}
  const js=renderJS(probe,selector),{html,hash}=render(probe,selector)
  const api=new Script(js+'\n;MistvaleBay',{filename:'bay.js'}).runInNewContext({})
  const key=digest([revision,family,digest(js),digest(html)])
  const folder=join(home,'checks',key),name='routing-test.html'
  const M=native(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[],mirrors=[]
  let page,maskedPage
  try{
    if(browser){
      if(!verify)mkdirSync(folder,{recursive:true})
      store(folder,name,html,verify)
      page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
      page.setDefaultTimeout(120000)
      page.setDefaultNavigationTimeout(120000)
      page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
      await page.goto(pathToFileURL(join(folder,name)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-bay-model"]').getAttribute('content'),hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),hash)
      maskedPage=await twin(page,hash,requests)
    }
    for(const f of samples){
      const policy=narrow(f.name,f.round)
      if(page)for(const p of [page,maskedPage])await p.evaluate(x=>{MV.v1313Model.weights.campaign.bay.policy=x},policy)
      const row=await compare(page,M,{...weights,policy},{...f,audit:true},api,direct,maskedPage)
      console.log(row.i,row.seat,row.name,row.round,row.orders,row.decisions,row.comparison?.first?.offset)
      rows.push(row)
      if(row.comparison?.first){
        const mirror=await compare(page,M,{...weights,policy},{...f,arena:true,audit:true},api,direct,maskedPage)
        mirrors.push(mirror)
        console.log('training-arena-mirror',mirror.i,mirror.comparison)
      }
    }
    if(page)for(const p of [page,maskedPage]){
      await p.evaluate(x=>{MV.v1313Model.weights.campaign.bay.policy=x},probe.policy)
      assert.equal(digest(await p.evaluate(()=>MV.v1313Model.weights.campaign)),hash)
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const summary={revision,key,hash,family,promotion:false,browser,requests:requests.length,rows}
  if(browser){
    write(folder,'browser-native',summary,verify)
    write(folder,'training-arena-mirror',{...summary,rows:mirrors},verify)
  }
  console.log(key,rows.length,rows.reduce((n,t)=>n+t.orders,0))
  return summary
}
if(import.meta.main)await exercise({verify:process.argv.includes('--verify'),browser:!process.argv.includes('--native')})
