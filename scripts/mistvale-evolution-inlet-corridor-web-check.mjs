// SEARCH replays only. Never send the branch outcomes or reference orders to the browser.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from '../tests/mistvale-browser.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {twin} from './mistvale-evolution-bay-port-browser.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,home,grid,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {limited,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'
import {compare} from './mistvale-evolution-inlet-grid-web-browser.mjs'
import {pack,sandbox,kinds,dir} from './mistvale-evolution-inlet-corridor-web.mjs'
import {decide} from './mistvale-evolution-inlet-corridor-web-policy.mjs'

const eq=assert.deepEqual
const revision=digest([import.meta.url,'../tests/mistvale-browser.mjs',...['grid-web-browser','grid-snap','corridor-web','corridor-web-policy']
  .map(k=>'./mistvale-evolution-inlet-'+k+'.mjs')].map(k=>digest(readFileSync(new URL(k,import.meta.url),'utf8'))))
function archive(key,hash){
  const folder=join(home,key),end=get(folder,'summary')
  eq(digest(end),hash)
  return (index,stamp)=>{
    const p=get(folder,'batch-'+index)
    eq([p.index,p.grid,p.rows.length,digest(p.rows),digest(p)],[index,stamp,72,p.hash,end.pages[index-184]])
    return p.rows
  }
}
export function input(kind,t,draft){
  const {rule,race,invest,enlist:e}=t
  if(e)eq([e.prefix,e.offset],[draft.prefix,draft.offset])
  return {rule,race,invest,enlist:e?{x:e.x,stats:e.stats}:null,field:e&&kind==='matrix'?draft.x:null}
}
export function difference(base,actual,seat,e){
  const {offset,prefix}=e
  for(const trace of [base,actual]){
    eq([digest(trace.slice(0,offset)),trace.findIndex(([k,r])=>k===seat&&r===5)],[prefix,offset])
  }
  if(base===actual)return null
  for(let j=offset;j<Math.max(actual.length,base.length);j++){
    if(JSON.stringify(actual[j])===JSON.stringify(base[j]))continue
    eq([base[j][0],actual[j][0],base[j][1]],[seat,seat,actual[j][1]])
    const name=a=>a.op??a.kind
    return {offset:j,round:actual[j][1],from:name(base[j][2]),to:name(actual[j][2])}
  }
  return null
}
const count=(a,f)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,v])=>[k,v.length]))
export function fixtures(bundle,api){
  const pivot=archive('pivot-data/51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05',
    'd9f991a90d198d8613842831f8c9a28687cfcaeeeb1a1130729c7c24af8175ff')
  const fields=archive('bastion-see/1b6fd8522c08400d80eb58bb6dc7bcea2b433a56ab3a8554d7808433b4d8e6b1',
    '24ec256ae05da83cfd6ac99d4089da3f8b480effa28d6ab7f538bc35e5b12a32')
  const choices=get(dir,'choices'),summary=get(dir,'summary'),model=bundle.weights.corridor,name=model.kind+'Draft'
  eq([digest(summary),digest(choices)],['193727cbd7f21c75b9c461b38fb2e82c742c99c1655e7ab6a3a79e66c4824634',summary.actions])
  const rows=[],inputs=[],samples=new Map()
  for(let index=205;index<=210;index++){
    const stamp=get(grid,'batch-'+index),folder=join(grid,String(index),stamp.grid)
    const stage={grid:stamp.grid,dir:folder,plan:get(folder,'plan'),rows:get(folder,'rows')}
    eq([digest(stage.plan),digest(stage.rows),stage.plan.config.split],[stamp.grid,stamp.hash,'search'])
    const table=pivot(index,stamp),f=fields(index,stamp)
    let last,original
    for(const [n,t] of table.entries()){
      const {i,seat,enlist,results}=t,x=input(model.kind,t,f[n].draft)
      const arm=decide(model,x),choice=choices[rows.length]
      const j=stage.rows.findIndex(r=>r.i===i&&r.seat===seat),r=stage.rows[j],map=stage.plan.maps.find(t=>t.i===i)
      eq([choice.i,choice.seat,choice.routes[name],api.draft(x),f[n].i,f[n].seat,r.results,map.terrain],
        [i,seat,arm,arm,i,seat,results,t.terrain])
      if(last!==i){original=artifact(stage,j,'base');last=i}
      const item=arm==='base'?original:artifact(stage,j,arm),{one,link}=item,d=one.data
      for(const [k,a] of [['base',original],[arm,item]]){
        eq([a.link,a.one.data.repairs,a.one.data.combat,a.receipt.hash,a.receipt.n,terminal(a.one.data,seat)],
          [r.links[k],[],r.combat,a.one.data.hash,a.one.data.trace.length,results[k]])
      }
      if(!enlist)eq(arm,'base')
      const diff=enlist?difference(original.one.data.trace,d.trace,seat,enlist):null
      if(enlist?.preview[arm])eq(d.trace[enlist.offset][2],enlist.preview[arm])
      if(!diff)eq(results[arm],results.base)
      const entry={index,i,seat,arm,group:r.group,offset:enlist?.offset??null,base:original.link,link,
        interventions:one.orders[seat].length,diff,won:results[arm].win,timeout:results[arm].timeout,baseWon:results.base.win}
      rows.push(entry)
      inputs.push(x)
      // Shortest full trace with a genuine change for each intervention. No result filter.
      if(!enlist||arm!=='base'&&!diff)continue
      if(samples.has(arm)&&samples.get(arm).game.data.trace.length<=d.trace.length)continue
      const route={offset:enlist.offset,value:{stage:'routing',window:'enlist',arm,round:5,x}}
      const observations=[route,...one.observations].sort((a,b)=>a.offset-b.offset)
      const key=stage.plan.tasks[j].items.find(a=>a.arm===arm).link?stage.plan.stamp.key:stamp.grid
      samples.set(arm,{key,index,map,seat,arm,link,routing:[route],game:{...one,observations}})
    }
  }
  const total=f=>rows.filter(f).length
  const stats={n:rows.length,wins:total(t=>t.won),timeouts:total(t=>t.timeout),saved:total(t=>t.won&&!t.baseWon),
    lost:total(t=>!t.won&&t.baseWon),arms:count(rows,t=>t.arm)}
  for(const [k,v] of Object.entries(stats))eq(v,summary.replay[name][k])
  const changed=rows.filter(t=>t.diff)
  eq(new Set(rows.map(t=>t.group)),new Set(limited))
  eq(new Set(samples.keys()),new Set(['base','guild','line']))
  return {rows,inputs,games:[...samples.values()],stats:{...stats,baseWins:total(t=>t.baseWon),triggered:total(t=>t.offset!==null),
    interventions:total(t=>t.interventions>0),changes:changed.length,changedArms:count(changed,t=>t.arm),
    firstRound:count(changed,t=>t.diff.round),firstAction:count(changed,t=>t.diff.to),inputs:digest(inputs),routes:digest(rows)}}
}
export async function check(kind,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const bundle=await pack(kind,verify),{folder,receipt,key}=bundle
  const api=sandbox(readFileSync(join(folder,'corridor.js'),'utf8')),M=native()
  const {games,inputs,stats,rows}=fixtures(bundle,api)
  console.log(kind,stats)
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
    eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313]),[false,false])
    eq(await page.locator('meta[name="mistvale-corridor-origin"]').getAttribute('content'),receipt.limited.hash)
    const actual=await page.evaluate(raw=>JSON.parse(raw).map(t=>MistvaleCorridor.draft(t)),JSON.stringify(inputs))
    eq(actual,rows.map(t=>t.arm))
    const tabs=[page,await twin(page,receipt.hash,requests)]
    for(const t of games){
      const row=await compare(tabs,M,terrain,t,api)
      eq([row.native.exact,row.neutral.exact],[row.commands,row.commands])
      assert.ok(row.commands>0)
      matches.push(row)
      console.log(t.map.i,t.seat,t.arm,row.commands,row.interventions)
    }
    for(const tab of tabs)eq(digest(await tab.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
  }finally{
    terrain.close()
    for(const close of cleanup)await close()
  }
  eq(requests,[])
  const report={revision,bundle:key,kind,split:'search',promotion:false,requests:0,...stats,
    commands:matches.reduce((s,t)=>s+t.commands,0),matches}
  save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,report.commands)
  return report
}
if(import.meta.main)for(const kind of kinds)await check(kind,cli())
