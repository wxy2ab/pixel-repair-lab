// Four SEARCH regressions in an offline browser, all seats from turn
// one. The signed native reference never crosses the browser boundary.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {pack,file,cli} from './mistvale-evolution-inlet-lance-sentry-web.mjs'
import {save,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as transfer} from './mistvale-evolution-inlet-lance-sortie-transfer.mjs'
import {root as pace,prelude} from './mistvale-evolution-inlet-lance-sortie-pace.mjs'
import {root as city} from './mistvale-evolution-inlet-lance-sortie-city.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {check as audit} from './mistvale-evolution-toll-eval-control.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {warm} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {choose,signal,depart} from './mistvale-evolution-inlet-lance-sortie-timing.mjs'
import {finish} from './mistvale-evolution-inlet-lance-sortie-finish.mjs'
import {old,decide,view} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {player as sprint,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'

const eq=assert.deepEqual,plain=t=>JSON.parse(JSON.stringify(t))
const revision=sha(readFileSync(new URL(import.meta.url)))
const samples=['8304/1','8022/1','7194/0','7194/1']
function history(i,seat){
  const snap=get(pace,'through-378')
  let chain=digest(get(pace,'plan')),item
  for(let j=0;j<39;j++){
    const t=get(pace,'commit-'+j),r=get(pace,'closed-'+j)
    eq([t.chain,r.chain,r.commit,t.i,t.k,t.choice],[chain,chain,digest(t),r.i,r.k,r.choice])
    if(r.i===i&&r.k===seat)item={t,r}
    chain=digest(r)
  }
  eq(chain,snap.chain)
  return item
}
// Select historical records only for post-game checks. An economically
// completed game has a different suffix from its original parent.
function archived(i,seat){
  const row=history(i,seat)
  if(i===7194){
    const p=get(city,'plan'),d=join(city,'map-'+i),ticket=get(d,'ticket')
    const j=ticket.j,m=p.maps[j],seal=get(city,'closed-'+j),origin=get(panel,'summary')
    eq([p.split,p.history,m.i,seal.ticket],[ 'search',digest(origin),i,ticket])
    const batch=m.seats.flatMap(k=>p.arms.map(a=>get(d,a+'-'+k)))
    eq(digest(batch),seal.batch)
    const arm=seat?'base':'arrow',r=get(d,arm+'-'+seat)
    const q=verified(d,digest(ticket),m,seat,arm)
    eq([r.i,r.seat,r.arm,r.replacement,r.y,q.receipt.repairs],
      [i,seat,arm,q.link,terminal(q.one.data,seat),0])
    if(!seat)eq([r.link,r.b],[row.r.links[0],row.r.ys.arrow])
    return {m,q,row,arm,parent:r.b,first:r.s.first}
  }
  const raw=join(home,'variety',get(series,'plan').provenance.variety)
  const d=join(transfer,'map-'+i),ticket=get(d,'ticket'),rows=get(d,'rows')
  const j=ticket.j,s=get(transfer,'closed-'+j),input=get(join(raw,String(i)),'plan')
  const upstream=get(raw,'map-'+(j+1)),m=input.map
  assert.ok(j<378)
  eq([s.receipt,s.prior,digest(input),ticket.prior,input.split,m.i,ticket.terrain],
    [{i,key:digest(ticket),rows:digest(rows)},digest(upstream),upstream.key,s.prior,'search',i,m.terrain])
  eq(rows[seat].results,row.r.ys)
  const arm='column',q=verified(d,digest(ticket),m,seat,arm)
  eq([rows[seat].trials[arm].link,row.r.links[1],q.receipt.repairs,row.r.ys[arm]],
    [q.link,q.link,0,terminal(q.one.data,seat)])
  return {m,q,row,arm,parent:row.r.ys[arm]}
}
export function reference(rt,bundle,name){
  assert.ok(samples.includes(name))
  const [i,seat]=name.split('/').map(Number)
  const {m,q,row,arm,parent,first}=archived(i,seat)
  const {model}=warm(),timing=bundle.model.timing
  eq(digest(model),bundle.manifest.checkpoint)
  eq([m.players,m.config.victory,m.seats],[2,'leaders',[0,1]])
  assert.ok(m.config.townLimits?.actions)
  let x,opening
  // Independent full-size R1 model, same protected observations and R3
  // controller as training. Neither archive nor case ID is a player input.
  const one=game(rt.M,rt.mask,m,seat,(M,ctx,base,record)=>{
    let start
    return v=>{
      if(!start){
        opening=decide(model,view(M,v),old).routes.auto
        record({stage:'opening',arm:opening,round:v.round})
        const plan=opening==='base'?(()=>base):depart(a=>sprint(plans[a]),timing)
        start=finish(plan)(M,ctx,base,record)
      }
      if(opening==='arrow'&&v.round===3)x=signal(M,v)
      return start(v)
    }
  })
  const proof=audit(rt.M,m,one,seat),d=one.data,target=terminal(d,seat)
  eq([proof.hash,proof.repairs,d.terrain,d.combat],[target.hash,0,m.terrain,q.one.data.combat])
  const votes=one.observations.filter(t=>t.value.stage!=='procure')
  const off=d.trace.findIndex(([k])=>k===seat)
  eq(votes[0],{offset:off,value:{stage:'opening',arm:opening,round:1}})
  let timingProof=null
  if(row){
    const {obs}=row.t
    eq([opening,x,choose(timing,x),votes.length],['arrow',obs.x,arm,2])
    const prefix=prelude(d,seat)
    eq(prefix,{off:obs.off,prefix:obs.prefix})
    eq(votes[1],{offset:obs.off,value:{stage:'sortie-timing',arm,round:3}})
    timingProof={...prefix,original:row.t.choice,score:x.reduce((s,v,k)=>s+v*timing.weights[k],0),
      baseline:row.r.ys.base,arrow:row.r.ys.arrow}
  }else eq([votes.length,opening,arm],[1,'base','base'])
  const steps=one.orders[seat].filter(t=>t.stage==='command/sortie-finish')
  if(steps.length){
    const out=d.result.outAt[1-seat]
    assert.ok(out>0&&out<=steps[0].round)
    eq(d.result.city[seat].complete,true)
    if(i===7194)eq(first,steps[0].offset)
  }
  if(i===7194||!steps.length){
    eq(digest(d),digest(q.one.data))
    eq(plain(one.orders),q.one.orders)
  }else{
    const cut=steps[0].offset
    eq(plain(d.trace.slice(0,cut)),q.one.data.trace.slice(0,cut))
    eq(d.result.outAt,q.one.data.result.outAt)
  }
  return {m,seat,one,summary:{archive:q.link,parent,proof,target,votes,timingProof,steps}}
}
export function compare(one,actual,seat){
  const {data}=one
  eq([actual.combat,digest(actual.tiles)],[data.combat,data.terrain])
  for(let i=0;i<Math.max(actual.trace.length,data.trace.length);i++)
    eq(actual.trace[i],plain(data.trace[i]??null),'Command mismatch at '+i)
  eq(actual.orders,plain(one.orders))
  eq(actual.result,plain(data.result))
  eq(actual.controlled,data.result.commands[seat])
  eq(actual.votes,plain(one.observations.filter(t=>t.value.stage!=='procure')))
  for(const e of actual.orders[seat]){
    assert.ok(['command/procure','command/sortie-finish'].includes(e.stage))
    eq(actual.trace[e.offset],[seat,e.round,e.action])
  }
  return {commands:actual.controlled,total:actual.trace.length,hash:data.hash,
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
    const votes=[],trace=[],orders=config.races.map(()=>[])
    const model={...M.v1313Model,memory:{}}
    let controlled=0
    const players=config.races.map((_,k)=>{
      if(k!==seat)return globalThis.MistvaleSentry.opponent(M)
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model)
        if(!turn)throw Error('Unsupported turn')
        const action=turn.next(v)
        for(const value of turn.votes)votes.push({offset:trace.length,value})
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
    return JSON.stringify({combat,tiles,trace,orders,result,controlled,votes})
  }finally{g.dispose()}
}
export async function check(verify=false,names=samples){
  const bundle=await pack(verify),rt=runtime()
  assert.ok(names.length&&names.every(t=>samples.includes(t)))
  const {referee}=await import('./mistvale-evolution-inlet-stance-web-check.mjs')
  const script=referee(),browser=await launch()
  try{
    const reports=[]
    for(const name of names){
      const {m,seat,one,summary}=reference(rt,bundle,name)
      console.log('native',name,summary.target.hash)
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
      eq(await page.locator('meta[name="mistvale-sentry-model"]').getAttribute('content'),bundle.manifest.policy)
      const installed=await page.evaluate(()=>[navigator.onLine,MV.v1312Model.version,MV.v1313Model.version,
        MV.v1313Model.weights.campaign])
      eq(installed,[false,'13.12','Sentry auto',bundle.model])
      await page.addScriptTag({content:script})
      const actual=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
      eq([outside,errors],[[],[]])
      const report={revision,key:bundle.key,policy:bundle.manifest.policy,version:browser.version(),
        referee:sha(script),split:'search',regression:true,i:m.i,seat,players:m.players,
        opponent:'V13.12',...compare(one,actual,seat),perSeat:actual.result.commands,
        ...summary,offline:true,outside,errors}
      const path='check-'+digest(report)+'.json'
      save(bundle.folder,path,JSON.stringify(report,null,2)+'\n',verify)
      console.log(name,path,{votes:actual.votes.map(t=>t.value.arm),target:summary.target,finish:summary.steps.length})
      reports.push(report)
      await ctx.close()
    }
    return reports
  }finally{rt.close();await browser.close()}
}
if(import.meta.main)await check(cli(),process.argv.length>3?process.argv.slice(3):undefined)
