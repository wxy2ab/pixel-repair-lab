import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {offline,click} from './mistvale-browser.mjs'

const cli=fileURLToPath(new URL('../scripts/simulate-mistvale.mjs',import.meta.url))
const run=(...args)=>spawnSync(process.execPath,[cli,'--suite','random','--mode','war','--sides','2',
  '--seed','431097103','--json',...args],{encoding:'utf8'})

const versions=[5,6]
for(const version of versions)test('V'+version+' CLI requires an independent balanced super trial with assisted heroes',()=>{
  const flag='--v'+version
  for(const args of [[],['--super','--v4'],['--super',version===5?'--v6':'--v5'],['--super','--company'],['--super','--q'],
    ['--super','--experimental'],['--super','--style','warden'],['--super','--heroes','full']]){
    const result=run(flag,...args)
    assert.notEqual(result.status,0)
    assert.match(result.stderr,new RegExp('Choose one of .*'+flag+'|Use '+flag+' with --super'))
  }
})

test('V5 and V6 CLI report their trial while using the V3 fallback on a generated expedition',()=>{
  const simulate=flag=>{
    const result=run('--super','--verify',flag)
    assert.equal(result.status,0,result.stderr)
    return JSON.parse(result.stdout)
  }
  const company=simulate('--company')
  assert.equal(company.qTrial,3)
  for(const version of versions){
    const current=simulate('--v'+version)
    assert.equal(current.qTrial,version)
    assert.ok(Object.keys(current.total.qPlans).length)
    assert.deepEqual(current.total.qPlans,company.total.qPlans)
    assert.deepEqual(current.total.commands,company.total.commands)
  }
})

for(const version of versions)test('offline opt-in probes V'+version+' once on blue and falls back directly to V3 without saving the flag',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await page.evaluate(()=>{
    const state=MV.createExpedition({length:1,mode:'war',size:1,sides:2,seed:431097103})
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({
      version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[],
    }))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({superPilot:true,quiet:true,heroMode:'assist'}))
  })
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===431097103)
  const off=await page.evaluate(version=>{
    const key='v'+version+'Turn',original=MV[key],before=!MV.qTrial
    const calls=window.trialCalls=[]
    MV.qTrial=version
    MV[key]=(s,model,search,running)=>{
      calls.push(['v'+version,s.side,search,running()])
      return original(s,model,search,running)
    }
    MV.v4Turn=()=>{throw Error('Unexpected V4 fallback')}
    MV.companyTurn=s=>{
      calls.push(['v3',s.side])
      return {next:()=>({kind:'end'})}
    }
    MV.ai=()=>({kind:'end'})
    MV.superPlan=()=>({action:{kind:'end'}})
    return before
  },version)
  assert.ok(off)
  await click(page,'autoplay')
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  const info=await page.evaluate(()=>({
    calls:window.trialCalls,valid:MV.valid(MV.board.s),
    hidden:!/qTrial|v[56]Turn|v[56]Model|Q 值/i.test(JSON.stringify(localStorage)+document.body.innerText),
  }))
  assert.deepEqual(info.calls,[['v'+version,0,true,true],['v3',0]])
  assert.ok(info.valid&&info.hidden)
  await page.reload()
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  if(version===6){
    // Cancel while the additional end-of-turn simulation is suspended.
    await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===431097103)
    const before=await page.evaluate(()=>{
      MV.qTrial=6
      MV.superPlan=()=>({action:{kind:'end'}})
      MV.v6Turn=()=>({
        next(){throw Error('Unexpected synchronous order')},
        nextAsync(s,running){
          return new Promise(resolve=>{
            window.finishOrder=()=>{
              const active=running()
              resolve({kind:'end'})
              return active
            }
          })
        },
      })
      return JSON.stringify(MV.board.s)
    })
    await click(page,'autoplay')
    await click(page,'auto:once')
    await page.waitForFunction(()=>typeof window.finishOrder==='function')
    await click(page,'stop')
    assert.equal(await page.evaluate(()=>window.finishOrder()),false)
    assert.equal(await page.evaluate(()=>JSON.stringify(MV.board.s)),before)
  }
})

// Run the identical command loop in Node and the offline browser. Only the
// browser needs to install the generated training map and yield during search.
async function blueTurn({s,map,version}){
  const M=globalThis.MV
  if(map){
    M.qTrial=version
    s.chapter=M.chapters.length
    M.chapters.push(map)
  }
  try{
    if(!M.v5Model)throw Error('Missing V5 model')
    const campaignTurn=M['v'+(map?M.qTrial:version)+'Turn']
    const turn=await (map?campaignTurn(s,undefined,true,()=>true):campaignTurn(s))
    const next=current=>map&&version===6?turn.nextAsync(current,()=>true):turn.next(current)
    const commands=[],round=s.round
    while(s.phase==='playing'&&!s.side&&s.round===round){
      const cmd=await next(s)
      s=structuredClone(s)
      if(!cmd||!M.act(s,cmd)||commands.length>6*s.units.length+150)throw Error('Invalid V'+version+' order')
      commands.push(cmd)
    }
    if((await next(s))!==null||!M.valid(s))throw Error('Invalid V'+version+' turn boundary')
    return JSON.parse(JSON.stringify({index:turn.index,variant:turn.variant,samples:turn.samples,commands,state:s}))
  }finally{
    if(map){M.chapters.pop();delete M.qTrial}
  }
}

for(const version of versions)test('offline V'+version+' search and all blue commands agree with Node on generated defense drills',async t=>{
  const {M}=await import('../scripts/mistvale-v5-runtime.mjs')
  // Compare against the same shared balance rules used by the live page.
  await import('../games/mistvale/v12-balance.js')
  if(version===6){
    await import('../games/mistvale/v6-ice.js')
    await import('../games/mistvale/v6-policy.js')
  }
  const {challenge}=await import('../scripts/mistvale-v5-drills.mjs')
  const page=await offline(t,true)
  if(!page)return
  for(const i of [0,1]){
    const {s}=challenge(i)
    const expected=await blueTurn({s:structuredClone(s),version})
    const actual=await page.evaluate(blueTurn,{s,map:M.mapOf(s),version})
    assert.ok(expected.commands.length)
    assert.deepEqual(actual,expected)
  }
})
