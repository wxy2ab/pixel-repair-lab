import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join,dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const dir=dirname(fileURLToPath(import.meta.url))
export const root=join(dir,'../training/mistvale/evolution/inlet-advance-web')
export const hash=x=>createHash('sha256').update(x).digest('hex')
const modules=['advance-policy','outlook-rank','outlook-policy','outlook-guard','outlook-rush',
  'outlook-view','outlook-signal','early-threat-policy','early-threat-score','pivot-policy','keepguard-policy',
  'ground-relay-policy','ground-intercept-team','ground-intercept-policy','ground-hold'].map(n=>'inlet-'+n)
const allowed=new Set([...modules,'harbor-clear','relief-public','relief-mask','toll-position',
  'detach-lanes','contact-field','estuary-hard-wings','harbor-retain','outrider-wing','delta-cover',
  'harbor-shield','delta-draft','tideline-gate','tideline-draft'])
const name=path=>basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
// The tactical functions in these two files share a module with CLI jobs.
// Keep the original declarations and imports without invoking any harness.
function isolate(id,contents){
  function take(a,b){
    const start=contents.indexOf(a),end=contents.indexOf(b,start+1)
    assert.ok(start>=0&&end>start,'Missing region in '+id)
    return contents.slice(start,end)
  }
  if(id==='estuary-hard-wings')return take('import {visible}','import {react}')+
    take('export function rank(','export function menu(')
  if(id==='harbor-retain')return take('export function duty(','function probe(')
  return contents
}
export async function bundle(){
  const contents=[
    "import {player} from './mistvale-evolution-inlet-advance-policy.mjs'",
    "import {launch} from './mistvale-evolution-inlet-outlook-rank.mjs'",
    'globalThis.MistvaleAdvance=Object.freeze({player,launch})'
  ].join('\n')
  const result=await build({stdin:{contents,sourcefile:'entry.js',resolveDir:dir},bundle:true,
    format:'iife',platform:'browser',target:'es2022',minify:true,metafile:true,write:false,treeShaking:true,
    legalComments:'none',charset:'utf8',plugins:[{name:'public-policy',setup(b){
      // Mark unrelated branches as external, never stub an active function.
      // Any retained external reference fails the output check below.
      b.onResolve({filter:/.*/},({path})=>{
        if(!allowed.has(name(path)))return {path,external:true,sideEffects:false}
      })
      b.onLoad({filter:/.*/},({path})=>{
        assert.equal(dirname(path),dir)
        const id=name(path)
        assert.ok(allowed.has(id))
        return {contents:isolate(id,readFileSync(path,'utf8')),loader:'js'}
      })
    }}]})
  assert.equal(result.outputFiles.length,1)
  const [out]=Object.values(result.metafile.outputs)
  assert.deepEqual(out.imports,[])
  const sources=Object.entries(out.inputs).filter(([,t])=>t.bytesInOutput).map(([k])=>basename(k)).sort()
  const js=result.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:fetch|XMLHttpRequest|WebSocket|Worker|indexedDB|localStorage|process|require|module|exports|Buffer|eval|Function|import|document|navigator|rng|replay|winner)\b|\b[a-f0-9]{64}\b/)
  return {js,sources,key:hash(js),bytes:Buffer.byteLength(js)}
}
export async function pack(verify=false){
  const b=await bundle(),dist=join(root,b.key),path=join(dist,'controller.js')
  if(!verify&&!existsSync(path)){
    mkdirSync(dist,{recursive:true})
    writeFileSync(path,b.js,{flag:'wx'})
  }
  assert.equal(hash(readFileSync(path)),b.key)
  return {...b,dist}
}
if(import.meta.main){
  const {key,bytes,sources}=await pack(process.argv.includes('--verify'))
  console.log({key,bytes,sources})
}
