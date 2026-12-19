// Independent protocol audit. Only training fixtures are used. The new
// two-sided games do not replace their historical controls or score rows.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {offline} from '../tests/mistvale-browser.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {checksum} from './mistvale-evolution-ledger-port-bundle.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {file,home as bay,openDriver} from './mistvale-evolution-bay-port-core.mjs'
import {direct} from './mistvale-evolution-bay-policy.mjs'
import {fixtures} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'

const home=join(root,'training/mistvale/evolution/delta-parity')
const pack='1b8cded8ca7bfe07217a854261193f50a4b288b30d660656fdbc7531a36443e4',folder=join(bay,pack)
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  'mistvale-free-for-all.mjs',...['delta-parity','bay-port-browser','bay-port-core','bay-policy','known-forts',
    'adaptive-driver','beacon-orders','sentinel-browser'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const plain=x=>JSON.parse(JSON.stringify(x))

function policy(seat,sample){
  if(seat!==sample.seat)return null
  return {kind:'bay-1',round:sample.round,
    model:{arms:[sample.name],keys:[],means:[],inverse:[],bias:[1],floor:0}}
}
function controller(M,host,weights,seat,sample,repair){
  const select=shared(weights.shared),model={weights:empty(),memory:{}}
  const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify:()=>{}}
  const spec={intent:weights.intent,policy:policy(seat,sample)}
  const driver=openDriver(M,ctx,spec,()=>{},direct)
  return host.wrap(checked(M,ctx,driver,repair))
}
export function setup(){
  const receipt=get(folder,'manifest'),{intent,shared,...rest}=get(folder,'weights')
  assert.equal(digest(receipt),pack)
  assert.equal(digest(intent),receipt.intent)
  assert.equal(digest(shared),receipt.shared)
  assert.equal(digest(rest.policy),receipt.policy)
  assert.equal(checksum(readFileSync(join(folder,file),'utf8')),receipt.html)
  const weights={intent,shared}
  const all=fixtures(weights)
  const tests=[all.find(t=>t.map.i===1566),all.find(t=>t.map.i===1591&&t.name==='cross'&&t.round===4),
    all.find(t=>t.map.i===1562)]
  const plan={revision,pack,provenance:'search only',promotion:false,
    protocol:'Both sides share neutral unknown tiles and independent projected movement. Native legal actions.',
    samples:tests.map(({map,seat,name,round,link})=>({i:map.i,seat,name,round,link}))}
  return {weights,tests,plan,receipt}
}

