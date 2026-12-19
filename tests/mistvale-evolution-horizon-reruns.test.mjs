import assert from 'node:assert/strict'
import {test} from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {check,dir as second,extend} from '../scripts/mistvale-evolution-horizon-extend.mjs'
import {study,dir as growth,directory} from '../scripts/mistvale-evolution-horizon-growth.mjs'
import {pathToFileURL} from 'node:url'
import {review,path} from '../scripts/mistvale-evolution-horizon-review.mjs'
import {offline} from './mistvale-browser.mjs'
import {compare,summarize,dir as factor,audit} from '../scripts/mistvale-evolution-horizon-factor.mjs'

test('paired comparisons require identical early decisions through the first changed order',()=>{
  const original={kind:'recruit',type:'archer'},action={kind:'hireHero',hero:'yuno'}
  const early={at:0,round:1},change={at:1,round:16,offset:1,original,action}
  const base={terrain:'x',combat:34,edits:[early],trace:[[0,16,{kind:'end'}],[1,16,original]]}
  const after={...base,edits:[early,change],trace:[base.trace[0],[1,16,action]]}
  assert.equal(compare(base,after,1,1),true)
  assert.equal(compare(base,base,1,1),false)
  assert.throws(()=>compare(base,{...after,edits:[change]},1,1))
  assert.throws(()=>compare(base,{...after,combat:35},1,1))
  const sample=(...wins)=>({runs:wins.map(win=>({win})),activated:[true,true,true,false]})
  assert.deepEqual(summarize([sample(false,false,false,true),sample(false,true,false,false)]),
    {streams:2,wins:[0,1,0,1],onlyCombined:1,lostSingle:1,activated:[2,2,2,0]})
})

test('mixed policy retains all four arms and all fresh streams',
  {skip:!existsSync(join(factor,'summary.json'))},async()=>{
    const {fresh,original}=await audit({verify:true})
    assert.equal(fresh.streams,8)
    assert.equal(fresh.wins.length,4)
    assert.equal(original[0],false)
    assert.equal(original[1],false)
    assert.equal(original[3],true)
    assert.ok(fresh.onlyCombined<=fresh.wins[3])
  })

test('extension checks the prefix, the action being replaced and its eligible window',()=>{
  const original={kind:'recruit'},action={kind:'hireHero',hero:'vein'}
  const trace=[[0,18,{kind:'end'}],[1,19,original]]
  const before={trace,edits:[],combat:123,terrain:'t',cut:{after:456},result:{}}
  const next=[trace[0],[1,19,action]]
  const added={...before,trace:next,hash:traceHash(next),edits:[{at:1,offset:1,round:19,action,original}]}
  assert.equal(check(before,added,1,19),1)
  assert.equal(check(before,{...before,hash:traceHash(trace)},1,19),0)
  assert.throws(()=>check(before,added,1,20))
  assert.throws(()=>check(before,added,0,19))
  assert.throws(()=>check(before,{...added,cut:{after:789}},1,19))
  const changed=[[0,18,{kind:'move'}],next[1]]
  assert.throws(()=>check(before,{...added,trace:changed,hash:traceHash(changed)},1,19))
})

test('an extra hire window has its own paired denominator and retains inactive cases',
  {skip:!existsSync(join(second,'summary.json'))},async()=>{
    const {totals}=await extend(true)
    assert.deepEqual(totals,{streams:8,changed:7,before:0,wins:1,gained:1,lost:0})
  })

test('building trials compare all four caps and exclude the original stream',
  {skip:!existsSync(join(growth,'summary.json'))},async()=>{
    const {fresh}=await study(true)
    assert.deepEqual(fresh.map(t=>t.wins),[0,0,3,3])
    assert.deepEqual(fresh.map(t=>t.extraWins),[0,0,3,0])
    assert.ok(fresh.every(t=>t.reached===8&&!t.duplicates))
  })

test('the second growth map gains only at the third intervention',
  {skip:!existsSync(join(directory('8-86'),'summary.json'))},async()=>{
    const {fresh}=await study(true,'8-86')
    assert.deepEqual(fresh.map(t=>t.wins),[0,0,0,4])
    assert.ok(fresh.every(t=>t.reached===8&&!t.duplicates))
    assert.throws(()=>directory('dev-86'))
  })

test('offline review shows all comparison groups, prices, race-specific names and mobile layout',
  {skip:!existsSync(path),timeout:240000},async t=>{
    assert.equal(review(true).records,216)
    const page=await offline(t)
    if(!page)return
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(path).href)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    for(const [mode,n] of [['all',216],['gain',28],['lost',18],['none',34],['timeout',12]]){
      await page.selectOption('#mode',mode)
      assert.equal(await page.locator('details').count(),n)
    }
    await page.selectOption('#mode','all')
    const content=await page.locator('#list').textContent()
    for(const word of ['森林游侠','幽影射手','金币'])assert.ok(content.includes(word),word)
    await page.selectOption('#size','4')
    assert.equal(await page.locator('details').count(),96)
    await page.setViewportSize({width:375,height:812})
    await page.locator('summary').first().click()
    assert.equal(await page.locator('details[open] tr').count(),4)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
  })
