import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {dirname,basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {compact} from './mistvale-evolution-inlet-bastion-web-score.mjs'

const dir=dirname(fileURLToPath(import.meta.url))
export const home=join(dir,'../training/mistvale/evolution/inlet-bastion-web')
export const hash=v=>createHash('sha256').update(v).digest('hex')
const allowed=new Set(['inlet-bastion-web-score','inlet-advance-cover','inlet-advance-screen',
  'inlet-outlook-view','inlet-early-threat-policy','inlet-shieldnet-policy','inlet-outlook-guard',
  'harbor-clear','relief-public','relief-mask','contact-field','detach-lanes','beacon-orders','toll-position'])
const name=p=>basename(p).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
function select(id,text){
  function take(start,end){
    const a=text.indexOf(start),b=text.indexOf(end,a+1)
    assert.ok(a>=0&&b>a,'Missing region '+id)
    return text.slice(a,b)
  }
  if(id==='beacon-orders')return take('export function checked(','export function match(')
  if(id==='inlet-shieldnet-policy')return take('export function project(','export function shieldnet(')
  if(id==='inlet-outlook-guard')return take('export function commit(','export function react(')
  if(id==='inlet-advance-cover')return [
    take('import {scan}','import {improves}'),
    "import {predict} from './mistvale-evolution-inlet-bastion-web-score.mjs'",
    take('export const arms=','export const fixed='),
    take('export function frame(','export function example('),
    "export function policy(m,x){return m.pause?'base':predict(m,frame(x),arms)}",
    take('export function actor(','export function report(')
  ].join('\n')
  return text
}
export async function bundle(model){
  const params=compact(model)
  const contents=[
    "import {actor,policy} from './mistvale-evolution-inlet-advance-cover.mjs'",
    "import {accept} from './mistvale-evolution-inlet-bastion-web-score.mjs'",
    'function bind(data){const m=accept(data);return Object.freeze({actor:actor(m),policy:x=>policy(m,x)})}',
    'globalThis.MistvaleBastion=Object.freeze({...bind('+JSON.stringify(params)+'),bind})'
  ].join('\n')
  const result=await build({stdin:{contents,sourcefile:'entry.js',resolveDir:dir},
    platform:'browser',format:'iife',target:'es2022',minify:true,bundle:true,metafile:true,
    legalComments:'none',charset:'utf8',write:false,treeShaking:true,plugins:[{name:'bastion-public',setup(b){
      b.onResolve({filter:/.*/},({path})=>{
        if(!allowed.has(name(path)))return {path,external:true,sideEffects:false}
      })
      b.onLoad({filter:/.*/},({path})=>{
        const id=name(path)
        assert.ok(allowed.has(id)&&dirname(path)===dir)
        return {contents:select(id,readFileSync(path,'utf8')),loader:'js'}
      })
    }}]})
  assert.equal(result.outputFiles.length,1)
  const [out]=Object.values(result.metafile.outputs)
  assert.deepEqual(out.imports,[])
  const sources=Object.entries(out.inputs).filter(([,t])=>t.bytesInOutput).map(([n])=>basename(n)).sort()
  const js=result.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:import|exports|module|require|process|Buffer|eval|Function|fetch|WebSocket|XMLHttpRequest|document|Worker|localStorage|indexedDB|past|credits|train|reset|timeout|alias|delta|example|winner|replay|trace|losses|won|search|results|history|seed|rng)\b|\b[a-f0-9]{64}\b/)
  return {params,js,key:hash(js),bytes:Buffer.byteLength(js),sources}
}
export function persist(path,content,verify=false){
  if(!verify&&!existsSync(path)){
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,content,{flag:'wx'})
  }
  assert.equal(hash(readFileSync(path)),hash(content))
}
