// Only SEARCH fixtures. A browser sees either a single network input
// or a single protected game frame, never expected actions or outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,grid,digest,stage} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {limited,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {compare} from './mistvale-evolution-inlet-grid-web-browser.mjs'
import {pack,sandbox,dir,modelHash} from './mistvale-evolution-inlet-hex-web.mjs'
import {loadPage,samples} from './mistvale-evolution-inlet-hex-choice.mjs'
import {arms,opening,play} from './mistvale-evolution-inlet-hex-net.mjs'

const eq=assert.deepEqual
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs',...['grid-web-browser','grid-snap','hex-net','hex-choice','hex-web','hex-web-policy']
  .map(k=>'./mistvale-evolution-inlet-'+k+'.mjs')].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))
const count=(rows,key)=>Object.fromEntries([...Map.groupBy(rows,key)].map(([k,v])=>[k,v.length]))
const op=a=>a.op??a.kind
export function firstChange(base,actual,seat,window){
  const offset=base.findIndex(([k,r])=>k===seat&&r===window)
  assert.ok(offset>=0)
  eq(actual.findIndex(([k,r])=>k===seat&&r===window),offset)
  if(base===actual)return null
  eq(digest(base.slice(0,offset)),digest(actual.slice(0,offset)))
  for(let j=offset;j<Math.max(base.length,actual.length);j++){
    if(JSON.stringify(base[j])===JSON.stringify(actual[j]))continue
    eq([base[j][0],actual[j][0],base[j][1]],[seat,seat,actual[j][1]])
    return {offset:j,round:actual[j][1],from:op(base[j][2]),to:op(actual[j][2])}
  }
  return null
}
function input(t){
  const {x,board:b}=t
  return {x,board:{...b,values:Buffer.from(b.values.buffer,b.values.byteOffset,b.values.byteLength).toString('base64')}}
}
export function fixtures(bundle,api){
  const raw=get(dir,'hex'),summary=get(dir,'summary'),test=get(dir,'test')
  const data=get(samples,'plan')
  eq([digest(raw),digest(summary),digest(test),data.split,digest(data),data.test],
    [modelHash,'2dcdee977ede65d849081137e57f81d7c6019800fb59352650515acb89fea5fd',summary.test,'search',get(samples,'summary').plan,[205,210]])
  eq(digest(bundle.weights.hex.start),digest(raw.start))
  eq(digest(bundle.weights.hex.draft),digest(raw.draft))
  const chosen=new Map(),rows=[],batches=[]
  for(let index=205;index<=210;index++){
    const src=stage(index),folder=join(grid,String(index),src.stamp.grid)
    const current={grid:src.stamp.grid,dir:folder,plan:get(folder,'plan'),rows:get(folder,'rows')}
    const inputs=[],expected=[]
    let prior,base
    for(const t of loadPage(index)){
      const {i,seat,rule,results,purse,start,draft}=t
      const b=test[rows.length],q=b.predictions[raw.choice.name]
      const j=current.rows.findIndex(r=>r.i===i&&r.seat===seat),r=current.rows[j],map=src.maps.get(i)
      eq([b.index,b.i,b.seat,b.rule,b.purse,b.results,r.results,map.terrain,!!q.draft],
        [index,i,seat,rule,purse,results,results,t.terrain,!!draft])
      const early=opening(raw.choice,q.start,purse)
      const arm=play(raw.choice,q.start,()=>q.draft,purse)
      const route=(name,round,view,selection)=>{
        eq(api.decide(name,view),selection)
        inputs.push([name,view?input(view):null])
        expected.push(selection)
        return {offset:view?.offset,value:{stage:'routing',window:name,arm:selection,round}}
      }
      const wait=early==='wait',routing=[route('invest',1,start,early)]
      if(wait)routing.push(route('enlist',5,draft,arm))
      if(prior!==i){base=artifact(current,j,'base');prior=i}
      const item=arm==='base'?base:artifact(current,j,arm),{one,link}=item,d=one.data
      eq(base.link,t.link)
      for(const [a,entry] of [['base',base],[arm,item]]){
        const y=entry.one.data
        eq([entry.link,y.repairs,y.combat,entry.receipt.hash,entry.receipt.n,terminal(y,seat)],
          [r.links[a],[],r.combat,y.hash,y.trace.length,results[a]])
      }
      for(const {offset,value} of routing)if(offset!=null){
        for(const trace of [base.one.data.trace,d.trace])eq(trace.findIndex(([k,f])=>k===seat&&f===value.round),offset)
      }
      const window=wait?5:1
      const diff=wait&&!draft?null:firstChange(base.one.data.trace,d.trace,seat,window)
      if(!diff)eq(results[arm],results.base)
      const commands=one.orders[seat]
      assert.ok(commands.every(a=>a.round>=window&&a.offset>=routing.at(-1).offset))
      rows.push({index,i,seat,group:r.group,early,arm,window,missing:wait&&!draft,link,base:base.link,
        interventions:commands.length,firstOrder:commands[0]?.round??null,diff,win:results[arm].win,timeout:results[arm].timeout})
      // Choose a short genuine change, ignoring wins and losses.
      if(wait&&!draft||arm!=='base'&&!diff)continue
      if(chosen.has(arm)&&chosen.get(arm).game.data.trace.length<=d.trace.length)continue
      const observations=[...routing,...one.observations].sort((a,b)=>a.offset-b.offset)
      const key=current.plan.tasks[j].items.find(a=>a.arm===arm).link?current.plan.stamp.key:current.grid
      chosen.set(arm,{index,map,seat,arm,link,key,routing,game:{...one,observations}})
    }
    batches.push({inputs,expected})
  }
  const total=f=>rows.filter(f).length
  const stats={n:rows.length,wins:total(t=>t.win),timeout:total(t=>t.timeout),orders:total(t=>t.diff),
    arms:arms.map(a=>total(t=>t.arm===a))}
  for(const [key,value] of Object.entries(stats))eq(value,summary.stats.live.hex[key])
  eq(new Set(rows.map(t=>t.group)),new Set(limited))
  eq(new Set(chosen.keys()),new Set(arms))
  stats.details=Object.fromEntries(arms.map(a=>{
    const r=rows.filter(t=>t.arm===a)
    return [a,{n:r.length,window:count(r,t=>t.window),missing:r.filter(t=>t.missing).length,
      firstOrder:count(r,t=>t.firstOrder),firstChanged:count(r,t=>t.diff?.round??'none')}]
  }))
  stats.routes=digest(rows)
  stats.observations=batches.reduce((s,b)=>s+b.inputs.length,0)
  return {rows,batches,stats,games:[...chosen.values()]}
}
export async function check(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const bundle=await pack(verify),{folder,receipt,key}=bundle
  const api=sandbox(readFileSync(join(folder,'hex.js'),'utf8')),M=native()
  const {games,batches,stats,rows}=fixtures(bundle,api)
  console.log(JSON.stringify(stats))
  save(folder,'branches-'+stats.routes+'.json',JSON.stringify(rows)+'\n',verify)
  api.install(M)
  const terrain=installDelta(M),cleanup=[],requests=[],matches=[]
  try{
    const page=await offline({after:f=>cleanup.push(f),skip:r=>{throw Error(r)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))requests.push(r.url())})
    page.on('requestfailed',r=>requests.push(r.url()))
    page.on('pageerror',e=>requests.push(e.message))
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,MistvaleHex===MistvaleGrid]),[false,false,true])
    eq(await page.locator('meta[name="mistvale-hex-origin"]').getAttribute('content'),modelHash)
    for(const {inputs,expected} of batches){
      const actual=await page.evaluate(raw=>JSON.parse(raw).map(([window,v])=>{
        if(v)v.board.values=Int8Array.from(atob(v.board.values),x=>x.charCodeAt(0))
        return MistvaleHex.decide(window,v)
      }),JSON.stringify(inputs))
      eq(actual,expected)
    }
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const game of games){
      const row=await compare(tabs,M,terrain,game,api)
      eq([row.native.exact,row.neutral.exact],[row.commands,row.commands])
      assert.ok(row.commands>0)
      matches.push(row)
      console.log(game.map.i,game.seat,game.arm,row.commands,row.interventions)
    }
    for(const tab of tabs)eq(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    for(const close of cleanup)await close()
  }
  eq(requests,[])
  const report={revision,bundle:key,split:'search',promotion:false,requests:0,...stats,
    commands:matches.reduce((s,t)=>s+t.commands,0),matches}
  save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,report.commands)
  return report
}
if(import.meta.main)await check(cli())
