import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {inspect,pick,render} from '../scripts/mistvale-evolution-duty-report.mjs'
import {offline} from './mistvale-browser.mjs'

test('a projected direction is independent of a known in-range physical ray',t=>{
  const g=open({seed:135,size:3,races:[0,4]})
  t.after(()=>g.dispose())
  const M=runtime(),v=g.view(),a=v.units.find(u=>u.type==='archer'&&!u.side)
  const b=v.units.find(u=>u.type==='infantry'&&!u.side),foe=v.units.find(u=>u.side)
  v.units=[a,b,foe]
  Object.assign(a,{x:14,y:7})
  Object.assign(b,{x:14,y:8})
  Object.assign(foe,{type:'archer',x:14,y:10})
  const plan={gun:a.id,guard:b.id,goals:[{foe:{x:14,y:13}}]}
  const first=inspect(M,v,plan)
  assert.deepEqual(first.facing,[true])
  assert.deepEqual(first.sources,[foe.id])
  const map=M.mapOf(v).layers[0]
  const mask=Array(map.w*map.h).fill('0')
  mask[9*map.w+14]='1'
  const second=inspect(M,{...v,fog:[mask.join('')]},plan)
  assert.equal(second.land[9][14],'?')
  assert.deepEqual(second.facing,[true])
  assert.deepEqual(second.sources,[])
  Object.assign(foe,{type:'mage',y:9})
  assert.deepEqual(inspect(M,v,plan).sources,[])
  b.y=6
  assert.deepEqual(inspect(M,v,plan).facing,[false])
})

test('selection is ordered, retains distinct tactical patterns and ignores match results',()=>{
  const rows=Array.from({length:15},(_,i)=>({i,rear:true,forecast:true,
    covered:i===13,fire:i===14,reply:i===12,win:i%2===1}))
  const take=list=>pick(list).map(t=>t.i)
  const ids=take(rows)
  assert.equal(ids.length,9)
  assert.deepEqual(ids,ids.toSorted((a,b)=>a-b))
  assert.deepEqual(ids.slice(-3),[12,13,14])
  assert.deepEqual(ids,take(rows.map(r=>({...r,win:!r.win}))))
  assert.equal(render({probe:'</script><img>'}).match(/<\/script>/g).length,1)
})

const file=new URL('../training/mistvale/evolution/duties/单位职责与掩护.html',import.meta.url)
test('the sealed local report replays both moves offline and links roster choices to the map',
  {skip:!existsSync(file)&&'Optional search-0 report missing',timeout:120000},async t=>{
    const p=await offline(t)
    if(!p)return
    await p.goto(file.href)
    assert.equal(await p.locator('#cases option').count(),9)
    assert.match(await p.innerText('#stats'),/36 图 · 108 席/)
    const selected=p.locator('#cases')
    for(let i=0;i<9;i++){
      await selected.selectOption(String(i))
      assert.ok(await p.locator('#roles tr').count()>1)
      assert.match(await p.innerText('#position'),/已相邻/)
    }
    await selected.selectOption('0')
    const stages=p.locator('#steps button')
    assert.equal(await stages.count(),3)
    await stages.first().click()
    const start=await p.innerHTML('#board')
    assert.match(await p.innerText('#seq'),/指令前/)
    await stages.nth(1).click()
    assert.ok(start!==await p.innerHTML('#board'))
    await stages.last().click()
    assert.match(await p.innerText('#position'),/已相邻/)
    await p.locator('#roles tr:not(.picked) button').first().click()
    assert.equal(await p.locator('#roles .picked').count(),1)
    await p.check('#links')
    await p.uncheck('#predict')
    assert.equal(await p.locator('#board [data-tip^="预测敌方"]').count(),0)
    await p.click('#fit')
    await p.setViewportSize({width:360,height:820})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  })
