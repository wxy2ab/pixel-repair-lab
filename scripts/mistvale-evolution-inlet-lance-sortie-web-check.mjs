// One autonomous regression in an offline browser, all seats from turn
// one. The signed native reference never crosses the browser boundary.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,file,cli,choose} from './mistvale-evolution-inlet-lance-sortie-web.mjs'
import {save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as forward} from './mistvale-evolution-inlet-lance-breakwater-forward.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {warm} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {openings} from './mistvale-evolution-inlet-lance-sortie-open.mjs'
import {old,decide,view} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {player as sprint,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'

const eq=assert.deepEqual,plain=t=>JSON.parse(JSON.stringify(t))
const revision=sha(readFileSync(new URL(import.meta.url)))
export function reference(bundle,seat){
  assert.ok(seat===0||seat===1)
  const {model,seen}=warm()
  eq(digest(model),bundle.manifest.checkpoint)
  const d=join(forward,'map-7674'),id=get(d,'assignment'),{m,j}=id
  const plan=get(forward,'plan'),ticket=get(d,'ticket'),rows=get(d,'rows'),seal=get(forward,'closed-'+j)
  eq([plan.split,m.i,m.seats,m.config.victory,seen.has(m.terrain)],['search',7674,[0,1],'leaders',false])
  assert.ok(m.config.townLimits?.actions)
  eq([seal.j,seal.prior,seal.chain,seal.body.ticket,seal.body.rows,ticket.key],
    [j,id.prior,id.chain,digest(ticket),digest(rows),digest(id)])
  const p=get(series,'plan').provenance,raw=join(home,'variety',p.variety)
  const u=get(raw,'map-'+(j+1)),dir=join(raw,String(m.i)),input=get(dir,'plan')
  eq([input.split,digest(input),input.map,p.upstream,digest(u),plan.source],
    ['search',u.key,m,digest(get(raw,'plan')),id.prior,p.upstream])
  const ref=verified(dir,u.key,m,null,'base')
  eq([ticket.base,ref.receipt.repairs],[ref.link,0])
  const rt=runtime()
  try{
    const opening=openings(rt,m,ref.one.data)[seat]
    const arm=decide(model,opening.x,old).routes.auto
    eq([arm,choose(bundle.model,opening.x.race)],[seat?'arrow':'base',arm])
    const q=arm==='base'?ref:verified(d,digest(ticket),m,seat,arm)
    const r=rows[seat],target=terminal(q.one.data,seat)
    eq([r.i,r.seat,q.receipt.repairs,terminal(ref.one.data,seat)],[m.i,seat,0,r.results.base])
    if(arm!=='base')eq([q.link,target],[r.trials[arm].seal,r.trials[arm].y])
    // The native player recomputes its own first public view in-game.
    const votes=[]
    const one=game(rt.M,rt.mask,m,seat,(M,ctx,base,record)=>{
      let start
      return v=>{
        if(!start){
          const x=view(M,v),a=decide(model,x,old).routes.auto
          votes.push({x,arm:a})
          start=a==='base'?base:sprint(plans[a])(M,ctx,base,record)
        }
        return start(v)
      }
    })
    eq(votes,[{x:opening.x,arm}])
    eq(digest(one.data),digest(q.one.data))
    eq(plain(one.orders),q.one.orders)
    eq(plain(one.observations),q.one.observations??[])
    return {m,seat,arm,q,target,source:digest(seal),original:r.results.base}
  }finally{rt.close()}
}
export function compare(one,actual,seat,arm){
  const {data}=one
  eq([actual.combat,digest(actual.tiles)],[data.combat,data.terrain])
  for(let i=0;i<Math.max(actual.trace.length,data.trace.length);i++)
    eq(actual.trace[i],plain(data.trace[i]??null),'Command mismatch at '+i)
  eq(actual.orders,plain(one.orders))
  eq(actual.result,plain(data.result))
  eq(actual.controlled,data.result.commands[seat])
  const events=actual.orders[seat]
  eq(actual.arms,[arm])
  eq(events.length>0,arm!=='base')
  for(const e of events)eq([e.stage,actual.trace[e.offset]],['command/procure',[seat,e.round,e.action]])
  return {commands:actual.controlled,total:actual.trace.length,hash:data.hash,
    overrides:events.length,orders:digest(actual.orders),result:digest(actual.result)}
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
    const arms=new Set(),trace=[],orders=config.races.map(()=>[])
    const model={...M.v1313Model,memory:{}}
    let controlled=0
    const players=config.races.map((_,k)=>{
      if(k!==seat)return globalThis.MistvaleSortie.opponent(M)
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model)
        if(!turn)throw Error('Unsupported turn')
        arms.add(turn.selected)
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
    return JSON.stringify({combat,tiles,trace,orders,result,controlled,arms:[...arms]})
  }finally{g.dispose()}
}
export async function check(verify=false,seat=1){
  const bundle=await pack(verify),{m,q,target,arm,source,original}=reference(bundle,seat)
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
    eq(await page.locator('meta[name="mistvale-sortie-model"]').getAttribute('content'),bundle.manifest.policy)
    const installed=await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
      MV.v1313Model.weights.campaign])
    eq(installed,[false,'13.12','Sortie auto',bundle.model])
    await page.addScriptTag({content:script})
    const actual=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,policy:bundle.manifest.policy,version:browser.version(),
      referee:sha(script),archive:q.link,split:'search',regression:true,i:m.i,seat,players:m.players,
      opponent:'V13.12',...compare(q.one,actual,seat,arm),perSeat:actual.result.commands,
      target,arm,source,original,offline:true,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main)console.log(JSON.stringify(await check(cli(),Number(process.argv[3]??1))))
