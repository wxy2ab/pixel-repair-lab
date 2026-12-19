// Compare all sealed opportunities in the training books. The browser is
// never sent an identifier, a recorded action, an expected answer or a label.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {createContext,runInContext} from 'node:vm'
import {chromium} from '@playwright/test'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book,home as archive} from './mistvale-evolution-truce-games.mjs'
import {features,score,select} from './mistvale-evolution-truce-learn.mjs'
import {bundle,home,project} from './mistvale-evolution-truce-port-bundle.mjs'

const revision=version([import.meta.url,'mistvale-evolution-truce-port-bundle.mjs','mistvale-evolution-truce-games.mjs'])
export function available(through=Infinity){
  const dir=join(archive,'games'),m=new Map()
  for(const k of readdirSync(dir)){
    const path=join(dir,k,'summary.json')
    if(!existsSync(path)||!/^[0-9a-f]{64}$/.test(k))continue
    const s=read(path)
    assert.equal(s.key,k)
    assert.ok(Number.isSafeInteger(s.n)&&s.n>=33)
    if(s.n>through)continue
    assert.ok(!m.has(s.n),'Ambiguous sealed training book')
    m.set(s.n,k)
  }
  for(const n of [33,34,35,36])assert.ok(m.has(n))
  if(through!==Infinity)assert.ok(m.has(through))
  return [...m].sort((a,b)=>a[0]-b[0])
}
export function reference(player,p){
  const x=features(p)
  assert.deepEqual(features(project(p)),x)
  return {x,shield:score(player.shield,x),wait:score(player.wait,x),choice:select(player,p)}
}
export function cases(through){
  return available(through).map(([n,key])=>{
    const b=book(n)
    assert.equal(key,b.key)
    const original=b.rows.filter(t=>t.point).map(t=>t.point.proposal)
    assert.equal(b.summary.active,original.length)
    const inputs=original.map(project)
    assert.equal(b.rows.length,new Set(b.rows.map(t=>t.i+'/'+t.seat)).size)
    return {n,key,hash:b.summary.hash,total:b.rows.length,original,inputs}
  })
}
// Fresh strict JS realm with no injected Node capability. No dynamic
// compilation, file system, timers, DOM or global data are made available.
export function isolated(script,inputs){
  const c=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}})
  runInContext(script,c,{timeout:2000})
  assert.equal(runInContext('[typeof process,typeof module,typeof require,typeof document].join()',c),
    'undefined,undefined,undefined,undefined')
  const api=c.MistvaleTruce
  assert.equal(api.select(null),'base')
  return inputs.map(p=>{
    const ans=structuredClone(api.inspect(p))
    assert.deepEqual(structuredClone(api.features(p)),ans.x)
    assert.equal(api.select(p),ans.choice)
    return ans
  })
}
async function launch(){
  const names=process.env.PLAYWRIGHT_CHANNEL?[process.env.PLAYWRIGHT_CHANNEL]:[undefined,'chrome','msedge']
  for(const channel of names)try{return await chromium.launch({channel,headless:true})}
  catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  throw Error('Local Chromium required to certify this candidate')
}
export async function browserCheck(script,inputs){
  const browser=await launch()
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>requests.push(r.url()))
    const sum=createHash('sha256').update(script).digest('base64')
    const policy="default-src 'none'; script-src 'sha256-"+sum+"'; connect-src 'none'; base-uri 'none'"
    await page.setContent('<!doctype html><meta http-equiv="Content-Security-Policy" content="'+policy+'"><script>'+script+'</script>')
    const answer=await page.evaluate(points=>{
      const api=globalThis.MistvaleTruce
      if(navigator.onLine||typeof process!=='undefined'||typeof require!=='undefined'||typeof module!=='undefined')throw Error('Not isolated')
      if(!Object.isFrozen(api)||api.select(null)!=='base')throw Error('Missing offline fallback')
      return points.map(p=>{
        const out=api.inspect(p)
        if(api.select(p)!==out.choice||api.features(p).some((v,i)=>!Object.is(v,out.x[i])))throw Error('API mismatch')
        return out
      })
    },inputs)
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
    return {answer,browser:browser.version(),requests:requests.length}
  }finally{await browser.close()}
}
export async function check({through,verify=false}={}){
  const {key:candidate,text,player}=bundle(true)
  const groups=cases(through)
  const inputs=groups.flatMap(t=>t.inputs),expected=groups.flatMap(t=>t.original.map(p=>reference(player,p)))
  const vm=isolated(text,inputs)
  assert.deepEqual(vm,expected)
  const {answer,browser,requests}=await browserCheck(text,inputs)
  assert.deepEqual(answer,expected)
  let pointer=0
  const batches=groups.map(({n,key,hash,total,inputs})=>{
    const outputs=expected.slice(pointer,pointer+=inputs.length)
    return {n,key,hash,total,active:inputs.length,inputHash:digest(inputs),outputHash:digest(outputs),
      choices:Object.fromEntries(['base','shield','wait'].map(k=>[k,outputs.filter(t=>t.choice===k).length]))}
  })
  assert.equal(pointer,expected.length)
  const body={revision,candidate,batches,browser,requests,count:expected.length,
    expected:digest(expected),isolated:digest(vm),chromium:digest(answer),trainingOnly:true,promotion:false}
  const key=digest(body),folder=join(home,'checks',key)
  write(folder,'summary',body,verify)
  return {folder,key,body}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  const {folder,body}=await check({through:v.through?Number(v.through):undefined,verify:v.verify})
  console.log(folder,body.browser,body.count,body.requests,body.batches.map(t=>[t.n,t.active,t.choices]))
}
