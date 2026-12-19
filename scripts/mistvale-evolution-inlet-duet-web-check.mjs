// Each participant issues its own commands in Chromium. The test fixture
// contributes the rotating-seat referee and unmodified Shoal opponents.
// The page never receives an action, native result or archive identifier.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {chromium} from '@playwright/test'
import {sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {pack,file} from './mistvale-evolution-inlet-duet-web.mjs'
import {player} from './mistvale-evolution-inlet-duet-policy.mjs'
import {player as secondPlayer} from './mistvale-evolution-inlet-duet-second.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {referee,compare} from './mistvale-evolution-inlet-stance-web-check.mjs'
import {setPriority,constants} from 'node:os'

const eq=assert.deepEqual
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const revision=sha(read(import.meta.url))
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,
      args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No Chromium browser available')
}

function contest({config,seat}){
  const M=globalThis.MV,opponent=globalThis.MistvaleShoal,{open,play}=globalThis.stanceFixture
  const g=open(config)
  try{
    const view=g.view,combat=g.s.rng=g.s.rng>>>0
    const tiles=M.mapOf(view()).tiles
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=config.races.map(()=>[]),openings=config.races.map(()=>null)
    const model={...M.v1313Model,memory:{}}
    let controlled=0
    const players=config.races.map((_,k)=>{
      const record=t=>{
        if(t.stage==='routing'&&t.window==='opening')openings[k]=t.arm
      }
      const notify=t=>orders[k].push({...structuredClone(t),stage:'command/'+t.stage,offset:trace.length})
      if(k!==seat)return opponent.driver(M,notify,record)
      // Exercise the installed UI entry point on every command, including
      // the attack following each change of position.
      return ()=>({next(v){
        const turn=M.v1313Turn(v,model)
        if(!turn)throw Error('Unsupported position '+trace.length)
        const a=turn.next(v)
        turn.sentryVote.forEach(record)
        turn.sentryChange.forEach(notify)
        controlled++
        return a
      }})
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      if(v.config.seed||v.seat!==k||v.side!==0)throw Error('Wrong public context')
      trace.push([k,v.round,a])
    })
    return JSON.stringify({combat,tiles,openings,trace,orders,result,controlled})
  }finally{g.dispose()}
}

export function compareDuet(one,test,seat){
  const details=compare(one,test,seat)
  const attacks=test.orders[seat].filter(t=>t.stage==='command/rung')
  assert.ok(!attacks.length||!details.changes.length,'Overlapping tactical controllers')
  for(const t of attacks){
    eq(test.trace[t.offset],[seat,t.round,t.action])
    eq([t.action.kind,t.action.id],['attack',t.prior.id])
  }
  return {...details,attacks:attacks.map(({offset,round,k,action,prior})=>({offset,round,k,action,prior}))}
}
export async function check(verify,n,seat=0,second=false){
  const bundle=await pack(n,verify,second),script=referee(),base=original()
  const {m}=bundle.ticket
  assert.ok(m.seats.includes(seat)&&m.config.seed>0&&m.config.seed<0x80000000)
  const rt=runtime()
  let one
  try{
    one=game(rt,m,seat,second?secondPlayer:player,bundle.weights)
    eq(audit(rt,m,one,seat).repairs,0)
    const rows=get(join(bundle.source,'map-'+n),'rows')
    eq(get(bundle.source,'closed-'+n).rows,digest(rows))
    eq(terminal(one.data,seat),rows[seat].y)
  }finally{rt.close()}
  const browser=await launch()
  try{
    const outside=[],errors=[]
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.setDefaultTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(join(bundle.folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-duet-model"]').getAttribute('content'),bundle.manifest.student)
    eq(await page.evaluate(()=>{
      const M=globalThis.MV
      const v=M.createExpedition({sides:2,race:3,seed:925914701,mode:'city',size:3,richness:3,
        project:'trade',buildings:2,difficulty:2,length:1,fog:'all',victory:'leaders'})
      const a=M.v1313Turn(v,{...M.v1313Model,memory:{}}).next(v)
      return [navigator.onLine,M.v1313Model.version,!!M.act(v,a)]
    }),[false,'Duet tactical choice',true])
    await page.addScriptTag({content:base.kernel})
    await page.addScriptTag({content:script})
    const test=JSON.parse(await page.evaluate(contest,{config:m.config,seat}))
    eq([outside,errors],[[],[]])
    const report={revision,key:bundle.key,student:bundle.manifest.student,referee:sha(script),
      opponent:base.m.js,version:browser.version(),n,i:m.i,seat,players:m.players,
      ...compareDuet(one,test,seat),offline:true,outside,errors}
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    return report
  }finally{await browser.close()}
}
if(import.meta.main){
  const {values:{seat,second}}=parseArgs({args:process.argv.slice(4),options:{
    second:{type:'boolean',default:false},
    seat:{type:'string',default:'0'}}})
  const verify=cli()
  setPriority(0,constants.priority.PRIORITY_LOW)
  console.log(JSON.stringify(await check(verify,Number(process.argv[3]),Number(seat),second)))
}
