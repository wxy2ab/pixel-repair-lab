// Opt in with node --import ./scripts/mistvale-evolution-input-cache.mjs ...
// Only stable pre-start script text is shared within a synchronous pass.
// No open descriptors, dependency graphs, digests or game data are kept.
import {accessSync,constants,lstatSync,readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'

const directory=new URL('./',import.meta.url)
const consumers=new Set(['jobs','toll-eval-control'].map(n=>new URL('mistvale-evolution-'+n+'.mjs',directory).href))
export function reader(dir=directory,capacity=768){
  // Consecutive writes can share one filesystem clock tick. Never admit
  // recent files, including any edited after this reader was created.
  const before=BigInt(Date.now()-3000)*1000000n
  const stable=s=>s.isFile()&&s.ino!==0n&&s.size<=1048576n&&s.nlink===1n&&
    s.ctimeNs>0n&&s.ctimeNs<before&&s.mtimeNs>0n&&s.mtimeNs<before&&s.birthtimeNs<before
  const fields=['dev','ino','size','mode','nlink','uid','gid','mtimeNs','ctimeNs','birthtimeNs']
  const same=(a,b)=>fields.every(k=>a[k]===b[k])
  const texts=new Map()
  const usage={reads:0,loaded:0,reused:0,evicted:0,volatile:0,bypassed:0,peak:0}
  let pending
  function clear(){
    if(pending)clearImmediate(pending)
    pending=undefined
    texts.clear()
  }
  function read(url,encoding){
    const native=()=>readFileSync(url,encoding)
    if(arguments.length!==2||encoding!=='utf8'||!(url instanceof URL)||
       !url.href.startsWith(dir.href)||!/^mistvale-[a-z0-9-]+\.mjs$/.test(url.href.slice(dir.href.length))){
      usage.bypassed++
      return native()
    }
    const key=url.href
    usage.reads++
    try{
      const entry=texts.get(key)
      const current=lstatSync(url,{bigint:true})
      if(entry&&same(entry.stat,current)){
        accessSync(url,constants.R_OK)
        usage.reused++
        return entry.text
      }
      if(texts.delete(key))usage.evicted++
      if(stable(current)&&texts.size<capacity){
        const text=native()
        if(same(current,lstatSync(url,{bigint:true}))){
          texts.set(key,{stat:current,text})
          usage.loaded++
          usage.peak=Math.max(usage.peak,texts.size)
          pending??=setImmediate(clear).unref()
          return text
        }
      }
      usage.volatile++
    }catch{
      if(texts.delete(key))usage.evicted++
    }
    return native()
  }
  return {read,clear,stats:()=>({...usage,active:texts.size})}
}
const inputs=reader()
export const readSource=inputs.read,stats=inputs.stats,release=inputs.clear

// A private ESM facade for two named imports only. The global fs object,
// actual module loader, engine, archive readers and all other callers
// keep their normal bindings. No source transformation or disk cache.
const facade='data:text/javascript,'+encodeURIComponent(
  "export * from 'node:fs';export {default} from 'node:fs';export {readSource as readFileSync} from "+
  JSON.stringify(import.meta.url))
registerHooks({resolve(specifier,context,next){
  if(specifier==='node:fs'&&consumers.has(context.parentURL))return {url:facade,shortCircuit:true}
  return next(specifier,context)
}})
