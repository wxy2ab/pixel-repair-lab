// Additive audit for the original Supply single-file trial. Never rebuild
// or overwrite the signed browser evidence for the earlier two-seat games.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {digest,get,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {compare} from './mistvale-evolution-inlet-grid-web-browser.mjs'
import {pack,sandbox} from './mistvale-evolution-inlet-supply-web.mjs'
import {routes} from './mistvale-evolution-inlet-supply-web-check.mjs'

const pinned='e627247ee4945494de8a1c5bee30a04763d273e009e9625f6226a4c87444b0fa'
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs',...['grid-web-browser','grid-snap','supply-web-check']
  .map(k=>'./mistvale-evolution-inlet-'+k+'.mjs')].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))

function stage(index){
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows')
  assert.deepEqual([digest(plan),digest(rows),plan.index,plan.config.split],
    [stamp.grid,stamp.hash,index,'search'])
  return {dir,plan,rows,grid:stamp.grid}
}
export function select(rows){
  // Choose by coverage and archived command count, with no ranking by outcome.
  const best=new Map(),cache=new Map()
  for(const t of rows){
    const {index,i,seat,input,arm}=t,{players,fog}=input.invest
    if(![3,4].includes(players)||!fog||arm==='base')continue
    const {clear,bodies,failed}=input.offers[arm].metrics
    if(!clear||!bodies||failed)continue
    if(!cache.has(index))cache.set(index,stage(index))
    const s=cache.get(index),j=s.rows.findIndex(r=>r.i===i&&r.seat===seat)
    const row=s.rows[j]
    assert.deepEqual([row.group,row.players],[t.group,players])
    const n=row.results[arm].actions
    if(!best.has(players)||best.get(players).n>n)best.set(players,{t,s,j,n})
  }
  assert.equal(best.size,2)
  return [3,4].map(k=>best.get(k))
}
function sample({t,s,j,n}){
  const {i,index,seat,arm,group,offset,prefix,input:{offers,invest}}=t
  const map=s.plan.maps.find(m=>m.i===i),r=s.rows[j],target=s.plan.tasks[j]
  assert.deepEqual([map.terrain,map.players,map.config.sides,target.i,target.seat],
    [t.terrain,invest.players,invest.players,i,seat])
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.config.fog!=='off')
  const key=target.items.find(q=>q.arm===arm).link?s.plan.stamp.key:s.grid
  const {one,link,receipt}=artifact(s,j,arm),d=one.data
  assert.deepEqual([link,d.combat,d.repairs,receipt.hash,receipt.n,terminal(d,seat)],
    [r.links[arm],r.combat,[],d.hash,n,r.results[arm]])
  assert.equal(digest(d.trace.slice(0,offset)),prefix)
  const orders=offers[arm].orders
  assert.deepEqual(d.trace.slice(offset,offset+orders.length),orders.map(a=>[seat,5,a]))
  assert.equal(orders[0].kind,'move')
  assert.ok(orders.some(a=>a.kind===(arm==='guild'?'hireHero':'recruit')))
  const routing=[{offset,value:{stage:'routing',round:5,arm,offers,window:'enlist'}}]
  const observations=[...routing,...one.observations].sort((a,b)=>a.offset-b.offset)
  return {map,seat,key,link,index,routing,arm,group,orders,game:{...one,observations}}
}
export async function fixtures(){
  const bundle=await pack(true)
  assert.equal(bundle.key,pinned)
  const api=sandbox(readFileSync(join(bundle.folder,'supply.js'),'utf8'))
  const games=select(routes(bundle.weights.supply,api)).map(sample)
  return {api,bundle,games}
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {api,bundle:{folder,receipt},games}=await fixtures()
  const M=native()
  api.install(M)
  const terrain=installDelta(M),cleanup=[],requests=[],rows=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine||MV.qTrial===1313),false)
    assert.equal(await page.locator('meta[name="mistvale-grid-model"]').getAttribute('content'),receipt.hash)
    assert.equal(await page.locator('meta[name="mistvale-supply-origin"]').getAttribute('content'),receipt.limited.hash)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const t of games){
      const row=await compare(tabs,M,terrain,t,api)
      assert.ok(row.commands>0&&row.native.exact===row.commands&&row.neutral.exact===row.commands)
      rows.push({...row,group:t.group,purchases:t.orders,allCommands:t.game.data.trace.length})
      console.log(t.map.i,t.seat,t.group,t.arm,row.commands,row.native.exact,row.neutral.exact)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const commands=rows.reduce((n,r)=>n+r.commands,0)
  const report={revision,bundle:pinned,split:'search',promotion:false,requests:0,commands,
    protocol:'One short fog game per player count with a rampart move and a purchase. Only public frames given to the offline player. Other seats and remnants replayed by engine.',rows}
  const hash=digest([revision,pinned,rows.map(r=>r.link)])
  save(folder,'multiplayer-'+hash+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,hash,commands)
  return report
}
if(import.meta.main)await check(cli())
