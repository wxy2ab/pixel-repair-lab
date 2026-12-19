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
import {paired,stage as training} from './mistvale-evolution-inlet-purse-data.mjs'
import {predict,projected,frozen,terms} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {limited,pack,sandbox,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'

const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',
  ...['inlet-purse-web','inlet-purse-policy','inlet-purse-frozen','inlet-grid-web-browser','inlet-grid-player','inlet-grid-view',
    'cairn-port-browser','cairn-port-public','delta-parity','bay-port-browser'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const matrix='16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da'
const index=199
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
  const take=test=>{
    if(chosen.some(test))return
    const row=candidates.find(t=>test(t)&&t.arm!==t.previous)??candidates.find(test)
    assert.ok(row,'Missing sealed decision path')
    chosen.push(row)
  }
  // Selection uses only the current configuration and routes, no outcomes.
  for(const arm of ['guild','line','foundry','caravan','base'])take(t=>t.actions&&t.arm===arm)
  take(t=>t.actions===1&&t.arm==='base'&&t.previous==='guild')
  for(const g of limited)take(t=>t.group===g)
  take(t=>t.group==='eliminate/open/4')
  return chosen
}
export function fixtures(bundle){
  const {weights,original}=bundle,s=stage(),model=weights.grid,train=training(index)
  const candidates=s.rows.map(({group,i,seat},j)=>{
    const p=s.positions[j],c=train.maps.get(i).config,actions=c.townLimits?.actions??0
    assert.deepEqual([p.i,p.seat],[i,seat])
    const previous=path(original.grid,group,p.windows)
    let arm
    if(limited.includes(group)){
      const {x}=p.windows.invest
      for(const [k,v] of Object.entries(terms(c)))assert.equal(x[k],v,k)
      arm=predict(weights.purse,x,c.victory,c.races[seat])
      assert.equal(arm,projected(weights.purse,c,seat))
    }else{
      arm=path(model,group,p.windows)
      assert.equal(arm,previous)
      assert.equal(projected(weights.purse,c,seat),'grid')
    }
    return {i,seat,group,j,arm,previous,actions}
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
    const {victory,races,townLimits}=map.config
    if(limited.includes(group)){
      const {offset,x,prefix}=windows.invest,race=races[seat]
      assert.deepEqual([d.trace[offset].slice(0,2),digest(d.trace.slice(0,offset))],[[seat,1],prefix])
      selected=arm
      routing.push({offset,value:{stage:'routing',window:'invest',arm,round:1,race,victory,x}})
    }else for(const w of windowFor(group)){
      if((w==='enlist'&&selected!=='base')||(w==='pursue'&&selected!=='raid'))break
      if(!windows[w])break
      const {offset,x,prefix}=windows[w]
      assert.deepEqual([d.trace[offset].slice(0,2),digest(d.trace.slice(0,offset))],[[seat,rounds[w]],prefix])
      selected=select(model,group,w,x)
      routing.push({offset,value:{stage:'routing',window:w,arm:selected,round:rounds[w],x}})
    }
    assert.equal(selected,arm)
    const observations=[...routing,...one.observations].sort((a,b)=>a.offset-b.offset)
    return {index,map,seat,group,previous,arm,key,race:races[seat],actions:townLimits?.actions??0,link,routing,game:{...one,observations}}
  })
  const arms={}
  for(const t of candidates)if(limited.includes(t.group))arms[t.arm]=(arms[t.arm]??0)+1
  const changed=candidates.filter(t=>t.arm!==t.previous).length
  assert.equal(Object.values(arms).reduce((n,t)=>n+t,0),72)
  return {games,stamp:s.stamp,grid:s.grid,arms,changed}
}
export async function check(verify=false){
  const model=frozen
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const bundle=pack(verify)
  const {folder,receipt,key}=bundle
  const {games,stamp,grid,arms,changed}=fixtures(bundle)
  const {compare}=await import('./mistvale-evolution-inlet-grid-web-browser.mjs')
  const js=readFileSync(join(folder,'purse.js'),'utf8')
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
    assert.equal(await page.locator('meta[name="mistvale-purse-origin"]').getAttribute('content'),model)
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const sample of games){
      const row=await compare(tabs,M,terrain,sample,api)
      assert.ok(row.commands>0&&row.neutral.matched===row.commands&&row.native.matched===row.commands)
      rows.push({...row,group:sample.group,quota:sample.actions,race:sample.race,previous:sample.previous})
      console.log(row.i,row.seat,sample.group,sample.previous,row.arm,row.commands,row.native.exact,row.neutral.exact)
    }
    for(const tab of tabs)assert.equal(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    for(const close of cleanup)await close()
  }
  assert.deepEqual(requests,[])
  const commands=rows.reduce((n,t)=>n+t.commands,0)
  const proof={revision,bundle:key,model,stamp,grid,index,arms,changed,split:'search',commands,requests:0,promotion:false,
    protocol:'Training parity only. Installed Grid with Purse #200 limited opening. Rechecked all 72 limited and 36 open training routes. Recomputed public routes and complete own decisions against pinned traces, both native and neutral layouts. Remnants are replayed by the engine.',rows}
  const hash=digest([revision,key,stamp,grid])
  save(folder,'browser-'+hash+'.json',JSON.stringify(proof,null,2)+'\n',verify)
  console.log(folder,hash,commands)
  return proof
}
if(import.meta.main)await check(cli())
