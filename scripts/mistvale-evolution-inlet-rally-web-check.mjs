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
import {variants} from './mistvale-evolution-inlet-rally-policy.mjs'
import {series,pack,sandbox,home,cli} from './mistvale-evolution-inlet-rally-web.mjs'
import {compare} from './mistvale-evolution-inlet-grid-web-browser.mjs'
const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',
  ...['inlet-rally-web','inlet-grid-web-browser','inlet-rally-policy','cairn-port-browser','cairn-port-public',
    'delta-parity','bay-port-browser','tideline-base','estuary-series','cairn-arena'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const gap=join(home,'../inlet/gap','3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02')
const root=join(home,'../inlet/rally',series)
// Fixed samples. Two genuine formations, once in the open and once in
// full fog. A no-intervention seat checks the exact V13.12 fallback.
const cases=[[15,432012,0,'off'],[9,432006,1,'partial'],[3,432004,0,'all']]
export function fixtures(){
  const plan=get(root,'plan'),key=digest(plan)
  assert.deepEqual([plan.revision,plan.source,plan.variants,plan.split],[series,digest(get(gap,'plan')),variants,'search'])
  const stamps=new Map()
  let chain=key
  for(const [j,n] of plan.order.entries()){
    const page=get(root,'page-'+(j+1)),rows=get(join(root,String(n)),'records')
    const stamp=get(gap,'map-'+n)
    assert.deepEqual([page.chain,page.n,page.hash,page.i,rows.n,rows.stamp],
      [chain,n,digest(rows),stamp.i,n,stamp])
    chain=digest(page)
    stamps.set(n,{stamp,rows:rows.rows})
    if(cases.every(([i])=>stamps.has(i)))break
  }
  const games=cases.map(([n,i,seat,fog])=>{
    const {stamp,rows}=stamps.get(n),src=join(gap,String(i)),p=get(src,'plan'),map=p.map
    const row=rows.find(t=>t.seat===seat)
    assert.deepEqual([stamp.j,p.split,digest(p),p.chain,map.i,map.config.fog,row.i],
      [n-1,'search',stamp.key,stamp.chain,i,fog,i])
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.seats.includes(seat))
    const old=verified(src,stamp.key,map,null,'base')
    const hit=row.first.spread
    assert.equal(!!hit,fog!=='partial')
    const {one,link,receipt}=hit?verified(join(root,String(n)),key,map,seat,'spread'):old
    const {data:d,orders,observations}=one
    assert.deepEqual([d.hash,d.trace.length,link,old.link,d.repairs,terminal(d,seat),d.combat],
      [receipt.hash,receipt.n,row.links.spread,row.links.base,[],row.results.spread,old.one.data.combat])
    if(hit){
      assert.deepEqual(d.trace.slice(0,hit.offset),old.one.data.trace.slice(0,hit.offset))
      assert.equal(orders[seat][0].offset,hit.offset)
      assert.equal(observations[0].value.stage,'formation')
      for(const o of orders[seat]){
        assert.equal(o.why,'spread')
        assert.deepEqual(d.trace[o.offset],[seat,o.round,o.action])
      }
    }else assert.equal(orders[seat].length,0)
    if(i===432012)assert.deepEqual([d.trace.length,hit.offset,row.results.spread.win],[173,166,true])
    return {index:n,map,seat,key:hit?key:stamp.key,link,routing:[],arm:null,game:one,hit:hit??null,
      origin:old.link,win:row.results.spread.win}
  })
  return {key,chain,games}
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,key}=await pack(verify)
  const {games,key:plan,chain}=fixtures()
  const js=readFileSync(join(folder,'rally.js'),'utf8')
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
      const row=await compare(tabs,M,terrain,sample,api)
      assert.ok(row.commands>0&&row.neutral.matched===row.commands&&row.native.matched===row.commands)
      assert.ok(row.standalone===row.commands&&row.neutral.exact===row.commands&&row.native.exact===row.commands)
      const {hit,win,origin}=sample,{data,orders,observations}=sample.game
      rows.push({...row,arm:'spread',hit,win,origin,full:data.trace.length,
        formations:observations.map(({offset,value})=>({offset,round:value.round,affected:value.plan.affected,
          target:value.plan.target,examined:value.plan.examined,shooters:value.plan.shooters})),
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
    protocol:'Frozen Rally spread against V13.12. Full native replay and per-seat recomputation in standalone VM, offline Chromium native and neutral layouts. No future commands supplied. Remnants replayed only.',rows}
  const hash=digest([revision,key,plan,chain,rows.map(t=>t.link)])
  store(folder,'browser-'+hash+'.json',JSON.stringify(proof,null,2)+'\n',verify)
  console.log(folder,hash,commands)
  return proof
}
if(import.meta.main)await check(cli())
