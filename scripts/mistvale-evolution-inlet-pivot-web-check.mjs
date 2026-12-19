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
import {chooseOpen,chooseDraft} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {pack,sandbox} from './mistvale-evolution-inlet-pivot-web.mjs'
import {expected} from './mistvale-evolution-inlet-pivot-web-origin.mjs'

const source='51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05'
const dir=join(home,'pivot-data',source)
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs',...['grid-web-browser','grid-player','pivot-web','pivot-view','pivot-policy']
  .map(k=>'./mistvale-evolution-inlet-'+k+'.mjs')].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))

export function choose(model,t){
  const {rule,race,invest,enlist}=t
  const start=chooseOpen(model,rule,race,invest)
  const draft=start==='base'&&!!model.draft&&!!enlist
  const arm=draft?chooseDraft(model,rule,race,invest,enlist):start
  return {arm,start,draft}
}
export function routes(model){
  const p=get(dir,'plan'),seal=get(dir,'summary')
  assert.deepEqual([p.split,digest(p),p.revision,seal.pages.length],['search',seal.plan,source,27])
  return seal.pages.flatMap((key,n)=>{
    const name='batch-'+(184+n),page=get(dir,name)
    assert.deepEqual([digest(page),page.hash,page.index,page.grid,page.paired,page.rows.length],
      [key,digest(page.rows),184+n,get(grid,name),get(paired,name),72])
    return page.rows.map(t=>{
      const {index,i,seat,rule,race,invest}=t
      assert.ok(index===page.index&&invest.round===1)
      const q=choose(model,t)
      return {index,i,seat,group:rule+'/limited/'+invest.players,race,...q,actions:t.results[q.arm].actions}
    })
  })
}
export function pick(rows){
  // Cover both decision windows whenever the frozen model enters them.
  const cases=[]
  for(const arm of ['guild','line','base','caravan','foundry']){
    const t=rows.filter(t=>t.arm===arm&&(arm!=='base'||t.draft)).sort((a,b)=>a.actions-b.actions)[0]
    if(t)cases.push(t)
  }
  assert.ok(cases.some(t=>t.draft),'No fifth-round coverage')
  return cases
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
    const t=get(dir,'batch-'+index).rows.find(t=>t.i===i&&t.seat===seat)
    assert.deepEqual([t.invest,t.enlist?.x??null,t.terrain,t.race,group],
      [windows.invest.x,windows.enlist?.x??null,map.terrain,map.config.races[seat],row.group])
    route('invest',row.start)
    if(row.draft)route('enlist',arm)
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
export function fixtures(bundle){
  const rows=routes(bundle.weights.pivot)
  assert.deepEqual(rows.filter(t=>t.index>204).map(({i,seat,arm})=>({i,seat,arm})),expected())
  const previous=stage(184)
  const [control]=previous.rows.flatMap(({i,seat,group,results},j)=>{
    if(limited.includes(group))return []
    const arm=path(bundle.original.grid,group,previous.positions[j].windows)
    return [{index:184,i,seat,arm,actions:results[arm].actions}]
  }).sort((a,b)=>a.actions-b.actions)
  const games=[...pick(rows),control].map(t=>sample(bundle,t))
  const counts=Object.fromEntries([...Map.groupBy(rows,t=>t.arm)].map(([k,v])=>[k,v.length]))
  return {games,routes:digest(rows),counts,decisions:rows.filter(t=>t.draft).length}
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const bundle=await pack(verify),{folder,receipt,key}=bundle
  const {games,...stats}=fixtures(bundle)
  const {compare}=await import('./mistvale-evolution-inlet-grid-web-browser.mjs')
  const api=sandbox(readFileSync(join(folder,'pivot.js'),'utf8')),M=native()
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
    assert.equal(await page.locator('meta[name="mistvale-pivot-origin"]').getAttribute('content'),receipt.limited.hash)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const t of games){
      const row=await compare(tabs,M,terrain,t,api)
      assert.ok(row.commands>0&&row.native.matched===row.commands&&row.neutral.matched===row.commands)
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
    protocol:'Only public frames given to the installed offline player, commands and routing checked against original search records. Other seats and remnants replayed by engine.',rows}
  const hash=digest([revision,key,source,stats.routes])
  save(folder,'browser-'+hash+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,hash,commands)
  return report
}
if(import.meta.main)await check(cli())
