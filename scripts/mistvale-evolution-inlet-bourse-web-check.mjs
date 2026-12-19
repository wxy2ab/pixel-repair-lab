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
import {rounds,windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {path,select} from './mistvale-evolution-inlet-grid-player.mjs'
import {paired} from './mistvale-evolution-inlet-grid-web.mjs'
import {limited,pack,sandbox,save,parse} from './mistvale-evolution-inlet-bourse-web.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',
  ...['inlet-bourse-web','inlet-grid-web-browser','inlet-grid-player','inlet-grid-view',
    'cairn-port-browser','cairn-port-public','delta-parity','bay-port-browser'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const matrix='16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da'
const index=194
function stage(){
  const stamp=get(paired,'batch-'+index),where=join(paired,String(index),stamp.key)
  const p=get(where,'plan'),positions=get(where,'positions'),summary=get(where,'summary')
  assert.deepEqual([digest(p),digest(summary),digest(positions),p.index,p.split],
    [stamp.key,stamp.chain,summary.positions,index,'search'])
  const grid=p.grid,dir=join(paired,'../../grid',matrix,String(index),grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows')
  assert.deepEqual([digest(plan),digest(rows),plan.config.split,plan.index,rows.length],
    [grid,p.stamp.hash,'search',index,108])
  return {plan,dir,grid,stamp,rows,positions,parent:p.parent}
}

export function pick(candidates){
  const chosen=[]
  const take=(test,mandatory=true)=>{
    if(chosen.some(test))return
    const row=candidates.find(test)
    if(mandatory)assert.ok(row,'Missing sealed decision path')
    if(row)chosen.push(row)
  }
  // Prefer examples where the installed kernel must behave differently.
  // The candidate list is in sealed map order and contains no results.
  const early=t=>['caravan','foundry'].includes(t.arm)
  const late=t=>['guild','line'].includes(t.arm)
  take(t=>early(t)&&t.previous!==t.arm,false)
  take(early)
  take(t=>late(t)&&t.previous!==t.arm,false)
  take(late,false)
  // A learned guild head can be unreachable if investment always claims
  // its entire slot bucket. Exercise the actual turn-five fallback then.
  if(!chosen.some(late)){
    const fallback=t=>limited.includes(t.group)&&t.arm==='base'&&t.enlist
    take(t=>fallback(t)&&t.previous!==t.arm,false)
    take(fallback)
  }
  for(const g of limited){
    if(chosen.some(t=>t.group===g))continue
    take(t=>t.group===g&&t.previous!==t.arm,false)
    take(t=>t.group===g)
  }
  take(t=>t.group==='eliminate/open/4')
  assert.ok(chosen.some(t=>t.previous!==t.arm))
  return chosen
}
export function fixtures(bundle){
  const {weights,original}=bundle,s=stage(),model=weights.grid
  const candidates=s.rows.map(({group,i,seat},j)=>{
    const p=s.positions[j]
    assert.deepEqual([p.i,p.seat],[i,seat])
    const arm=path(model,group,p.windows),previous=path(original.grid,group,p.windows)
    if(!limited.includes(group))assert.equal(arm,previous)
    return {i,seat,group,j,arm,previous,enlist:!!p.windows.enlist}
  })
  const games=pick(candidates).map(({i,seat,group,j,arm,previous})=>{
    const {windows}=s.positions[j],row=s.rows[j],map=s.plan.maps.find(m=>m.i===i)
    const item=s.plan.tasks[j].items.find(t=>t.arm===arm)
    const key=item.link?s.plan.stamp.key:s.grid
    const folder=item.link?join(paired,'../../resume',s.parent,String(index),key):s.dir
    const {one,link,receipt}=verified(folder,key,map,item.from==='base'?null:seat,item.from),d=one.data
    assert.deepEqual([link,d.combat,d.repairs,receipt.hash,receipt.n,terminal(d,seat)],
      [row.links[arm],row.combat,[],d.hash,d.trace.length,row.results[arm]])
    let selected
    const routing=[]
    for(const w of windowFor(group)){
      if((w==='enlist'&&selected!=='base')||(w==='pursue'&&selected!=='raid'))break
      if(!windows[w])break
      const {offset,x,prefix}=windows[w]
      assert.deepEqual([d.trace[offset].slice(0,2),digest(d.trace.slice(0,offset))],[[seat,rounds[w]],prefix])
      selected=select(model,group,w,x)
      routing.push({offset,value:{stage:'routing',window:w,arm:selected,round:rounds[w],x}})
    }
    assert.equal(selected,arm)
    const observations=[...routing,...one.observations].sort((a,b)=>a.offset-b.offset)
    return {index,map,seat,group,previous,arm,key,link,routing,game:{...one,observations}}
  })
  const arms={}
  for(const t of candidates)if(limited.includes(t.group))arms[t.arm]=(arms[t.arm]??0)+1
  assert.ok(games.some(t=>t.routing.some(r=>r.value.window==='enlist')))
  return {games,stamp:s.stamp,grid:s.grid,arms}
}
export async function check(model,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const bundle=await pack(model,verify)
  const {folder,receipt,key}=bundle
  const {games,stamp,grid,arms}=fixtures(bundle)
  const {compare}=await import('./mistvale-evolution-inlet-grid-web-browser.mjs')
  const js=readFileSync(join(folder,'bourse.js'),'utf8')
  const api=sandbox(js),M=native()
  api.install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),receipt.hash)
  const terrain=installDelta(M),cleanup=[],requests=[],rows=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())})
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-grid-model"]').getAttribute('content'),receipt.hash)
    assert.equal(await page.locator('meta[name="mistvale-bourse-origin"]').getAttribute('content'),model)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const sample of games){
      const row=await compare(tabs,M,terrain,sample,api)
      assert.ok(row.commands>0&&row.neutral.matched===row.commands&&row.native.matched===row.commands)
      rows.push({...row,group:sample.group,previous:sample.previous})
      console.log(row.i,row.seat,sample.group,sample.previous,row.arm,row.commands,row.native.exact,row.neutral.exact)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const commands=rows.reduce((n,t)=>n+t.commands,0)
  const proof={revision,bundle:key,model,stamp,grid,index,arms,split:'search',commands,requests:0,promotion:false,
    protocol:'Training parity only. Installed Grid with six Bourse limited groups. Recomputed public routes and complete own decisions against pinned traces, both native and neutral layouts. Remnants are replayed by the engine.',rows}
  const hash=digest([revision,key,stamp,grid])
  save(folder,'browser-'+hash+'.json',JSON.stringify(proof,null,2)+'\n',verify)
  console.log(folder,hash,commands)
  return proof
}
if(import.meta.main){
  const {model,verify}=parse()
  await check(model,verify)
}
