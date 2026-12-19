// Reproduce full training paths on both original and neutralized public
// terrain. Pick short training traces to limit CPU, without looking at wins.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {get,home,paired,grid,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {path,select} from './mistvale-evolution-inlet-grid-player.mjs'
import {windowFor,rounds} from './mistvale-evolution-inlet-grid-view.mjs'
import {limited,cli,save} from './mistvale-evolution-inlet-purse-web.mjs'
import {choose} from './mistvale-evolution-inlet-supply-policy.mjs'
import {pack,sandbox} from './mistvale-evolution-inlet-supply-web.mjs'
import {origin,expected,observations} from './mistvale-evolution-inlet-supply-web-origin.mjs'

const source=origin.series
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs',...['grid-web-browser','grid-player','supply-web','supply-policy','supply-view']
  .map(k=>'./mistvale-evolution-inlet-'+k+'.mjs')].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))

export function routes(model,api){
  const rows=observations().map(t=>{
    const arm=choose(model,t.input)
    assert.equal(api.quote(t.input),arm)
    return {...t,arm}
  })
  assert.deepEqual(rows.map(({i,seat,arm})=>({i,seat,arm})),expected())
  assert.deepEqual(new Set(rows.map(t=>t.group)),new Set(limited))
  return rows
}
function stage(index){
  const name='batch-'+index,seal=get(paired,name),folder=join(paired,String(index),seal.key)
  const pp=get(folder,'plan'),positions=get(folder,'positions'),s=get(folder,'summary')
  const stamp=get(grid,name),original=join(grid,String(index),stamp.grid)
  const plan=get(original,'plan'),rows=get(original,'rows')
  assert.deepEqual([digest(pp),pp.split,pp.stamp,digest(s),digest(positions),digest(plan),plan.config.split,digest(rows)],
    [seal.key,'search',stamp,seal.chain,s.positions,stamp.grid,'search',stamp.hash])
  return {pp,plan,rows,positions,original,stamp}
}
function sample(bundle,row){
  const {index,i,seat,arm}=row,s=stage(index),{plan}=s
  const j=s.rows.findIndex(t=>t.i===i&&t.seat===seat),{group,combat,links,results}=s.rows[j]
  const target=plan.tasks[j],map=plan.maps.find(m=>m.i===i)
  const {windows}=s.positions[j]
  assert.deepEqual([s.positions[j].i,s.positions[j].seat,target.i,target.seat],[i,seat,i,seat])
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
  const previous=path(bundle.original.grid,group,windows)
  const item=target.items.find(t=>t.arm===arm)
  const key=item.link?plan.stamp.key:s.stamp.grid
  const folder=item.link?join(home,'resume',s.pp.parent,String(index),key):s.original
  const {one,link,receipt}=verified(folder,key,map,item.from==='base'?null:seat,item.from)
  const d=one.data
  assert.deepEqual([link,d.combat,d.repairs,receipt.hash,receipt.n,terminal(d,seat)],
    [links[arm],combat,[],d.hash,d.trace.length,results[arm]])
  const routing=[]
  const route=(w,selected)=>{
    const {x,offset,prefix}=windows[w]
    assert.deepEqual([d.trace[offset].slice(0,2),digest(d.trace.slice(0,offset))],[[seat,rounds[w]],prefix])
    routing.push({offset,value:{stage:'routing',window:w,arm:selected,round:rounds[w],x}})
  }
  if(limited.includes(group)){
    const {offset,prefix,input:{invest,enlist,offers,race}}=row
    assert.deepEqual([invest,enlist.x,row.terrain,race,group,offset,prefix],
      [windows.invest.x,windows.enlist.x,map.terrain,map.config.races[seat],row.group,windows.enlist.offset,windows.enlist.prefix])
    assert.deepEqual([d.trace[offset].slice(0,2),digest(d.trace.slice(0,offset))],[[seat,5],prefix])
    routing.push({offset,value:{stage:'routing',round:5,arm,offers,window:'enlist'}})
    if(arm!=='base'){
      const paid=offers[arm].orders
      assert.deepEqual(d.trace.slice(offset,offset+paid.length),paid.map(a=>[seat,5,a]))
    }
  }else{
    assert.equal(arm,previous)
    for(const w of windowFor(group)){
      if(w==='pursue'&&routing.at(-1)?.value.arm!=='raid')break
      route(w,select(bundle.weights.grid,group,w,windows[w].x))
    }
  }
  assert.equal(routing.at(-1).value.arm,arm)
  const observations=[...routing,...one.observations].sort((a,b)=>a.offset-b.offset)
  return {index,map,seat,group,arm,key,link,previous,routing,game:{...one,observations}}
}
export function fixtures(bundle,api){
  const rows=routes(bundle.weights.supply,api),targets=new Map()
  let control
  for(let index=205;index<=210;index++){
    const {rows:table,positions}=stage(index)
    for(const [j,{i,seat,group,results}] of table.entries()){
      if(!limited.includes(group)){
        const arm=path(bundle.original.grid,group,positions[j].windows),actions=results[arm].actions
        if(!control||control.actions>actions)control={index,i,seat,arm,actions}
        continue
      }
      const t=rows.find(t=>t.i===i&&t.seat===seat)
      assert.equal(t.index,index)
      const n=results[t.arm].actions
      if(!targets.has(t.arm)||n<targets.get(t.arm).actions)targets.set(t.arm,{...t,actions:n})
    }
  }
  const games=['base','guild','line'].map(k=>sample(bundle,targets.get(k)))
  games.push(sample(bundle,control))
  const counts=Object.fromEntries([...Map.groupBy(rows,t=>t.arm)].map(([k,v])=>[k,v.length]))
  const inputs=rows.map(t=>t.input),arms=rows.map(t=>t.arm)
  return {games,inputs,arms,observations:digest(inputs),routes:digest(expected()),counts,decisions:rows.length}
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const bundle=await pack(verify),{folder,receipt,key}=bundle
  const {compare}=await import('./mistvale-evolution-inlet-grid-web-browser.mjs')
  const api=sandbox(readFileSync(join(folder,'supply.js'),'utf8')),M=native()
  const {games,inputs,arms,...stats}=fixtures(bundle,api)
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
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.evaluate(()=>MV.qTrial===1313),false)
    assert.equal(await page.locator('meta[name="mistvale-grid-model"]').getAttribute('content'),receipt.hash)
    assert.equal(await page.locator('meta[name="mistvale-supply-origin"]').getAttribute('content'),receipt.limited.hash)
    // Exercise the embedded chooser on all public holdout features without
    // passing an ID, an outcome, a future order or an expected label to the browser.
    const actual=await page.evaluate(raw=>JSON.parse(raw).map(t=>MistvaleSupply.quote(t)),JSON.stringify(inputs))
    assert.deepEqual(actual,arms)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const t of games){
      const row=await compare(tabs,M,terrain,t,api)
      assert.ok(row.commands>0&&row.native.exact===row.commands&&row.neutral.exact===row.commands)
      rows.push({...row,group:t.group,previous:t.previous})
      console.log(t.map.i,t.seat,t.group,t.arm,row.commands,row.native.exact,row.neutral.exact)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const commands=rows.reduce((s,t)=>s+t.commands,0)
  const report={revision,bundle:key,source,split:'search',...stats,commands,promotion:false,requests:0,
    protocol:'Public features for 432 quotes. Only public frames given to the installed offline player, commands and routing checked against original search records. Other seats and remnants replayed by engine.',rows}
  const hash=digest([revision,key,source,stats.routes])
  save(folder,'browser-'+hash+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,hash,commands)
  return report
}
if(import.meta.main)await check(cli())
