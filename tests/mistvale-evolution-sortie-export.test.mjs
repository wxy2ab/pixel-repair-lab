import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {sortie} from '../scripts/mistvale-evolution-sortie.mjs'
import {chooseSortie} from '../scripts/mistvale-evolution-sortie-rules.mjs'
import {installSortie} from '../scripts/mistvale-evolution-sortie-runtime.mjs'
import {exportSortie} from '../scripts/mistvale-evolution-sortie-export.mjs'
import {click,offline,saved} from './mistvale-browser.mjs'

const candidate={...empty(),sortie:{split:'tight',yes:'advance',no:null}}
const config={sides:2,race:0,size:3,mode:'war',length:1,seed:131163,difficulty:2,
  victory:'eliminate',townLimits:{actions:1}}
const key='mistvale:expedition:v1'
const exporter=fileURLToPath(new URL('../scripts/mistvale-evolution-sortie-export.mjs',import.meta.url))
function scratch(t){
  const dir=mkdtempSync(join(tmpdir(),'mistvale-sortie-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}

test('Only an empty policy with a validated sortie can be published to a separate HTML file',t=>{
  const dir=scratch(t),out=join(dir,'existing.html')
  writeFileSync(out,'earlier experiment')
  for(const bad of [empty(),{...candidate,stage:1},{...candidate,schema:2},
    {...candidate,heads:{strategy:{trees:[1],margin:0}}},{...candidate,program:null},
    {...candidate,note:'</script>'},{...candidate,sortie:{...candidate.sortie,split:'seed'}},
    {...candidate,sortie:{...candidate.sortie,no:'rush'}},
    {...candidate,sortie:{...candidate.sortie,yes:'</script>'}},
    {...candidate,sortie:{...candidate.sortie,round:3}}])
    assert.throws(()=>exportSortie(bad,out),assert.AssertionError)
  assert.throws(()=>exportSortie(candidate,join(dir,'bad.txt')),/HTML destination/)
  const template=new URL('../release/Mistvale.html',import.meta.url)
  assert.throws(()=>exportSortie(candidate,template),/separate from release/)
  assert.throws(()=>exportSortie(candidate,out),/different experiment/)
  assert.equal(readFileSync(out,'utf8'),'earlier experiment')
})

function simulate(initial,weights,through){
  const api=Object.create(M),memory={},triggers=[],orders=[]
  installSortie(api,(live,params)=>{
    const mode=chooseSortie(api,live,params)
    if(mode)triggers.push([live.round,mode])
    return mode
  },sortie)
  let s=structuredClone(initial)
  while(s.round<=through&&s.phase==='playing'){
    const {side,round}=s,driver=side?null:api.v1313Turn(s,{memory,weights})
    for(let n=0;;n++){
      assert.ok(n<512)
      const action=driver?driver.next(s):M.ai(s)
      if(!side)orders.push([round,action])
      const after=structuredClone(s)
      assert.ok(action&&M.act(after,action))
      s=after
      if(s.phase!=='playing'||s.side!==side||s.round!==round||action.kind==='end')break
    }
  }
  assert.equal(s.round,through+1)
  return {orders:JSON.parse(JSON.stringify(orders)),triggers,rng:s.rng}
}

// Run in the exported page. Put a low-health archer exactly one move from
// a fortified village and hide just that hex. No live campaign is changed.
function fortCheck(config){
  const s=MV.createExpedition({...config,seed:135,fog:'all'})
  const p={x:25,y:13,z:0},i=p.y*MV.mapOf(s).w+p.x
  const u=s.units.find(t=>!t.side&&t.type==='archer')
  Object.assign(u,{hp:7,mp:4,x:25,y:9})
  Object.assign(s.units.find(t=>t.side&&t.type==='leader'),{x:25,y:16})
  s.fog=s.fog.map(mask=>mask&&'0'.repeat(mask.length))
  s.fog[0]=s.fog[0].slice(0,i)+'1'+s.fog[0].slice(i+1)
  s.villages['25,13']=1
  s.eco.forts['0:25,13']={side:1,level:1}
  const inspect=live=>({
    views:[MV.strategyView(live),MV.strategyFork(live,1),MV.v4Visible(live)].map(v=>MV.fortLevel(v,p)),
    allowed:MV.moves(live,u.id,true).some(q=>!MV.distance(q,p))
  })
  const visible=structuredClone(s)
  visible.fog[0]='0'.repeat(s.fog[0].length)
  const hidden=inspect(s),known=inspect(visible)
  const controllers=[]
  const read=MV.v4Visible
  try{
    for(const version of ['v1312','v1313']){
      const observations=[]
      MV.v4Visible=live=>{
        const v=read(live)
        if(!MV.explored(live,p))observations.push(MV.fortLevel(v,p))
        return v
      }
      const board=structuredClone(s)
      const driver=MV[version+'Turn'](board,{...MV[version+'Model'],memory:{}})
      driver.next(board)
      controllers.push(observations.length>0&&observations.every(n=>n===0))
    }
  }finally{MV.v4Visible=read}
  const level=MV.fortLevel(s,p)
  const events=MV.act(s,{kind:'move',id:u.id,...p})
  return {hidden,known,controllers,level,damage:events.find(e=>e.kind==='defense')?.damage,
    defeated:events.some(e=>e.kind==='death'&&e.id===u.id)}
}

test('Offline Chromium plays six full rounds with the same one-time sortie and subsequent orders as Node',
  {timeout:480000},async t=>{
    const dir=scratch(t),page=await offline(t,true)
    if(!page)return
    page.setDefaultTimeout(180000)
    page.setDefaultNavigationTimeout(180000)
    const json=join(dir,'candidate.json'),out=join(dir,'experiment','sortie.html')
    writeFileSync(json,JSON.stringify(candidate))
    execFileSync(process.execPath,[exporter,'--candidate',json,'--out',out],{windowsHide:true,timeout:120000})
    await page.goto(pathToFileURL(out).href)
    await page.waitForFunction(()=>window.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model),{version:'13.auto',weights:candidate})
    assert.deepEqual(await page.evaluate(fortCheck,config),{
      hidden:{views:[0,0,0],allowed:true},known:{views:[1,1,1],allowed:false},
      controllers:[true,true],level:1,damage:7,defeated:true
    })
    t.after(installKnownForts(M))
    await page.evaluate(({config,key})=>{
      const state=MV.createExpedition(config)
      localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:state,state,log:[]}))
      localStorage.setItem('mistvale:mode','expedition')
      localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'zh',superPilot:true,quiet:true,heroMode:'assist'}))
    },{config,key})
    await page.reload()
    await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
    const {state}=await saved(page,key)
    const expected=simulate(state,candidate,6),control=simulate(state,empty(),3)
    assert.deepEqual(expected.triggers,[[2,'rally']])
    const turn=(run,r)=>run.orders.filter(([round])=>round===r)
    assert.deepEqual(turn(expected,1),turn(control,1))
    assert.notDeepEqual(turn(expected,2),turn(control,2))

    await click(page,'autoplay')
    await page.locator('[data-do="largeMap"]').tap()
    const button=page.locator('[data-do="largeModel:1313"]')
    assert.equal(await button.textContent(),'前压实验')
    await button.tap()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    await page.evaluate(()=>{
      window.orders=[]
      const turn=MV.v1313Turn
      MV.v1313Turn=async(...args)=>{
        if(args[1]!==MV.v1313Model)throw Error('Unexpected controller')
        const driver=await turn(...args)
        return {...driver,next(live){
          const action=driver.next(live)
          window.orders.push([live.round,action])
          return action
        }}
      }
    })
    for(let round=1;round<=6;round++){
      if(round>1)await click(page,'autoplay')
      await click(page,'auto:once')
      await page.waitForFunction(next=>MV.board.s.round===next&&!MV.board.s.side&&
        document.querySelector('[data-do="autoplay"]:enabled'),round+1)
      const actual=await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders.splice(0))))
      assert.deepEqual(actual,turn(expected,round),'Different player orders on round '+round)
    }
    assert.equal(await page.evaluate(()=>MV.board.s.rng),expected.rng)
    assert.equal(await page.evaluate(()=>MV.valid(MV.board.s)),true)
  })
