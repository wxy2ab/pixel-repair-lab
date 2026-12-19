import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {offline} from './mistvale-browser.mjs'
import {snapshot,report,render} from '../scripts/mistvale-evolution-rendezvous-front-report.mjs'

test('the observation cannot import outcomes or fill unseen tiles from forecasts',()=>{
  const s={w:4,h:1,tiles:['..??'],round:4,players:2,fog:1,
    units:[{id:21,x:0,y:0,side:0,hp:19,maxHp:26,reach:2,role:'bow'}]}
  const model={chance:.6,zones:[{score:.4,init:.61,step:3,side:1,kind:'lane',own:{x:2,y:0},foe:{x:3,y:0}}]}
  const row={round:4,players:2,fog:1,seat:0,id:'401/0',i:401,offset:50,previous:model,prediction:model}
  const clean=snapshot(s,row)
  assert.deepEqual(snapshot(s,{...row,actual:{x:3,y:0},first:{round:5}}),clean)
  assert.equal(clean.tiles[0],'..??')
  assert.equal(clean.models[0].zones[0].kind,'按地形绕行')
  assert.equal(render({probe:'</script><img>'}).match(/<\/script>/g).length,1)
  assert.throws(()=>snapshot(s,{...row,round:6}))
  s.units[0].x=3
  assert.throws(()=>snapshot(s,row))
})

const page=new URL('../training/mistvale/evolution/encounters/主力遭遇预测.html',import.meta.url)
test('dev-11 offline release hides truth and filters scores only against the verified main cluster',
  {skip:!existsSync(page)&&'Optional dev-11 viewer missing',timeout:120000},async t=>{
    const {file,frames,seats,hits}=report({verify:true})
    assert.deepEqual([frames,seats,hits],[281,94,[{top:89,three:156},{top:89,three:162}]])
    const p=await offline(t)
    if(!p)return
    await p.goto(pathToFileURL(file).href)
    assert.equal(await p.evaluate(()=>navigator.onLine),false)
    const html=id=>p.locator('#'+id).innerHTML()
    const text=id=>p.locator('#'+id).innerText()
    assert.equal(await p.locator('#frame option').count(),281)
    assert.ok(await p.isDisabled('#lead'))
    for(const id of ['events','rates','truth0','truth1'])assert.equal(await html(id),'')
    const land=await html('land0'),prior=await html('zones0')
    assert.equal(land,await html('land1'))
    assert.notEqual(prior,await html('zones1'))
    await p.check('#reveal')
    assert.equal(land,await html('land0'))
    assert.equal(prior,await html('zones0'))
    assert.equal(await html('truth0'),await html('truth1'))
    assert.match(await text('events'),/首击在主簇外.*10 次交锋/)
    assert.match(await text('rates'),/156\/281.*162\/281.*新增 27 帧.*回退 27 帧/s)
    assert.match(await text('events'),/窗口外/)
    await p.locator('#events button').first().click()
    assert.match(await html('truth1'),/#7f20ad/)
    await p.click('#choices1 button[data-choice="1"]')
    assert.match(await text('badge1'),/命中主簇/)
    await p.check('#all')
    assert.equal(await p.locator('#zones1 circle').count(),6)
    await p.selectOption('#opinion','gained')
    assert.equal(await p.locator('#frame option').count(),27)
    await p.selectOption('#opinion','lost')
    assert.equal(await p.locator('#frame option').count(),27)
    await p.uncheck('#reveal')
    for(const id of ['events','rates','truth0','truth1'])assert.equal(await html(id),'')
    assert.equal(await p.inputValue('#opinion'),'')
    assert.equal(await p.locator('#frame option').count(),281)
    await p.selectOption('#fog','1')
    assert.match(await html('land0'),/未知/)
    assert.equal(await html('land0'),await html('land1'))
    await p.setViewportSize({width:360,height:880})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  })
