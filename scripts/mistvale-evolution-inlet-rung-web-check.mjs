// An offline page supplies the controller and its engine. The test fixture
// supplies only the rotating-seat referee and the other seats' orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {pack,file} from './mistvale-evolution-inlet-rung-web.mjs'
import {pack as packStop,file as stopFile} from './mistvale-evolution-inlet-rung-stop-web.mjs'
import {pack as packCredit,file as creditFile} from './mistvale-evolution-inlet-rung-credit-web.mjs'
import {pack as packRetain,file as retainFile} from './mistvale-evolution-inlet-rung-retain-web.mjs'
import {root as corrected} from './mistvale-evolution-inlet-rung-retain.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as stopRoot} from './mistvale-evolution-inlet-rung-stop.mjs'
import {guarded,accept} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {root} from './mistvale-evolution-inlet-rung-loop.mjs'
import {player,choose} from './mistvale-evolution-inlet-rung-policy.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {census} from './mistvale-evolution-inlet-jetty-source.mjs'
const eq=assert.deepEqual
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const revision=sha(read(import.meta.url))
function referee(){
  const ffa=read('./mistvale-free-for-all.mjs')
  const v=read('./mistvale-v138-ffa.mjs')
  const one=ffa.slice(ffa.indexOf('const maps='),ffa.indexOf('// The learned commanders'))
  const two=v.slice(v.indexOf('export function open('),v.indexOf('export function play('))
  const code=(one+'\n'+two).replaceAll('export function ','function ')
  assert.doesNotMatch(code,/\b(?:import|export|require)\b/)
  return '(()=>{const M=globalThis.MV;'+code+'\nglobalThis.openTestGame=open})()'
}
async function launch(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({channel,headless:true,args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No Chromium browser available')
}
export async function run(verify,n,multi=false,stop=false,credit=false,retain=false){
  credit=credit||retain
  stop=stop||credit
  const bundle=await (retain?packRetain:credit?packCredit:stop?packStop:pack)(n,verify),script=referee()
  const m=multi?get(join(root,credit?'map-1':'map-0'),'ticket').m:census().maps.find(t=>t.i===8278)
  const seat=credit&&multi?1:0,rt=runtime()
  let one
  try{
    one=game(rt,m,seat,stop?guarded:player,bundle.weights)
    eq(audit(rt,m,one,seat).repairs,0)
  }finally{rt.close()}
  const probes=[]
  for(let j=0;j<n;j++)for(const r of get(join(root,'map-'+j),'labels'))probes.push([{v:r.v,k:r.k}])
  const decisions=[]
  if(stop)for(let j=0;j<n;j++)for(const r of get(join(stopRoot,'map-'+j),'rows'))for(const t of r.changes)decisions.push(t.v)
  const browser=await launch()
  try{
    const outside=[],errors=[]
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.setDefaultTimeout(120000)
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(join(bundle.folder,retain?retainFile:credit?creditFile:stop?stopFile:file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(await page.locator('meta[name="mistvale-rung-model"]').getAttribute('content'),bundle.manifest.student)
    const direct=await page.evaluate(probes=>{
      const M=globalThis.MV,api=globalThis.MistvaleRung
      const v=M.createExpedition({sides:2,race:3,seed:925914701,mode:'city',size:3,richness:3,project:'trade',
        buildings:2,difficulty:2,length:1,fog:'all',victory:'leaders'})
      const a=api.driver(M)(v).next(v)
      return {offline:!navigator.onLine,legal:!!M.act(v,a),choices:probes.map(t=>api.scoreContinuation(t))}
    },probes)
    eq(JSON.stringify(direct),JSON.stringify({offline:true,legal:true,choices:probes.map(t=>choose(bundle.weights,t))}))
    if(stop)eq(await page.evaluate(xs=>xs.map(x=>globalThis.MistvaleRung.allow(x)),decisions),
      decisions.map(x=>accept(bundle.weights.stop,x)))
    await page.addScriptTag({content:script})
    const d=one.data
    const test=await page.evaluate(({config,seat,trace})=>{
      const M=globalThis.MV,api=globalThis.MistvaleRung,g=globalThis.openTestGame(config)
      const orders=[],controlled=[]
      let offset,turn,prior,orphan=false
      const begin=api.driver(M,t=>orders.push({...t,stage:'command/'+t.stage,offset}))
      try{
        g.s.rng=g.s.rng>>>0
        const combat=g.s.rng
        for(const [i,[k,r,a]] of trace.entries()){
          if(g.side!==k||g.s.round!==r)throw Error('Wrong turn '+i)
          offset=i
          if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
            orphan=true;g.remnantTurns[k]++
          }
          let order=a
          if(!orphan&&k===seat){
            const v=g.view()
            v.config.seed=0
            if(r!==prior){turn=begin(v);prior=r}
            order=turn.next(v)
            if(JSON.stringify(order)!==JSON.stringify(a))throw Error('Policy mismatch at '+i+' '+JSON.stringify({order,a}))
            controlled.push(i)
          }
          if(!g.act(order))throw Error('Rejected at '+i)
          if(g.side!==k||order.kind==='end')orphan=false
        }
        return {orders,controlled,result:g.result(),combat,opening:begin.choice()}
      }finally{g.dispose()}
    },{config:m.config,seat,trace:d.trace})
    eq([outside,errors],[[],[]])
    eq(test.combat,d.combat)
    eq(test.opening,one.openings[seat])
    eq(JSON.parse(JSON.stringify(test.orders)),JSON.parse(JSON.stringify(one.orders[seat])))
    eq(JSON.parse(JSON.stringify(test.result)),JSON.parse(JSON.stringify(d.result)))
    assert.ok(test.controlled.length)
    const report={revision,key:bundle.key,student:bundle.manifest.student,referee:sha(script),version:browser.version(),
      n,i:m.i,seat,commands:test.controlled.length,total:d.trace.length,trace:d.hash,
      changes:test.orders.filter(t=>t.stage==='command/rung').map(t=>[t.level,t.offset,t.k]),
      result:digest(d.result),orders:digest(test.orders),probes:probes.length,offline:true,outside,errors}
    report.guardProbes=decisions.length
    report.terminal=terminal(d,seat)
    if(multi&&retain&&n===2){
      const r=get(join(corrected,'map-1'),'rows').find(r=>r.seat===seat)
      eq([r.test.same,r.goal.res,r.goal.n],[true,report.terminal,report.changes.length])
      assert.ok(report.terminal.win)
    }
    if(multi&&n===1&&!stop)assert.ok(report.changes.length>=2,'No repeated change in the known fixture')
    save(bundle.folder,'check-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
    console.log(JSON.stringify(report))
  }finally{await browser.close()}
}
if(import.meta.main)await run(cli(),Number(process.argv[3]),...['--multi','--stop','--credit','--retain'].map(x=>process.argv.includes(x)))
