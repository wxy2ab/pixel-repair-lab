import assert from 'node:assert/strict'
import test from 'node:test'
import {offline} from './mistvale-browser.mjs'
import {panel,schedule,timeout,won} from '../scripts/mistvale-v137-panels.mjs'

test('V13.7 reports matched rivals and baseline seat changes separately with filterable turn plans',async t=>{
  const p=await offline(t,true)
  if(!p)return
  p.setDefaultTimeout(90000)
  await p.goto(new URL('../release/Mistvale-V13.7.html',import.meta.url).href)
  const sets={}
  for(const key of ['final','stress','transfer']){
    const now=panel(key+'/final')
    const order=new Map(schedule(key).map(({config,seat},i)=>[config.seed+'/'+seat,i]))
    const index=x=>order.get(x.config.seed+'/'+x.seat)
    sets[key]={now:now.sort((a,b)=>index(a)-index(b)),base:panel(key+'/base')}
  }
  await verify(p,sets)
  for(const group of ['all','standard','stress']){
    await p.locator('#relayPanel').selectOption(group)
    for(const [i,key] of ['final','old','reserveCorps'].entries()){
      const rows=panel('relay/'+key).filter(t=>group==='all'||(t.i<24)===(group==='standard'))
      const card=await p.locator('#relayScores article').nth(i).innerText()
      assert.ok(card.includes(rows.filter(won).length+'/'+rows.length+' 胜 · 超时 '+rows.filter(timeout).length))
    }
  }
})

async function verify(p,sets){
  const el=id=>p.locator(id)
  const select=(id,key)=>el('#'+id).selectOption(String(key))
  const tap=(id,k)=>el('#'+id+' button[value="'+k+'"]').tap()
  const layout=async width=>{
    await p.setViewportSize({width,height:800})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width)
    assert.doesNotMatch(await el('body').innerText(),/undefined|NaN|\[object Object\]/)
  }
  const key=x=>x.config.seed+'/'+x.seat
  const pct=(a,n)=>(Math.round(1000*a/n)/10).toFixed(1)+'%'
  const result=x=>won(x)?'win':timeout(x)?'timeout':'loss'
  async function check(name,accept=()=>true){
    const {now,base}=sets[name],filtered=now.filter(accept)
    const priors=new Map(base.map(x=>[key(x),x]))
    const initial=filtered.map(x=>priors.get(key(x)))
    const rotations=Map.groupBy(now,t=>t.config.seed)
    const sixths=filtered.reduce((n,x)=>{
      const rival=rotations.get(x.config.seed).filter(y=>y.seat!==x.seat)
      return n+6*rival.filter(y=>y.result.winner===x.seat).length/rival.length
    },0)
    const n=filtered.length
    assert.ok(n)
    assert.deepEqual(await el('#scores strong').allTextContents(),[
      pct(filtered.filter(won).length,n),pct(sixths,6*n),pct(initial.filter(won).length,n)])
    const matched=(a,b)=>filtered.filter((x,i)=>result(x)===b&&result(initial[i])===a)
    const groups={
      rescue:matched('timeout','win'),defeat:matched('timeout','loss'),unresolved:matched('timeout','timeout'),
      fresh:filtered.filter((x,i)=>timeout(x)&&!timeout(initial[i])),
      gained:filtered.filter((x,i)=>won(x)&&!won(initial[i])),
      lost:filtered.filter((x,i)=>!won(x)&&won(initial[i]))
    }
    const numbers=Object.fromEntries(Object.entries(groups).map(([k,a])=>[k,a.length]))
    assert.deepEqual(await el('.counts button').evaluateAll(bs=>Object.fromEntries(bs.map(b=>
      [b.value,Number(b.querySelector('b').textContent)]))),numbers)
    return groups
  }
  await layout(320)
  assert.equal(await el('html').getAttribute('lang'),'zh-CN')
  for(const id of ['final','stress','transfer']){
    await tap('panels',id)
    await check(id)
    assert.match(await el('#headline').innerText(),id==='transfer'?/V13\.1/:/V13\.5/)
    assert.equal(await el('#groupGrid button').count(),6)
    assert.match(await el('#scores').innerText(),/95%/)
    for(const n of [2,3,4]){
      await select('size',n)
      await check(id,x=>x.config.sides===n)
    }
    await select('race','4')
    await check(id,x=>x.config.sides===4&&x.config.races[x.seat]===4)
    await el('#reset').tap()
    await select('rule','one')
    await check(id,x=>x.config.townLimits?.actions===1)
    if(id==='stress'){
      await select('rule','clear')
      assert.ok(await el('#empty').isVisible())
      assert.ok(await el('#details').isHidden())
    }
    await layout(320)
  }
  await tap('panels','final')
  const groups=await check('final')
  for(const [key,xs] of Object.entries(groups)){
    if(!xs.length)continue
    await tap(['rescue','defeat','unresolved'].includes(key)?'timeoutCounts':'counts',key)
    assert.equal(await el('#counter').innerText(),'1 / '+xs.length)
    assert.ok((await el('#seed').innerText()).includes(String(xs[0].config.seed)))
    if(xs.length>1){
      await el('#next').tap()
      assert.equal(await el('#counter').innerText(),'2 / '+xs.length)
      await el('#back').tap()
    }
  }
  await select('filter','all')
  const game=sets.final.now
  const score=t=>t.trace?.reduce((n,f,i)=>n+Number(f.pause)+Number(i&&t.trace[i-1].plan!==f.plan),0)??0
  const i=game.reduce((best,t,j)=>score(t)>score(game[best])?j:best,0)
  await select('record',i)
  const trace=game[i].trace??[]
  const changes=trace.filter((f,i)=>i&&f.round===trace[i-1].round+1&&f.plan!==trace[i-1].plan).length
  const paused=trace.filter(x=>x.pause).length
  await el('#language').tap()
  assert.equal(await el('html').getAttribute('lang'),'en')
  assert.equal(await el('#traceSummary').innerText(),trace.length+' turns logged · '+changes+' switches · '+paused+' paused')
  assert.equal(await el('#record').inputValue(),String(i))
  assert.ok((await el('#seed').innerText()).includes(String(game[i].config.seed)))
  if(paused)assert.ok(await el('#timeline li.paused').count()>0)
  await layout(320)
  await el('#groupsTitle').tap()
  await tap('groupGrid',1)
  await check('final',x=>x.config.races[x.seat]===1)
  await select('size',2)
  await check('final',x=>x.config.races[x.seat]===1&&x.config.sides===2)
  await layout(320)
  await layout(1280)
  await el('#language').tap()
  await layout(1280)
}
