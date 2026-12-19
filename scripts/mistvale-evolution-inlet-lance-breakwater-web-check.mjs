// One fixed-plan regression in an offline browser, all seats from turn
// one. The signed native reference never crosses the browser boundary.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,file} from './mistvale-evolution-inlet-lance-breakwater-web.mjs'
import {cli,save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root,stream} from './mistvale-evolution-inlet-lance-breakwater-sweep.mjs'
import {loadParent} from './mistvale-evolution-inlet-lance-breakwater-source.mjs'
import {trial} from './mistvale-evolution-inlet-lance-breakwater-game.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'

const eq=assert.deepEqual,plain=t=>JSON.parse(JSON.stringify(t))
const revision=sha(readFileSync(new URL(import.meta.url)))
export function reference(replay=true){
  const {plan,rows,jobs}=stream()
  eq(get(root,'plan'),plan)
  const folder=join(root,'trials'),step=8,header=get(folder,'commit-'+step)
  const key=digest(header),result=get(folder,'outcome-'+step)
  let chain=digest(plan),seal
  for(let j=0;j<=step;j++){
    seal=get(root,'closed-'+j)
    eq([seal.step,seal.chain],[j,chain])
    chain=digest(seal)
  }
  const {arm,i,seat,k,p}=header,r=rows[k]
  eq([plan.split,arm,i,seat,header.row,header.chain],['search','screen',7534,1,digest(r),seal.chain])
  eq([seal.k,seal.p,seal.record.key,seal.record.y,seal.record.arm],[k,p,key,digest(result),arm])
  eq([r.i,r.seat,r.arm,r.kind,r.b.win,jobs[step].k,jobs[step].p],[i,seat,'base','unsolved',false,k,p])
  const {m,ref}=loadParent(r),q=verified(folder,key,m,seat,arm)
  eq([ref.link,q.link,q.receipt.repairs,q.one.observations],[result.original,result.link,0,[]])
  eq([result.y.win,result.y.hash,result.off],[true,q.one.data.hash,seal.record.off])
  if(replay){
    const rt=runtime()
    try{
      // verify=true prohibits creating a trial. again=true rebuilds
      // the complete native game and checks the signed trajectory.
      eq(trial(rt,r,arm,folder,key,true,true),result)
    }finally{rt.close()}
  }
  return {m,seat,q,target:result.y,original:r.b,firstChange:result.off,source:key}
}
export function compare(one,actual,seat){
  const {data}=one
  eq([actual.combat,digest(actual.tiles)],[data.combat,data.terrain])
  for(let i=0;i<Math.max(actual.trace.length,data.trace.length);i++)
    eq(actual.trace[i],plain(data.trace[i]??null),'Command mismatch at '+i)
  eq(actual.orders,plain(one.orders))
  eq(actual.result,plain(data.result))
  eq(actual.controlled,data.result.commands[seat])
  const events=actual.orders[seat]
  assert.ok(events.length>0&&events.length<=9)
  for(const e of events)eq([e.stage,e.plan,actual.trace[e.offset]],
    ['command/breakwater','screen',[seat,e.round,e.action]])
  return {commands:actual.controlled,total:actual.trace.length,hash:data.hash,
    changes:events.map(({round,offset,why,action})=>({round,offset,why,action})),
    orders:digest(actual.orders),result:digest(actual.result)}
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:[
      '--disable-component-update','--disable-background-networking','--renderer-process-limit=1']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No local Chromium')
}
// Match input is strictly limited to the referee's initial configuration
// and the physical seat number. No map identifier enters the controller.
export function contest({config,seat}){
  const M=globalThis.MV,{open,play}=globalThis.stanceFixture
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view,tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=config.races.map(()=>[])
    const model={...M.v1313Model,memory:{}}
    let controlled=0
    const players=config.races.map((_,k)=>{
      if(k!==seat)return globalThis.MistvaleBreakwater.opponent(M)
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model)
        if(!turn)throw Error('Unsupported turn')
        const action=turn.next(v)
        for(const t of turn.changes)
          orders[k].push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
        controlled++
        return action
      }})
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      if(v.config.seed||v.side||v.seat!==k)throw Error('Invalid public position')
      trace.push([k,v.round,a])
      if(!(trace.length%500))console.info('generated',trace.length)
    })
    return JSON.stringify({combat,tiles,trace,orders,result,controlled})
  }finally{g.dispose()}
}
export async function check(verify=false){
  const bundle=await pack(verify),{m,seat,q,target,firstChange,source,original}=reference()
  console.log('native',target.hash)
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const script=referee(),browser=await launch()
  try{
    const outside=[],errors=[]
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.setDefaultTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',event=>{if(/^generated \d+$/.test(event.text()))console.log(event.text())})
    await page.goto(pathToFileURL(join(bundle.folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-breakwater-model"]').getAttribute('content'),bundle.manifest.policy)
    const installed=await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
      MV.v1313Model.weights.campaign])
    eq(installed,[false,'13.12','Breakwater screen',bundle.model])
    await page.addScriptTag({content:script})
    const actual=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,policy:bundle.manifest.policy,version:browser.version(),
      referee:sha(script),archive:q.link,split:'search',inSample:true,i:m.i,seat,players:m.players,
      opponent:'V13.12',...compare(q.one,actual,seat),perSeat:actual.result.commands,
      target,firstChange,source,original,offline:true,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(JSON.stringify(await check(cli())))
