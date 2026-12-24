// The result of a battle says why it is over. The last blow alone may look like nothing: an army goes with its lord.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {offline,click} from './mistvale-browser.mjs'

const root=new URL('../games/mistvale/',import.meta.url),drawn=['ui.js','battle-fx.js','board.js','game.js','rival-ui.js']
for(const [,file] of readFileSync(new URL('index.html',root),'utf8').matchAll(/script src="([\w-]+\.js)"/g))
  if(!drawn.includes(file))await import(new URL(file,root))
const M=globalThis.MV
const store=(initial,state)=>JSON.stringify({version:1,landRules:2,atlas:3,initial,state,log:[]})
async function resume(page,mode,key,raw,lang){
  await page.evaluate(([mode,key,raw,lang])=>{
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,fast:true}))
    localStorage.setItem(key,raw)
    localStorage.setItem('mistvale:mode',mode)
  },[mode,key,raw,lang])
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s&&MV.board.scale>0)
}
const verdict=page=>page.locator('dialog.result .verdict').allInnerTexts()

// A small expedition whose rival lord has one hit point left beside a unit of the player. The next blow is deadly.
function duel(){
  const initial=M.createExpedition({seed:1095,sides:2,mode:'war',victory:'leaders',fog:'off',size:0,race:3,richness:2,difficulty:1}),s=structuredClone(initial)
  const lord=s.units.find(u=>u.side&&u.type==='leader'),unit=s.units.find(u=>!u.side&&u.type!=='leader')
  const spot=M.neighbors(lord.x,lord.y,lord.z).find(p=>!s.units.some(u=>u.x===p.x&&u.y===p.y&&(u.z??0)===(p.z??0))&&M.canStand(s,p,unit))
  Object.assign(unit,{x:spot.x,y:spot.y,z:spot.z??0})
  lord.hp=1
  for(;;s.rng=s.rng+7919>>>0){
    const after=structuredClone(s)
    if(M.act(after,{kind:'attack',id:unit.id,target:lord.id,attack:0})&&after.phase==='won')break
  }
  assert.ok(M.valid(s))
  return {raw:store(initial,s),id:unit.id,target:{x:lord.x,y:lord.y,z:lord.z??0},rest:s.units.filter(u=>u.side).length-1}
}

test('A battle that ends with the fall of a lord says so, on the board, in the result and in the report',async t=>{
  const page=await offline(t)
  if(!page)return
  const {raw,id,target,rest}=duel()
  assert.ok(rest>1)
  for(const [lang,line] of [['zh',new RegExp('^第 1 回合 · 绯红军\\n出局 · \\S+击败领主「\\S+」，余下 '+rest+' 支部队溃散$')],
    ['en',new RegExp('^Round 1 · Crimson Host\\nOut · .+ defeated the lord, .+, and its other '+rest+' units scattered$')]]){
    await resume(page,'expedition','mistvale:expedition:v1',raw,lang)
    await page.locator(`#roster [data-do="unit:${id}"]`).click()
    await page.evaluate(p=>MV.board.onTap(p),target)
    // The lord wears a crown in the forecast, whatever its unit is called. The soldier does not.
    assert.deepEqual(await page.locator('dialog.combat .fighter').evaluateAll(list=>list.map(e=>e.querySelectorAll('.personal-seal .crown').length)),[0,1])
    await click(page,'fight')
    await page.locator('dialog.result').waitFor()
    const told=await verdict(page)
    assert.equal(told.length,1)
    assert.match(told[0],line)
    await page.reload()
    await page.locator('dialog.result').waitFor()
    assert.deepEqual(await verdict(page),told)
    await click(page,'report')
    assert.ok((await page.locator('.journal').allInnerTexts()).some(text=>text.endsWith(told[0].split('\n')[1])))
  }
  // A battle that was over before the log kept count of the armies still tells its last round.
  await page.evaluate(key=>{
    const save=JSON.parse(localStorage.getItem(key))
    for(const e of save.log)delete e.fall
    localStorage.setItem(key,JSON.stringify(save))
  },'mistvale:expedition:v1')
  await page.reload()
  await page.locator('dialog.result').waitFor()
  assert.deepEqual(await verdict(page),['Goal met in round 1'])
  assert.equal(await page.locator('dialog.result .goal-list').innerText(),'Lords 1/1')
})

test('A chapter that is won names the goal that was met',async t=>{
  const page=await offline(t)
  if(!page)return
  const initial=M.startClassic(0,1,7),s=structuredClone(initial),{goal}=M.mapOf(s)
  const held=M.mapOf(s).tiles.flatMap((row,y)=>[...row].flatMap((c,x)=>c==='v'?[M.villageKey({x,y,z:0})]:[]))
  for(const k of held)s.villages[k]=0
  // The player's turn and the enemy's pass with both villages in hand. The engine itself calls it a victory.
  for(let turn=0;turn<2;turn++)assert.ok(M.act(s,{kind:'end'}))
  assert.deepEqual([s.phase,s.reason,s.round,M.valid(s)],['won','villages',1,true])
  for(const [lang,line] of [['zh','第 1 回合达成目标\n'+goal.zh],['en','Goal met in round 1\n'+goal.en]]){
    await resume(page,'campaign','mistvale:campaign:v1',store(initial,s),lang)
    await page.locator('dialog.result').waitFor()
    assert.deepEqual(await verdict(page),[line])
  }
})
