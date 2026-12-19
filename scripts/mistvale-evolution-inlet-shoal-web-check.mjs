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
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,save} from './mistvale-evolution-inlet-purse-web.mjs'
import {pack} from './mistvale-evolution-inlet-shoal-web.mjs'
import {fixtures,force} from './mistvale-evolution-inlet-shoal-web-fixtures.mjs'
const eq=assert.deepEqual
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs','./mistvale-evolution-inlet-shoal-web-fixtures.mjs',
  './mistvale-evolution-cairn-port-browser.mjs'].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))

function host(){
  if(navigator.onLine||typeof process!=='undefined'||typeof require!=='undefined')throw Error('Expected offline game')
  const M=globalThis.MV,model={...M.v1313Model,memory:{}}
  const original={scenarioMap:M.scenarioMap,moves:M.moves,wildAt:M.wildAt,wildUnits:M.wildUnits}
  let frame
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
    const t=await M.v1313Turn(v,model,true,()=>true),action=t.next(v)
    if(before.some((f,i)=>M[keys[i]]!==f))throw Error('A decision left its mask active')
    return JSON.stringify({route:t.route,action,opening:t.sentryVote.filter(q=>q.stage==='routing')})
  }
}
async function replay(page,M,terrain,sample,weights){
  const {category,i,arm,chosen,forced,index,seat,c,map,link,game}=sample
  const g=open(map.config),d=game.data,log=[]
  const set=w=>page.evaluate(p=>Object.assign(MV.v1313Model.weights.campaign,p)&&true,w)
  let runner,orphans=0
  try{
    if(forced){
      const test=structuredClone(weights)
      force(test,category,arm)
      await set(test)
    }
    runner=await page.evaluateHandle(host)
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[d.combat,map.terrain])
    let orphan=false
    for(const [j,[k,r,a]] of d.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      const alive=g.s.units.some(u=>!u.side&&u.type==='leader')
      if(!alive&&!orphan){g.remnantTurns[k]++;orphan=true}
      if(k===seat&&!alive)orphans++
      if(k===seat&&alive){
        const v=g.view()
        v.config.seed=0
        const frame=packet(M,terrain,v,seat)[1]
        const result=JSON.parse(await runner.evaluate((fn,data)=>fn(data),JSON.stringify(frame)))
        eq(result.route,arm,'Route differs '+i+'/'+seat+' at '+j)
        eq(result.action,a,'Command differs '+i+'/'+seat+' at '+j)
        eq(result.opening,log.length?[]:[{stage:'routing',window:'opening',round:1,arm,c}])
        log.push([j,k,r,result.action])
      }
      assert.ok(g.act(a))
      if(k!==g.side||a.kind==='end')orphan=false
    }
    assert.ok(log.length)
    eq(g.result(),d.result)
    return {category,i,arm,chosen,forced,index,seat,link,trace:d.hash,fog:c.fog,n:c.n,commands:log.length,
      through:log.at(-1)[2],orphans,exact:digest(log)}
  }finally{
    g.dispose()
    if(runner){await runner.evaluate(fn=>fn(null));await runner.dispose()}
    if(forced)await set(weights)
  }
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,folder,receipt,weights}=await pack(verify)
  const {cases,choices,inputs}=fixtures(weights)
  const M=native(),undo=installKnownForts(M),terrain=installDelta(M),cleanup=[],requests=[],matches=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000);page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,typeof MistvaleGrid,
      typeof MistvaleShoal?.driver,MV.v1313Model.version]),[false,false,'undefined','function','Inlet Shoal trial'])
    eq(await page.locator('meta[name="mistvale-shoal-model"]').getAttribute('content'),receipt.hash)
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    eq(await page.evaluate(x=>x.map(v=>MistvaleShoal.decide(v)),inputs),choices)
    for(const sample of cases){
      const r=await replay(page,M,terrain,sample,weights)
      matches.push(r)
      console.log(r.category,r.arm,r.i,r.seat,r.commands,r.through,r.forced?'forced':'natural')
    }
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close();undo()
    for(const close of cleanup)await close()
  }
  eq(requests,[])
  const report={revision,bundle:key,split:'search',promotion:false,requests:0,matched:choices.length,
    distribution:Object.fromEntries([...Map.groupBy(choices,x=>x)].map(([a,rs])=>[a,rs.length])),
    natural:matches.filter(t=>!t.forced).length,forced:matches.filter(t=>t.forced).length,
    commands:matches.reduce((s,r)=>s+r.commands,0),matches}
  save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,report.commands,digest(report))
  return report
}
if(import.meta.main)await check(cli())
