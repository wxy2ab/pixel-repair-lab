// Compile the original controller and live policy only. No trainer is
// imported into the page or used as a source of legal orders.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'

export const sha=x=>createHash('sha256').update(x).digest('hex')
const dir=dirname(fileURLToPath(import.meta.url))
const live=new Set(['harbor-clear','relief-public','relief-mask','detach-lanes','cairn-damage','contact-field',
  'inlet-closure-policy','inlet-polish-play','inlet-closure-assault','inlet-revisit-policy',
  'inlet-salvo-policy','inlet-contact-policy','inlet-shoal-reach','inlet-ford-view','inlet-ford-policy'])
export function once(s,a,b){
  assert.equal(s.split(a).length,2,'Ambiguous public splice '+a.slice(0,36))
  return s.replace(a,()=>b)
}
export function part(s,a,b){
  const i=s.indexOf(a),j=b?s.indexOf(b,i+1):s.length
  assert.ok(i>=0&&j>i,'Missing declaration '+a)
  return s.slice(i,j)
}
export function slice(id,source){
  assert.ok(live.has(id),'Unapproved dependency '+id)
  const take=(a,b)=>part(source,a,b)
  if(id==='harbor-clear')return take('import {publicAPI}','import {driver as original')+
    take('export function visible(','export function driver(')
  if(id==='relief-public')return take('export function publicVolley(','export function publicAxis(')
  if(id==='inlet-closure-policy')return once(take('import {visible}','export function change('),
    'assert.ok(tactics.includes(method))',"if(!tactics.includes(method))throw Error('Invalid tactic')")
  // paired -> rotate -> revised -> override. Retain the full tactical
  // path, excluding the archived game inspector after revised.
  if(id==='inlet-polish-play')return once(take('import {visible}','// Scan past losses'),
    'assert.equal(rules.size,edits.length)',"if(rules.size!==edits.length)throw Error('Duplicate intervention')")
  return source
}
export async function compile(contents){
  const inputs=new Map([['entry',sha(contents)]])
  const result=await build({stdin:{contents,resolveDir:dir,sourcefile:'ford-entry.js'},platform:'browser',
    target:'es2022',format:'iife',minify:true,charset:'utf8',write:false,bundle:true,metafile:true,
    treeShaking:true,legalComments:'none',plugins:[{name:'ford-live',setup(b){
      b.onLoad({filter:/.*/},({path})=>{
        assert.equal(dirname(path),dir)
        const k=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(live.has(k),'Unapproved dependency '+k)
        const code=slice(k,readFileSync(path,'utf8'))
        inputs.set(k,sha(code))
        return {contents:code,loader:'js'}
      })
    }}]})
  assert.deepEqual(Object.values(result.metafile.outputs)[0].imports,[])
  for(const k of ['inlet-contact-policy','inlet-polish-play','inlet-revisit-policy','inlet-shoal-reach',
    'inlet-ford-view','contact-field','harbor-clear','relief-mask'])assert.ok(inputs.has(k))
  const js=result.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:import|export|require|process|workerData|fetch|WebSocket|XMLHttpRequest|checkpoint|replay|winner|trainingRows|traceHash|localStorage|indexedDB|document)\b|\.(?:seed|rng)\b/)
  new Script(js)
  return {js,hash:sha(js),sources:Object.fromEntries([...inputs].sort())}
}
export async function probe(){
  const {js}=await compile([
    "import {observer,controller} from './mistvale-evolution-inlet-contact-policy.mjs'",
    "import {encode} from './mistvale-evolution-inlet-ford-view.mjs'",
    'globalThis.FordProbe=Object.freeze({observer,controller,encode})'
  ].join('\n'))
  return new Script(js+'\n;FordProbe').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
if(import.meta.main)console.log(Object.keys(await probe()))