// Teacher-forced positions from the original game. These probes do not
// claim the revised game ever reached the later position.
export function probes(M,weights,sample){
  const g=open(sample.map.config),rows=[],changes=[]
  const host=installDelta(M,e=>changes.push(e))
  let turn,round
  try{
    const start=controller(M,host,weights,sample.seat,sample,()=>assert.fail('Unexpected repair'))
    for(const [at,[seat,r,a]] of sample.game.data.trace.entries()){
      if(at>1204)break
      assert.deepEqual([seat,r],[g.side,g.s.round])
      if(seat===sample.seat){
        const v=g.view()
        v.config.seed=0
        changes.length=0
        if(r!==round){round=r;turn=start(v)}
        const action=turn.next(v)
        if(at===948||at===1204)rows.push({at,round,archived:a,delta:action,projections:changes.slice()})
        if(at<948)assert.deepEqual(action,a)
      }
      assert.ok(g.act(a))
    }
    assert.equal(rows[0].archived.id,34)
    assert.deepEqual(rows[0].delta,{kind:'order',id:39,order:'ward'})
    assert.deepEqual(rows[0].projections.map(t=>t.id),[26,31])
    assert.ok(rows[0].projections.every(t=>t.count>0))
    assert.deepEqual(rows[1].delta,{kind:'move',id:48,x:34,y:18,z:0})
    return rows
  }finally{host.close();g.dispose()}
}
// Executed in an offline tab. The only authoritative geography received
// in fog is visible ground. Hidden blockers may affect the legal menu;
// the observer sees coordinates, cost and path, never their causes.
function browser(policies){
  if(navigator.onLine)throw Error('Expected an offline game')
  const M=globalThis.MV
  const original={scenarioMap:M.scenarioMap,moves:M.moves,wildUnits:M.wildUnits,wildAt:M.wildAt}
  const campaign=M.v1313Model.weights.campaign
  const models=policies.map(policy=>({memory:{},weights:{...M.v1313Model.weights,
    campaign:{...campaign,bay:{...campaign.bay,policy}}}}))
  let frame
  M.scenarioMap=s=>s.ffaId?frame.layout:original.scenarioMap(s)
  M.moves=(s,id,avoid,...args)=>{
    if(s.side||s.config!==frame.v.config)return original.moves(s,id,avoid,...args)
    const routes=frame.routes[id]??[]
    return avoid?routes.filter((_,j)=>!frame.excluded[id]?.includes(j)):routes
  }
  M.wildUnits=()=>frame.guards
  M.wildAt=(s,p)=>frame.guards.find(g=>!M.distance(g,p))
  const projections=[]
  const host=globalThis.deltaForAudit(M,e=>projections.push(e))
  return data=>{
    if(!data){host.close();Object.assign(M,original);return}
    frame=JSON.parse(data)
    const {v}=frame
    if(v.config.seed||v.seed||'rng' in v||v.side)throw Error('Invalid public state')
    projections.length=0
    const result=host.run(v,()=>M.v1313Turn(v,models[v.seat],true).next(v))
    return JSON.stringify({action:result,projections})
  }
}
function packet(M,host,v){
  const board=host.publicBoard(v)
  const routes={},excluded={}
  for(const u of v.units){
    if(u.side||!u.mp||u.acted||u.guard||u.hp<=0)continue
    const raw=M.moves(v,u.id,false),ok=M.moves(v,u.id,true)
    const key=p=>p.x+'/'+p.y+'/'+(p.z??0)
    const safe=new Set(ok.map(key))
    const dropped=[]
    for(const [j,p] of raw.entries())if(!safe.has(key(p)))dropped.push(j)
    if(dropped.length)excluded[u.id]=dropped
    assert.equal(ok.length,raw.length-dropped.length)
    routes[u.id]=raw
  }
  return publicOnly({...board,v:{...v,seed:0,config:{...v.config,seed:0}},routes,excluded})
}
async function replay(page,M,sample,game){
  const g=open(sample.map.config),host=installDelta(M),commands=[]
  const runner=await page.evaluateHandle(browser,sample.map.config.races.map((_,k)=>policy(k,sample)))
  const projected=Map.groupBy(game.projections,t=>t.offset)
  let remnant=0
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),game.terrain)
    assert.equal(traceHash(game.trace),game.hash)
    for(const [offset,[seat,round,a]] of game.trace.entries()){
      assert.deepEqual([seat,round],[g.side,g.s.round])
      if(g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const json=JSON.stringify(packet(M,host,v))
        const order=JSON.parse(await runner.evaluate((next,packet)=>next(packet),json))
        const where='map '+game.i+' offset '+offset+' seat '+seat+' round '+round
        assert.deepEqual(order.action,a,where)
        assert.deepEqual(order.projections.map(t=>({...t,offset})),projected.get(offset)??[],where)
        commands.push([offset,order.action])
      }else remnant++
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),game.result)
    assert.equal(commands.length+remnant,game.trace.length)
    return {i:game.i,hash:game.hash,total:game.trace.length,decisions:commands.length,
      remnant,commands:digest(commands),projections:game.projections.length,
      beforeTurns:game.menus.length,menus:game.menus.reduce((s,x)=>s+x.menus,0),
      positions:game.menus.reduce((s,x)=>s+x.positions,0),changedAt:game.changedAt}
  }finally{
    host.close()
    g.dispose()
    await runner.evaluate(run=>run(null))
    await runner.dispose()
  }
}
export async function audit(verify=false){
  const {weights,tests,plan,receipt}=setup()
  const key=digest(plan),dir=join(home,key)
  const M=native(),undo=installKnownForts(M),cleanup=[],rows=[],requests=[]
  try{
    write(dir,'plan',plan,verify)
    const decisions=probes(M,weights,tests[0])
    write(dir,'historical-probes',decisions,verify)
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    await page.addScriptTag({content:'globalThis.deltaForAudit='+installDelta.toString()})
    for(const t of tests){
      const game=fresh(M,weights,t)
      write(dir,'game-'+game.i,plain(game),verify)
      const row=await replay(page,M,t,game)
      rows.push(row)
      console.log(row)
    }
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    assert.deepEqual(requests,[])
    const summary={key,probes:digest(decisions),rows,requests:0,promotion:false}
    write(dir,'summary',summary,verify)
    console.log(dir)
    return summary
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
}
if(import.meta.main)await audit(process.argv.includes('--verify'))
function checkMenus(M,host,v){
  const ids=v.units.filter(t=>!t.side&&t.hp>0&&!t.guard&&t.mp&&!t.acted).map(t=>t.id)
  const read=()=>ids.map(id=>[id,M.moves(v,id,false),M.moves(v,id,true)])
  const before=read(),reference=M.mapOf(v)
  const test=host.run(v,()=>{
    const map=M.mapOf(v)
    if(v.fog){
      assert.notEqual(map,reference)
      for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
        if(!M.explored(v,{x,y,z:0}))assert.equal(map.tiles[y][x],'.')
      }
    }
    return read()
  })
  assert.deepEqual(test,before)
  assert.equal(M.mapOf(v),reference)
  return {menus:ids.length*2,positions:before.reduce((n,[,a,b])=>n+a.length+b.length,0)}
}
export function fresh(M,weights,sample){
  const {map}=sample,g=open(map.config),trace=[],repairs=[],projections=[],menus=[]
  const host=installDelta(M,e=>projections.push({...e,offset:trace.length}))
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(g.view()).tiles),map.terrain)
    const observe=g.view
    g.view=()=>{const v=observe();v.config.seed=0;return v}
    const players=map.config.races.map((_,k)=>controller(M,host,weights,k,sample,
      e=>repairs.push({...e,seat:k,offset:trace.length})))
    const result=play(g,players,(v,k)=>{
      menus.push({seat:k,round:v.round,...checkMenus(M,host,v)})
    },(v,k,a)=>trace.push([k,v.round,a]))
    assert.deepEqual(repairs,[])
    assert.equal(new Set(menus.map(m=>m.seat)).size,players.length)
    assert.equal(digest(M.mapOf(g.view()).tiles),map.terrain)
    const hash=traceHash(trace)
    const changedAt=trace.findIndex((e,i)=>digest(e)!==digest(sample.game.data.trace[i]??null))
    return {i:map.i,name:sample.name,seat:sample.seat,combat,terrain:map.terrain,hash,result,trace,
      repairs,menus,projections,changedAt}
  }finally{host.close();g.dispose()}
}
