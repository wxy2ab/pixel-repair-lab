import assert from 'node:assert/strict'
import test from 'node:test'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {exportOffline} from '../scripts/mistvale-v13-auto-export.mjs'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import '../scripts/mistvale-evolution-policy.mjs'
import {click,offline,saved} from './mistvale-browser.mjs'

const trained=JSON.parse(readFileSync(new URL(
  '../training/mistvale/evolution/warmup/model.json',import.meta.url),'utf8'))
const mentor={mentor:1,hires:14,hall:2,industry:0,speed:8,draft:0,sale:12,limit:24}
const program={split:'sides',cut:2,left:mentor,right:null}
const weights={...trained,program}
const config={sides:2,race:0,size:3,mode:'war',length:1,seed:131163,difficulty:2,victory:'eliminate'}
const key='mistvale:expedition:v1'
function scratch(t){
  const dir=mkdtempSync(join(tmpdir(),'mistvale-evolution-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}

test('Offline export bounds program depth, public splits and parameters before replacing a copy',async t=>{
  // Exercise the portable export against a small template for malformed inputs.
  const dir=scratch(t),out=join(dir,'policy.html')
  mkdirSync(join(dir,'scripts'))
  mkdirSync(join(dir,'release'))
  for(const file of ['mistvale-v13-auto-export.mjs','mistvale-evolution-policy.mjs'])
    copyFileSync(new URL('../scripts/'+file,import.meta.url),join(dir,'scripts',file))
  writeFileSync(join(dir,'release','Mistvale.html'),'<!-- mistvale-v13-auto-model -->')
  const {exportOffline:publish}=await import(pathToFileURL(join(dir,'scripts','mistvale-v13-auto-export.mjs')))
  assert.ok(publish({...trained,program:null},out))
  assert.doesNotMatch(readFileSync(out,'utf8'),/installEvolution/)
  let deep=mentor
  for(const split of ['trade','city','eliminate','actions'])deep={split,cut:1,left:deep,right:null}
  assert.ok(publish({...trained,program:deep},out))
  const good=readFileSync(out,'utf8')
  assert.match(good,/function installEvolution/)
  assert.doesNotMatch(good,/import |export function/)
  for(const bad of [
    false,[],{},'program',{...program,left:deep},{...program,split:'seed'},
    {...program,cut:Infinity},{...program,right:undefined},{...mentor,limit:0},
    {...mentor,speed:1.5},{...mentor,sale:-1},{...mentor,hires:33},{...mentor,mentor:'1'},
    {...mentor,hall:5},{...mentor,industry:3},{...mentor,draft:2}
  ]){
    assert.throws(()=>publish({...trained,program:bad},out),/Invalid Mistvale program/)
    assert.equal(readFileSync(out,'utf8'),good)
  }
})

function firstTurn(state,weights){
  const s=structuredClone(state),pilot=M.v1313Turn(s,{weights}),orders=[]
  while(!s.side&&s.round===1&&s.phase==='playing'){
    const action=pilot.next(s)
    assert.ok(action&&M.act(s,action))
    orders.push(action)
    assert.ok(orders.length<512)
  }
  return JSON.parse(JSON.stringify(orders))
}

test('Public rules choose the program, null branches keep the fitted policy and cancellation stops orders',async()=>{
  const two=M.createExpedition(config),three=M.createExpedition({...config,sides:3})
  assert.deepEqual(M.evolutionContext(two),{sides:2,actions:0,city:0,eliminate:1,trade:0})
  assert.equal(M.evolutionProgram(program,M.evolutionContext(two)),mentor)
  assert.equal(M.evolutionProgram(program,M.evolutionContext(three)),null)
  assert.deepEqual(firstTurn(three,weights),firstTurn(three,trained))
  assert.notDeepEqual(firstTurn(two,weights),firstTurn(two,trained))
  let running=true
  const pilot=await M.v1313Turn(two,{weights},true,()=>running)
  running=false
  assert.equal(pilot.next(two),null)
  assert.equal(await M.v1313Turn(two,{weights},true,()=>false),null)
})

test('The offline mobile controller executes the same full opening as Node with both program and fitted heads',async t=>{
  const dir=scratch(t),page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  const out=pathToFileURL(join(dir,'champion.html'))
  assert.ok(exportOffline(weights,out))
  await page.goto(out.href)
  await page.waitForFunction(()=>window.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  assert.deepEqual(await page.evaluate(()=>MV.v1313Model),{version:'13.auto',weights})
  await page.evaluate(({config,key})=>{
    const state=MV.createExpedition(config)
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:state,state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'zh',superPilot:true,quiet:true,heroMode:'assist'}))
  },{config,key})
  await page.reload()
  await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
  const {state}=await saved(page,key)
  const orders=firstTurn(state,weights)
  assert.deepEqual(orders[0],{kind:'economy',op:'build',type:'academy'})
  assert.ok(orders.some(a=>a.kind==='use'&&a.item==='medal'))
  assert.deepEqual(await page.evaluate(()=>MV.evolutionContext(MV.board.s)),M.evolutionContext(state))
  await click(page,'autoplay')
  await page.locator('[data-do="largeMap"]').tap()
  const button=page.locator('[data-do="largeModel:1313"]')
  await button.tap()
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    window.orders=[]
    const turn=MV.v1313Turn
    MV.v1313Turn=async(...args)=>{
      if(args[1]!==MV.v1313Model)throw Error('Unexpected controller')
      const pilot=await turn(...args)
      return {next(state){
        const action=pilot.next(state)
        window.orders.push(action)
        return action
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),orders)
  assert.equal(await page.evaluate(()=>MV.valid(MV.board.s)),true)
})

test('The offline model spends only one strategic edit across cloned board states',async t=>{
  const dir=scratch(t),page=await offline(t,true)
  if(!page)return
  const out=pathToFileURL(join(dir,'bounded.html'))
  const candidate={...trained,strategyLimit:1}
  assert.ok(exportOffline(candidate,out))
  page.setDefaultTimeout(60000)
  await page.goto(out.href)
  await page.waitForFunction(()=>window.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights),candidate)
  // Keep the opening position fixed to isolate memory carry from the
  // outcome of intervening commands. Test actual complete games separately.
  const edits=await page.evaluate(config=>{
    let state=MV.createExpedition(config)
    const {weights}=MV.v1313Model,changes=[]
    for(let round=1;round<=15;round++){
      const copy=structuredClone(state)
      copy.round=round
      MV.v1313Carry(state,copy)
      state=copy
      MV.v1313Turn(state,{weights,decide(kind,options,pick){
        if(kind==='strategy')changes.push([round,MV.v13AutoPick(kind,options,weights),pick])
        return pick
      }})
    }
    return changes
  },config)
  assert.deepEqual(edits,[[5,3,3],[10,3,0],[15,1,0]])
})
