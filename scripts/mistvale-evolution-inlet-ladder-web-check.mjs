// This is an implementation test on a fixed SEARCH game and the actual
// file:// page. Nothing here reads a DEV trajectory or selects a player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {pack,file} from './mistvale-evolution-inlet-ladder-web.mjs'
import {root} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {player,pick} from './mistvale-evolution-inlet-ladder-policy.mjs'
import {save,sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {census} from './mistvale-evolution-inlet-jetty-source.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {open} from './mistvale-v138-ffa.mjs'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const plain=v=>JSON.parse(JSON.stringify(v))
export function parity(api,weights,seat=0){
  const {maps}=census(),m=maps.find(t=>t.i===8278)
  const rt=runtime()
  let one,proof
  try{
    one=game(rt,m,seat,player,weights)
    proof=audit(rt,m,one,seat)
  }finally{rt.close()}
  const {M}=rt,{data:d}=one
  api.install(M)
  const g=open(m.config),log=[],orders=[]
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[d.combat,m.terrain])
    let current,turn,orphan=false,last
    const begin=api.driver(M,e=>orders.push({...plain(e),stage:'command/'+e.stage,offset:current}))
    for(const [offset,[owner,round,a]] of d.trace.entries()){
      eq([g.side,g.s.round],[owner,round])
      if(!orphan&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
        g.remnantTurns[owner]++;orphan=true
      }
      if(!orphan&&owner===seat){
        const v=g.view()
        v.config.seed=0;current=offset
        if(last!==round){turn=begin(v);last=round}
        const command=plain(turn.next(v))
        eq(command,a,'Embedded player diverged at command '+offset)
        log.push(command)
      }
      assert.ok(g.act(a))
      if(g.side!==owner||a.kind==='end')orphan=false
    }
    eq(orders,plain(one.orders[seat]));eq(g.result(),d.result)
    eq(begin.choice(),one.openings[seat])
    assert.ok(log.length)
    return {i:m.i,seat,commands:log.length,trace:d.hash,orders:digest(orders),controlled:digest(log),
      opening:begin.choice(),changes:orders.filter(t=>['command/watchtower','command/ladder','command/ladder-focus'].includes(t.stage))
        .map(t=>[t.stage,t.offset]),repairs:proof.repairs}
  }finally{g.dispose()}
}
async function offline(bundle,n){
  const {chromium}=await import('@playwright/test')
  let browser
  for(const channel of [undefined,'chrome','msedge']){
    try{
      browser=await chromium.launch({headless:true,channel,args:['--disable-background-networking','--disable-component-update']})
      break
    }catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  assert.ok(browser)
  const external=[],errors=[],events=[]
  try{
    for(let j=0;j<n;j++){
      const d=join(root,'map-'+j),{m}=get(d,'ticket')
      for(const t of get(d,'rows'))for(const event of t.events)events.push({event,c:m.config})
    }
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.on('request',r=>{if(!/^(?:file|data|blob):/.test(r.url()))external.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(60000)
    await page.goto(pathToFileURL(join(bundle.folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-ladder-model"]').getAttribute('content'),bundle.manifest.student)
    const res=await page.evaluate(events=>{
      const M=globalThis.MV,api=globalThis.MistvaleLadder
      const v=M.createExpedition({sides:2,race:3,seed:925914701,mode:'city',size:3,richness:3,
        project:'trade',buildings:2,difficulty:2,length:1,fog:'all',victory:'leaders'})
      const a=api.driver(M)(v).next(v)
      return {online:navigator.onLine,default:M.qTrial===1313,legal:!!M.act(v,a),decisions:events.map(t=>api.choose(t.c,t.event))}
    },events)
    eq(res,{online:false,default:false,legal:true,decisions:events.map(t=>pick(t.c,t.event,bundle.weights))})
    eq([external,errors],[[],[]])
    return {version:browser.version(),events:events.length,offline:true,external,errors,actions:digest(res.decisions)}
  }finally{await browser.close()}
}
export async function run(verify,n){
  const x=await pack(n,verify)
  const api=sandbox(x.js,'MistvaleLadder')
  const control=parity(api,x.weights)
  console.log(JSON.stringify(control))
  const browser=await offline(x,n)
  const report={revision,n,key:x.key,control,browser}
  save(x.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(x.folder,JSON.stringify(report))
}
if(import.meta.main)await run(cli(),Number(process.argv[3]))
