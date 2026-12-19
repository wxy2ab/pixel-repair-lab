// Training-only parity check. The live browser receives one legal frame
// at a time. No trajectory, outcome or proposed arm is supplied to it.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {plans} from './mistvale-evolution-inlet-uncovered-team.mjs'
import {series,pack,sandbox,home,menu,cli} from './mistvale-evolution-inlet-team-web.mjs'
import {compare} from './mistvale-evolution-inlet-grid-web-browser.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',
  ...['inlet-team-web','inlet-grid-web-browser','inlet-uncovered-team','cairn-port-browser','cairn-port-public',
    'delta-parity','bay-port-browser','tideline-base','estuary-series','cairn-arena'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const root=join(home,'../inlet/uncovered-team',series)
export function fixtures(){
  const plan=get(root,'plan'),key=digest(plan),page=get(root,'map-1'),chain=digest(page)
  const dir=join(root,'6661'),trial=get(dir,'plan'),{map}=trial
  const rows=page.labels.map(label=>get(dir,label))
  assert.deepEqual([plan.revision,plan.plans,plan.split,trial.split,page.i,map.i,trial.chain],
    [series,plans,'search','search',6661,6661,key])
  assert.deepEqual([page.chain,page.key,page.hash,get(root,'summary')],[key,digest(trial),digest(rows),{chain,n:1}])
  assert.deepEqual(rows.map(t=>[t.arm,t.seat]),Object.keys(plans).flatMap(k=>trial.seats.map(id=>[k,id])))
  assert.deepEqual(page.wins,['team1','team12'])
  assert.equal(page.wins.length,rows.filter(t=>t.after.win).length)
  const [stage]=stages(185,185)
  assert.deepEqual([stage.grid,stage.plan.maps.find(t=>t.i===map.i)],[trial.source,map])
  const old=artifact(stage,stage.rows.findIndex(t=>t.i===map.i),'base')
  const games=page.wins.map(label=>{
    const row=rows.find(t=>t.label===label),{arm,seat}=row
    const code=Number(Object.keys(menu).find(k=>menu[k][0]===arm))
    const {one,link,receipt}=verified(dir,page.key,map,seat,label)
    const {data:d,orders}=one
    assert.deepEqual([d.hash,d.trace.length,link,d.repairs,terminal(d,seat),d.combat,terminal(old.one.data,seat)],
      [receipt.hash,receipt.n,row.link,[],row.after,old.one.data.combat,row.before])
    assert.deepEqual(d.trace.slice(0,row.first),old.one.data.trace.slice(0,row.first))
    assert.notDeepEqual(d.trace[row.first],old.one.data.trace[row.first])
    assert.deepEqual([orders[seat].length,orders[seat][0].offset],[row.orders,row.first])
    for(const o of orders[seat])assert.deepEqual(d.trace[o.offset],[seat,o.round,o.action])
    assert.equal(d.result.winner,seat)
    return {index:map.index,map,seat,key:page.key,link,routing:[],arm:null,game:one,hit:row.first,
      origin:old.link,win:row.after.win,tactic:arm,code}
  })
  assert.deepEqual(games.map(g=>[g.code,g.seat,g.hit,g.game.data.result.rounds]),[[1313,2,326,30],[1314,1,694,31]])
  return {key,chain,games}
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,key}=await pack(verify)
  const {games,key:plan,chain}=fixtures()
  const js=readFileSync(join(folder,'team.js'),'utf8')
  const api=sandbox(js),M=native()
  api.install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),receipt.hash)
  const terrain=installDelta(M),cleanup=[],requests=[],rows=[]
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
      M.qTrial=sample.code
      for(const tab of tabs)await tab.evaluate(id=>{
        MV.qTrial=id
        if(MV['v'+id+'Model']!==MV.v1313Model||MV['v'+id+'Turn']!==MV.v1313Turn)throw Error('Invalid UI binding')
      },sample.code)
      const row=await compare(tabs,M,terrain,sample,api)
      assert.ok(row.commands>0&&row.neutral.matched===row.commands&&row.native.matched===row.commands)
      assert.ok(row.standalone===row.commands&&row.neutral.exact===row.commands&&row.native.exact===row.commands)
      const {hit,win,origin}=sample,{data,orders}=sample.game
      rows.push({...row,arm:sample.tactic,code:sample.code,hit,win,origin,full:data.trace.length,
        rounds:data.result.rounds,losses:data.result.losses[sample.seat],
        changes:orders[sample.seat].map(o=>[o.offset,o.action])})
      console.log(row.i,row.seat,row.fog,row.commands,row.interventions,row.native.exact,row.neutral.exact)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const commands=rows.reduce((n,t)=>n+t.commands,0)
  const proof={revision,bundle:key,plan,chain,split:'search',commands,requests:0,promotion:false,
    protocol:'Frozen focus and paired against V13.12. Full native replay and per-seat recomputation in standalone VM, offline Chromium native and neutral layouts. No future commands supplied. Remnants replayed only.',rows}
  const hash=digest([revision,key,plan,chain,rows.map(t=>t.link)])
  store(folder,'browser-'+hash+'.json',JSON.stringify(proof,null,2)+'\n',verify)
  console.log(folder,hash,commands)
  return proof
}
if(import.meta.main)await check(cli())
