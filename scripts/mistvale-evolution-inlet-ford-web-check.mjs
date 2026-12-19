// One offline Chromium session. Only the current seat's public packet is
// supplied to the tab. Its future, RNG, outcome and orders stay outside.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {packet} from './mistvale-evolution-cairn-port-browser.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,save} from './mistvale-evolution-inlet-purse-web.mjs'
import {pack} from './mistvale-evolution-inlet-ford-web.mjs'
import {seal,panel,stratify,fixture,outside} from './mistvale-evolution-inlet-ford-web-fixtures.mjs'
import {root,panel as features} from './mistvale-evolution-inlet-ford-fit.mjs'
import {pick} from './mistvale-evolution-inlet-ford-policy.mjs'
const eq=assert.deepEqual
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs','./mistvale-evolution-inlet-ford-web-fixtures.mjs',
  './mistvale-evolution-cairn-port-browser.mjs'].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))

export function inputs(weights){
  const plan=get(root,'plan'),ticket=get(root,'ticket')
  eq([plan.split,digest(plan),digest(weights),plan.deploy],['search',ticket.plan,ticket.deploy,'moveTuned'])
  const train=features(1,18),cal=features(19,24)
  eq([digest(train),digest(cal)],[plan.history,plan.calibration])
  return [...train,...cal].map(({i,seat,x,z})=>({i,seat,x,z,arm:pick(weights,x,z)}))
}
function host(){
  if(navigator.onLine||typeof process!=='undefined'||typeof require!=='undefined')throw Error('Expected offline game')
  const M=globalThis.MV,model={...M.v1313Model,memory:{}}
  const original={scenarioMap:M.scenarioMap,moves:M.moves,wildAt:M.wildAt,wildUnits:M.wildUnits,v1312Turn:M.v1312Turn}
  let frame,memory,starts=0
  M.v1312Turn=(v,m,...args)=>{
    if(!m.memory||memory&&memory!==m.memory)throw Error('V13.12 memory changed')
    starts++;memory=m.memory
    return original.v1312Turn(v,m,...args)
  }
  M.scenarioMap=s=>s.ffaId?frame.layout:original.scenarioMap(s)
  M.wildUnits=()=>frame.guards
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
    const action=t.next(v),votes=t.sentryVote.filter(q=>q.stage==='ford')
    if(before.some((f,i)=>M[keys[i]]!==f))throw Error('A decision left its mask active')
    return JSON.stringify({route:t.route,action,starts,votes,changes:t.sentryChange})
  }
}
function equalVote(actual,expected){
  // Only allow final-bit variation in unrounded browser combat estimates.
  // All 64 rounded reachable features and all commands must be identical.
  eq(actual.length,expected.length)
  for(const [i,t] of actual.entries()){
    const {x,...other}=t,{x:ref,...fixed}=expected[i]
    eq(other,fixed);eq(Object.keys(x).sort(),Object.keys(ref).sort())
    for(const [k,value] of Object.entries(x)){
      if(typeof value==='number')assert.ok(Number.isFinite(ref[k])&&Math.abs(value-ref[k])<=1e-12)
      else eq(value,ref[k])
    }
  }
}
async function replay(page,M,terrain,sample){
  const {map,i,seat,n,event,at,hit,arm,from,data,link}=sample
  const g=open(map.config),log=[]
  let runner,seen=0,modified=0,starts=0
  const end=hit??at
  const through=end!==null?data.trace[end][1]:n?Infinity:2
  try{
    runner=await page.evaluateHandle(host)
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    for(const [j,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(r>through)break
      if(k===seat&&g.s.units.some(u=>!u.side&&u.type==='leader')){
        const v=g.view()
        v.config.seed=0
        const frame=packet(M,terrain,v,seat)[1]
        const t=JSON.parse(await runner.evaluate((fn,input)=>fn(input),JSON.stringify(frame)))
        eq(t.route,at!==null&&j>=at?arm:null,'Decision timing '+i+'/'+seat+' at '+j)
        eq(t.action,a,'Command mismatch '+i+'/'+seat+' at '+j)
        equalVote(t.votes,j===at?[event]:[])
        if(t.votes.length)seen++
        if(t.changes.length){
          if(!modified)eq(j,hit)
          assert.ok(t.changes.some(q=>digest(q.action)===digest(a)))
          modified++
        }
        starts=t.starts
        log.push([j,r,t.action])
      }
      assert.ok(g.act(a))
    }
    assert.ok(log.length)
    eq(seen,+!!event)
    eq(modified>0,hit!==null)
    if(!n||!event||arm==='base')eq(starts,new Set(log.map(t=>t[1])).size)
    if(!event&&n)eq(g.result(),data.result)
    return {i,seat,n,arm,from,at,hit,starts,modified,link,trace:data.hash,fog:map.config.fog,players:map.players,
      through:log.at(-1)[1],flags:event?.x.flags??null,seen,fields:event?digest(event.z):null,
      commands:log.length,exact:digest(log)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(fn=>fn(null));await runner.dispose()}
  }
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,folder,receipt,weights}=await pack(verify)
  const archived=inputs(weights),all=panel(),cases=stratify(all)
  const M=native(),undo=installKnownForts(M),terrain=installDelta(M),cleanup=[],requests=[],matches=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000);page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,typeof MistvaleGrid,typeof MistvaleShoal,
      typeof MistvaleFord?.driver,typeof MV.v1311Exchange,MV.v1313Model.version]),
      [false,false,'undefined','undefined','function','function','Inlet Ford trial'])
    eq(await page.locator('meta[name="mistvale-ford-model"]').getAttribute('content'),receipt.hash)
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    eq(await page.evaluate(xs=>xs.map(t=>MistvaleFord.decide(t.x,t.z)),archived.map(({x,z})=>({x,z}))),archived.map(t=>t.arm))
    // The same frozen public choice must run through the actual branch.
    // Add an early distinct example for routes not represented by strata.
    const mask=protectedView(M)
    let games=[]
    try{
      games=cases.map(t=>fixture(M,mask,weights,t))
      const chosen=new Set(games.filter(t=>t.hit!==null).map(t=>t.arm))
      for(const arm of ['early','paired','focus']){
        if(chosen.has(arm))continue
        const ids=new Set(archived.filter(r=>r.arm===arm).map(t=>t.i+'/'+t.seat))
        const q=all.filter(t=>ids.has(t.row.i+'/'+t.row.seat)&&t.row.first[arm])
          .sort((a,b)=>a.row.first[arm].offset-b.row.first[arm].offset)[0]
        if(q)games.push(fixture(M,mask,weights,q))
      }
    }finally{mask.close()}
    games.push(outside())
    for(const t of games){
      const ref=archived.find(r=>r.i===t.i&&r.seat===t.seat)
      if(ref)eq([t.event?.x??null,t.event?.z??null,t.arm],[ref.x,ref.z,ref.arm])
      const r=await replay(page,M,terrain,t)
      matches.push(r)
      console.log(r.i,r.seat,r.players,r.flags,r.arm,r.at,r.hit,r.modified,r.commands)
    }
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close();undo()
    for(const close of cleanup)await close()
  }
  eq(requests,[])
  const report={revision,bundle:key,split:'search',promotion:false,requests:0,matched:archived.length,
    choices:Object.fromEntries([...Map.groupBy(archived,t=>t.arm)].map(([k,g])=>[k,g.length])),
    seal,commands:matches.reduce((s,r)=>s+r.commands,0),matches}
  save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,report.commands,digest(report))
  return report
}
if(import.meta.main)await check(cli())
