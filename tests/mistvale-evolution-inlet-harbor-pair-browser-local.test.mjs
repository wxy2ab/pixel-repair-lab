import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import test from 'node:test'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {neutral,save,sandbox,sha} from '../scripts/mistvale-evolution-inlet-harbor-pair-web.mjs'
import {pack,frozen,validate} from '../scripts/mistvale-evolution-inlet-harbor-pair-web-local.mjs'
import {chance,select} from '../scripts/mistvale-evolution-inlet-harbor-pair-policy.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {chromium}=await import('@playwright/test')
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const {key,folder,receipt,live,js}=pack(frozen(),true)
const cases=[
  {seed:925391056,sides:2,race:5,mode:'city',victory:'eliminate',fog:'partial',richness:2,project:'either',buildings:5,
    townLimits:{actions:4,trade:1,craft:2,project:2}},
  {seed:925181598,sides:3,race:4,mode:'city',victory:'leaders',fog:'all',richness:3,project:'off',buildings:4,
    townLimits:{actions:4,trade:1,craft:2,build:1}},
  {seed:927171449,sides:4,race:4,mode:'war',victory:'leaders',fog:'all',richness:3,
    townLimits:{actions:3,trade:1,train:2,craft:1}}
]
test('portable packer accepts new live forests but rejects malformed thresholds, labels and widths',()=>{
  const model=structuredClone(live)
  model.baseline.trees.pop()
  for(const group of Object.values(model.groups))group.search=[{private:'excluded'}]
  const clean=validate(model)
  assert.ok(!JSON.stringify(clean).includes('excluded'))
  eq(clean.baseline.trees.length,live.baseline.trees.length-1)
  model.groups.multi.live[0].trees[0].splits[0][0]=464
  assert.throws(()=>validate(model))
  const wrong=structuredClone(live)
  wrong.names.matrix[9]='outcome'
  assert.throws(()=>validate(wrong))
  const wide=structuredClone(live)
  wide.baseline.nx++
  assert.throws(()=>validate(wide))
})

async function headless(){
  for(const channel of [undefined,'chrome','msedge']){
    try{return await chromium.launch({headless:true,channel,args:['--disable-background-networking','--disable-component-update']})}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  throw Error('No local Chromium')
}
async function turn(page,config){
  await page.evaluate(config=>{
    const state=MV.createExpedition({...config,difficulty:2,length:1,size:4})
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:state,state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'zh',superPilot:true,quiet:true,heroMode:'assist'}))
  },config)
  await page.reload()
  await page.waitForFunction(seed=>globalThis.MV?.board?.s?.config?.seed===seed,config.seed)
  eq(await page.evaluate(()=>[navigator.onLine,MV.qTrial===1313,typeof MV.board.s.seat,typeof MV.board.s.ffaId]),
    [false,false,'undefined','undefined'])
  const button=key=>page.locator('[data-do="'+key+'"]:visible').first()
  await button('autoplay').click()
  eq(await button('largeMap').getAttribute('aria-checked'),'false')
  await button('largeMap').click()
  eq((await button('largeModel:1313').innerText()).trim(),'港湾开局研究版')
  await button('largeModel:1313').click()
  eq(await button('largeModel:1313').getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    const turn=MV.v1313Turn
    globalThis.trial={calls:[],votes:[]}
    MV.v1313Turn=async(...args)=>{
      if(args[1]!==MV.v1313Model||MV.qTrial!==1313)throw Error('Wrong model')
      const driver=await turn(...args)
      const next=driver.next.bind(driver)
      driver.next=s=>{
        const a=next(s)
        trial.calls.push({round:s.round,route:driver.route,action:a})
        trial.votes.push(...driver.sentryVote.filter(t=>t.stage==='routing'))
        return a
      }
      return driver
    }
  })
  await button('auto:once').click()
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  const {calls,votes,valid}=await page.evaluate(()=>({...trial,valid:MV.valid(MV.board.s)}))
  eq([valid,calls.at(-1).action.kind,votes.length],[true,'end',1])
  const {fields,c,arm,incumbent}=votes[0]
  eq([fields.length,c.n,c.first],[464,config.sides,1])
  assert.ok(calls.every(t=>t.round===1&&t.action&&t.route===arm))
  const named=(keys,offset)=>Object.fromEntries(keys.map((k,i)=>[k,fields[i+offset]]))
  const x=named(live.names.board,27),m=named(live.names.matrix,215)
  const scores=chance(live,c,x,m)
  eq(select(scores,incumbent,neutral),arm)
  eq(JSON.stringify(sandbox(js).infer(c,x,m)),JSON.stringify({arm,incumbent,scores}))
  return {seed:config.seed,n:c.n,fog:c.fog,arm,incumbent,fields:fields.length,commands:calls.length,
    input:digest(fields),orders:digest(calls),predictions:digest(scores),valid}
}
test('ordinary expeditions use genuine opening probabilities and select a different policy offline',async t=>{
  const browser=await headless(),matches=[],errors=[]
  try{
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1380,height:960}})
    await ctx.route(/^https?:/,r=>r.abort('internetdisconnected'))
    const page=await ctx.newPage()
    page.on('request',r=>{if(!/^(?:file|blob|data):/.test(r.url()))errors.push(r.url())})
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.setDefaultTimeout(60000)
    await page.goto(pathToFileURL(join(folder,receipt.file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    eq(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    for(const c of cases){
      const r=await turn(page,c)
      t.diagnostic(JSON.stringify(r))
      matches.push(r)
    }
    eq(errors,[])
    const changes=matches.filter(r=>r.arm!==r.incumbent).length
    assert.ok(changes>0)
    const report={revision,key,chromium:browser.version(),offline:true,external:0,errors,changes,matches}
    if(process.env.HARBOR_RECORD==='1')save(folder,'browser-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',false)
  }finally{await browser.close()}
})
