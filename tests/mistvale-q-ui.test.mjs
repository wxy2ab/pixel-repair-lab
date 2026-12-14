import test from 'node:test'
import assert from 'node:assert/strict'
import {offline,click} from './mistvale-browser.mjs'
import {M,qMap} from '../scripts/mistvale-q-runtime.mjs'
await import('../games/mistvale/q-policy.js')
await import('../games/mistvale/q-full-weights.js')

for(const trial of [true,3])test('offline mobile Q trial '+trial+' is consistent, private and temporary',async t=>{
  if(trial===3)for(const module of ['q-company','q-company-state','q-company-model','q-company-weights'])
    await import('../games/mistvale/'+module+'.js')
  const page=await offline(t,true)
  if(!page)return
  const s=qMap(97103)
  await page.evaluate(state=>{
    const base=JSON.parse(localStorage.getItem('mistvale:campaign:v1'))
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({...base,state,initial:state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({superPilot:true,quiet:true,heroMode:'assist'}))
  },s)
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.config?.seed===431097103)
  const info=await page.evaluate(trial=>{
    const digest=()=>JSON.stringify([MV.board.s,localStorage,document.body.innerText])
    const before=digest(),choice=trial===3?MV.companyChoice(MV.companyState(MV.board.s)):MV.qDecision(MV.board.s)
    const same=before===digest()
    const defaultOff=!MV.qTrial
    const method=trial===3?'companyTurn':'qTurn'
    const original=MV[method]
    window.calls=[]
    MV[method]=s=>{
      const driver=original(s)
      calls.push(driver?.index)
      return driver
    }
    MV.qTrial=trial
    return {choice,same,defaultOff,hidden:!/(归一化|潜在威胁|Q 值|qModel|qTrial)/i.test(document.body.innerText)}
  },trial)
  assert.ok(info.same&&info.hidden&&info.defaultOff)
  const expected=trial===3?M.companyChoice(M.companyState(s)):M.qDecision(s)
  assert.equal(info.choice.index,expected.index)
  assert.ok(Math.abs(info.choice.q-expected.q)<1e-8)
  await click(page,'autoplay')
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.phase!=='playing'||MV.board.s.round===2&&!MV.board.s.side)
  const report=await page.evaluate(()=>({
    calls,valid:MV.valid(MV.board.s),private:!/qTrial|qModel|qFullModel|companyModel|qPlans/.test(JSON.stringify(localStorage))
  }))
  assert.deepEqual(report.calls,[expected.index])
  assert.ok(report.valid&&report.private)
  await page.reload()
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
})
