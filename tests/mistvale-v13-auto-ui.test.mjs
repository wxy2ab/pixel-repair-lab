import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {exportOffline} from '../scripts/mistvale-v13-auto-export.mjs'
import {click,offline,saved} from './mistvale-browser.mjs'

const key='mistvale:expedition:v1'
const baseline={schema:1,stage:0,heads:{}}
const trained={schema:1,stage:17,heads:{
  assist:{trees:[['achoice_buff',.5,-1,1]],margin:.05}
},note:'</script><script>globalThis.injection=true</script>\u2028$&'}
function directory(t){
  const dir=mkdtempSync(join(tmpdir(),'mistvale-auto-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}

test('An extracted trainer can skip the offline game. The CLI protects the template and replaces only a valid export',async t=>{
  const dir=directory(t),script=join(dir,'scripts','export.mjs')
  mkdirSync(join(dir,'scripts'))
  copyFileSync(new URL('../scripts/mistvale-v13-auto-export.mjs',import.meta.url),script)
  const {exportOffline:publish}=await import(pathToFileURL(script).href)
  const template=join(dir,'release','Mistvale.html'),out=join(dir,'exports','champion.html')
  assert.equal(publish(baseline,out),false)
  mkdirSync(join(dir,'release'))
  writeFileSync(template,'old version')
  assert.equal(publish(baseline,out),false)
  const source='<body><!-- mistvale-v13-auto-model --></body>'
  writeFileSync(template,source)
  assert.throws(()=>publish(baseline,template),/separate HTML/)
  assert.equal(readFileSync(template,'utf8'),source)
  assert.equal(publish(baseline,out),true)
  const original=readFileSync(out,'utf8')
  assert.match(original,/"stage":0/)
  for(const bad of [null,{...trained,stage:-1},{...trained,heads:{assist:{margin:0,trees:[['x',1,null]]}}}]){
    assert.throws(()=>publish(bad,out),/Invalid Mistvale/)
    assert.equal(readFileSync(out,'utf8'),original)
  }
  const input=join(dir,'model.json')
  writeFileSync(input,JSON.stringify(trained))
  const result=spawnSync(process.execPath,[script,input,out],{encoding:'utf8',windowsHide:true})
  assert.equal(result.status,0,result.stderr)
  const html=readFileSync(out,'utf8')
  assert.equal(html.match(/<\/script>/g)?.length,1)
  assert.match(html,/"stage":17/)
  assert.deepEqual(readdirSync(join(dir,'exports')),['champion.html'])
})

async function prepare(page,lang){
  await page.evaluate(({key,lang})=>{
    const state=MV.createExpedition({sides:2,race:0,size:3,mode:'war',length:1,seed:131163,
      difficulty:2,victory:'eliminate'})
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:state,state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,superPilot:true,quiet:true,heroMode:'assist'}))
  },{key,lang})
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===131163)
  await click(page,'autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),11)
  return page.locator('[data-do="largeModel:1313"]')
}

test('Only self-trained copies show the extra controller. Offline play matches Node and remains opt-in',async t=>{
  const dir=directory(t),page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  assert.equal(await (await prepare(page,'zh')).count(),0)
  const out=pathToFileURL(join(dir,'champion.html'))
  for(const [weights,lang,text] of [[baseline,'zh','自训模型 V13.12'],[trained,'en','Self-trained #17']]){
    assert.ok(exportOffline(weights,out))
    await page.goto(out.href)
    await page.waitForFunction(()=>window.MV?.board?.s&&MV.board.scale>0)
    const button=await prepare(page,lang)
    assert.equal((await button.innerText()).trim(),text)
    assert.ok(await button.evaluate(b=>b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1))
    assert.equal(await page.evaluate(()=>!!window.injection),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model),{version:'13.auto',weights})
    assert.equal(await page.evaluate(()=>MV.v13AutoPick('assist',
      [{x:{}},{x:{choice_buff:1}}],MV.v1313Model.weights)),weights.stage?1:0)
    await button.tap()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    assert.equal(await page.evaluate(()=>MV.qTrial),1313)
  }
  const {M}=await import('../scripts/mistvale-v13-auto-search.mjs')
  const {state}=await saved(page,key)
  const pilot=M.v1313Turn(state,{weights:trained}),orders=[]
  while(!state.side&&state.round===1&&state.phase==='playing'){
    const action=pilot.next(state)
    assert.ok(action&&M.act(state,action))
    orders.push(action)
    assert.ok(orders.length<512)
  }
  await page.evaluate(()=>{
    window.orders=[]
    const turn=MV.v1313Turn
    MV.v1313Turn=async(...args)=>{
      if(args[1]!==MV.v1313Model)throw Error('Unexpected model')
      const pilot=await turn(...args)
      return {next(v){
        const action=pilot.next(v)
        window.orders.push(action)
        return action
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(window.orders))),JSON.parse(JSON.stringify(orders)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/qTrial|v1313|largeModel/.test(JSON.stringify(localStorage))))
})
