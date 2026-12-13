import assert from 'node:assert/strict'
import test from 'node:test'
import {offline,click,saved} from './mistvale-browser.mjs'

const key='mistvale:dusk:v1'
const noAnimation=page=>page.waitForFunction(()=>!MV.board.effect&&document.querySelector('[data-do=autoplay]:enabled'))

test('Cinder can order a return directly on the board and resume with the seal spent',async t=>{
  const page=await offline(t)
  if(!page)return
  await click(page,'chronicles')
  await click(page,'chronicle:dusk')
  await click(page,'beginChronicle:dusk')
  await click(page,'close')
  await click(page,'recruit')
  assert.match(await page.locator('dialog').innerText(),/骸骨守卫/)
  assert.doesNotMatch(await page.locator('dialog').innerText(),/王国步兵/)
  await click(page,'close')
  async function tile(x,y){
    const p=await page.evaluate(([x,y])=>{
      const b=MV.board,r=b.el.getBoundingClientRect(),p=MV.center(x,y)
      return [r.left+b.x+p.x*b.scale,r.top+b.y+p.y*b.scale]
    },[x,y])
    await page.mouse.click(...p)
  }
  await tile(5,4)
  await tile(8,3)
  await click(page,'recall')
  await noAnimation(page)
  const first=await saved(page,key)
  assert.equal(first.state.quest.mask,1)
  assert.equal(first.state.echo.spent,3)
  await page.reload()
  await noAnimation(page)
  assert.equal(await page.locator('#actions [data-do=recall]').count(),0)
  assert.deepEqual((await saved(page,key)).state,first.state)
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)))
})

test('a touch player can operate the coin press with earned steam through a reload',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const result=await page.evaluate(key=>{
    const initial=MV.startBook('dusk',3,1,2027)
    const state=structuredClone(initial)
    for(let n=0;n<250&&state.quest.steam<2&&state.phase==='playing';n++){
      const cmd=MV.ai(state,state.side?undefined:{style:'balanced',focus:0,heroMode:'full'})
      if(!MV.act(state,cmd)||!MV.valid(state))throw Error('Invalid command '+JSON.stringify(cmd))
    }
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:3,initial,state,log:[]}))
    localStorage.setItem('mistvale:mode','dusk')
    return state.quest
  },key)
  assert.ok(result.steam>=2)
  await page.reload()
  await page.locator('#objective').tap()
  assert.equal(await page.locator('.die-board span').count(),35)
  assert.ok(await page.locator('dialog.report').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await page.locator('[data-do="dial:1"]').tap()
  await page.waitForFunction(()=>MV.board.s.quest.pair[0]===1)
  const pressed=await saved(page,key)
  assert.deepEqual(pressed.state.quest.pair,[1,33])
  assert.equal(pressed.state.quest.steam,result.steam-1)
  await page.reload()
  await page.locator('#objective').tap()
  await page.locator('[data-do="dial:4"]').tap()
  await page.waitForFunction(()=>MV.board.s.quest.pair[0]===0)
  const reset=await saved(page,key)
  assert.equal(reset.state.quest.steam,result.steam-1)
  assert.deepEqual(reset.state.quest.pair,[0,34])
})

test('both Duskborn outcomes survive a save and display the chosen ending',async t=>{
  const page=await offline(t)
  if(!page)return
  for(const fork of [0,1]){
    const expected=await page.evaluate(([key,fork])=>{
      const initial=MV.startBook('dusk',11,1,2026),s=structuredClone(initial)
      const p=MV.mapOf(s).landmarks[fork]
      for(const cmd of [{kind:'move',id:1,x:p.x,y:p.y},{kind:'recall',id:1}]){
        if(!MV.act(s,cmd))throw Error('Illegal choice')
      }
      for(let n=0;n<950&&s.phase==='playing';n++){
        if(!MV.act(s,MV.ai(s,s.side?undefined:{style:'balanced',heroMode:'full',focus:0})))throw Error('Bad turn')
      }
      if(s.phase!=='won'||!MV.valid(s))throw Error('Expected a complete route')
      localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:3,initial,state:s,log:[]}))
      localStorage.setItem('mistvale:mode','dusk')
      return MV.books.dusk.outro(s).zh
    },[key,fork])
    await page.reload()
    assert.ok((await page.locator('dialog.result').innerText()).includes(expected))
    assert.equal(await page.locator('dialog.result [data-do=advance]').count(),0)
    assert.equal((await saved(page,key)).state.quest.path,fork+1)
  }
})
