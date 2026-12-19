// Scoring parity uses projection only. No map, seat, archived action,
// label, expected answer or outcome is given to Chromium.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {createContext,runInContext} from 'node:vm'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book} from './mistvale-evolution-ledger-games.mjs'
import {ledgerVector,advise,select} from './mistvale-evolution-ledger-policy.mjs'
import {bundle,home,project} from './mistvale-evolution-ledger-port-bundle.mjs'
export const revision=version([import.meta.url,'../tests/mistvale-browser.mjs',...['ledger-port-bundle',
 'ledger-policy','ledger-games'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export const groups=[33,34,35]
export function reference(player,p){
 const vectors={}
 for(const name of ['draft','save','supply'])if(p?.choices[name])vectors[name]=ledgerVector(p,name)
 const out=advise(player,p)
 assert.equal(out.action,select(player,p))
 return {...out,vectors}
}
export function isolated(text){
 const c=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}})
 runInContext(text,c,{timeout:5000})
 assert.equal(runInContext('[typeof process,typeof module,typeof require,typeof document].join()',c),
   'undefined,undefined,undefined,undefined')
 assert.equal(c.MistvaleLedger.select(null),'base')
 return c.MistvaleLedger
}
export function inspect(inputs){
 const api=globalThis.MistvaleLedger
 if(navigator.onLine||typeof process!=='undefined'||typeof module!=='undefined'||typeof require!=='undefined')throw Error('Browser isolation failed')
 if(!Object.isFrozen(api)||api.select(null)!=='base')throw Error('Missing fallback')
 return inputs.map(p=>{
   const a=api.inspect(p),b=api.advise(p)
   if(api.select(p)!==a.action||b.action!==a.action||JSON.stringify(b.gains)!==JSON.stringify(a.gains))throw Error('Choice mismatch')
   for(const name of Object.keys(a.vectors)){
     if(api.ledgerVector(p,name).some((v,i)=>v!==a.vectors[name][i]))throw Error('Vector mismatch')
   }
   return a
 })
}
export async function exercise(verify=false){
 const {key:candidate,text,player}=bundle(true)
 const vm=isolated(text),batches=[],inputs=[],expected=[]
 for(const n of groups){
   const {rows,key,summary}=book(n)
   const points=rows.filter(t=>t.point).map(t=>t.point.proposal)
   const values=points.map(t=>reference(player,t))
   assert.deepEqual(points.map(t=>reference(player,project(t))),values)
   const choices=Object.fromEntries(['draft','save','supply','base'].map(k=>[k,values.filter(t=>t.action===k).length]))
   inputs.push(...points.map(project));expected.push(...values)
   batches.push({n,key,hash:summary.hash,records:rows.length,active:points.length,choices,
     vectors:values.reduce((s,p)=>s+Object.keys(p.vectors).length,0),input:digest(points.map(project)),output:digest(values)})
 }
 const virtual=inputs.map(t=>structuredClone(vm.inspect(t)))
 assert.deepEqual(virtual,expected)
 const cleanup=[],requests=[]
 try{
   const page=await offline({after:f=>cleanup.push(f),skip:s=>{throw Error(s)}})
   page.setDefaultTimeout(90000)
   page.on('request',r=>requests.push(r.url()))
   const hash=createHash('sha256').update(text).digest('base64')
   const policy="default-src 'none'; script-src 'sha256-"+hash+"'; connect-src 'none'; base-uri 'none'"
   await page.setContent('<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="'+policy+'"><script>'+text+'</script>')
   const got=await page.evaluate(inspect,inputs)
   assert.deepEqual(got,expected)
   assert.deepEqual(requests,[])
   const body={revision,candidate,trainingOnly:true,promotion:false,batches,requests:requests.length,
    active:inputs.length,vectors:batches.reduce((s,t)=>s+t.vectors,0),
    browser:page.context().browser().version(),native:digest(expected),vm:digest(virtual),chromium:digest(got)}
   const key=digest(body),path=join(home,'parity',key)
   write(path,'summary',body,verify)
   console.log(path,body.active,body.vectors,body.browser,batches.map(t=>t.choices))
   return {body,key,path}
 }finally{for(const f of cleanup)await f()}
}
if(import.meta.main)await exercise(process.argv.includes('--verify'))
