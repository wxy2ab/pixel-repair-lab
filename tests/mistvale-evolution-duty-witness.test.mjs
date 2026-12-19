import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {offline} from './mistvale-browser.mjs'
import {choose} from '../scripts/mistvale-evolution-duty-rescue.mjs'

test('the ledger does not double-count a second win on an assignment',()=>{
  const history=[{id:'example',result:{rounds:39,losses:60}},{id:'example',result:{rounds:32,losses:39}}]
  assert.deepEqual(history.reduce(choose,null),history[1])
  assert.throws(()=>choose(history[0],{id:'other'}))
})
const file=new URL('../training/mistvale/evolution/duties/难图翻胜复盘.html',import.meta.url)
test('all training cutoffs select their round offline and match the recorded outcomes',
  {skip:!existsSync(file)&&'Optional records missing',timeout:120000},async t=>{
    const p=await offline(t)
    if(!p)return
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(file.href)
    assert.deepEqual(errors,[])
    assert.equal(await p.locator('#cases option').count(),4)
    assert.match(await p.innerText('#stats'),/69 图/)
    const wins=[[4,12],[13,15],[6],[8]]
    let total=0
    for(const [i,list] of wins.entries()){
      await p.locator('#cases').selectOption(String(i))
      const buttons=p.locator('#cuts button')
      const count=await buttons.count()
      assert.equal(count,list.at(-1)+1)
      total+=count
      for(let k=0;k<count;k++){
        await buttons.nth(k).click()
        const text=await p.innerText('#verdict')
        assert.equal(text.includes('胜利'),list.includes(k))
        assert.equal(await p.locator('#cuts [aria-pressed=true]').count(),1)
        if(k)assert.ok(text.includes(await p.innerText('#turns [aria-pressed=true]')))
        if(i===1&&k===13)assert.match(text,/32 回合 · 损失 39/)
      }
      assert.ok(await p.locator('#roles tr').count()>1)
      await p.click('#fit')
      assert.ok(await p.locator('#board [data-focus]').count()>1)
    }
    assert.equal(total,45)
    await p.setViewportSize({width:360,height:840})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
  })
