import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

export const sha=x=>createHash('sha256').update(x).digest('hex')
const dir=dirname(fileURLToPath(import.meta.url))
const allow=new Set([
  'inlet-shoal-web-policy','inlet-shoal-player','inlet-shoal-meter','inlet-shoal-policy','inlet-purse-policy',
  'inlet-grid-player','inlet-grid','inlet-flow','inlet-roster','inlet-duel','inlet-burst',
  'inlet-retry-capital','inlet-retry-horn','inlet-retry-pair','inlet-sweep-policy','inlet-field','inlet-model',
  'tideline-march','tideline-draft','tideline-gate','tideline-growth','tideline-hit-policy','tideline-hold-live',
  'estuary-hard-wings','estuary-hard-charge','estuary-hard-trail','estuary-choose','estuary-force',
  'estuary-contact','estuary-scout','outrider-wing','delta-cover','delta-policy','delta-mobile',
  'cairn-shelter','cairn-formation','cairn-position','cairn-warning','cairn-damage','cairn-probability',
  'cairn-rebuild','sally-policy','sally-chance','sally-strike','contact-field','relief-mask','relief-public',
  'harbor-clear','harbor-retain','harbor-shield','toll-position','detach-lanes'
])
function isolate(name,src){
  const part=(start,end)=>{
    const i=src.indexOf(start),j=end?src.indexOf(end,i+1):src.length
    assert.ok(i>=0&&j>i,'Missing portable declaration '+name+' '+start)
    return src.slice(i,j)
  }
  // Some original modules also spawn offline trainers. Retain just the
  // control declarations in these mixed files, including grid.actor.
  switch(name){
    case 'inlet-grid':return "const assert={ok(x){if(!x)throw Error('Bad arm')}}\n"+
      part('import {family,','import {protectedView}')+part('import {prepare,','import {home}')+
      part('export function menu(','export function spec(')
    case 'inlet-flow':return part('export function reference(','const sum=')
    case 'inlet-roster':return part('import {release}','export function allocate(')
    case 'inlet-grid-player':return part('export function defaultArm(','export function bins(')
    case 'inlet-burst':return part('import {drive}','import {ref,')+part('import {duel}','const run=')
    case 'inlet-retry-capital':return part('import {drive as saved}','export const previous=')+
      part('export function withPrerequisites(','await run(')
    case 'inlet-retry-horn':return part('import {afterKill}','export const previous=')+
      part('export function stock(','await run(')
    case 'inlet-retry-pair':return part('export function train(','export function prepare(')
    case 'estuary-hard-wings':return part('import {visible}','import {react}')+part('export function rank(','export function menu(')
    case 'estuary-hard-charge':return part('import {visible}','export const keys=')+part('export function choose(','export function drive(')
    case 'estuary-hard-trail':return part('export function edge(','export function select(')
    case 'harbor-retain':return part('export function duty(','function probe(')
    case 'relief-public':return part('export function publicVolley(','export function publicAxis(')
    case 'harbor-clear':return part('import {publicAPI}','import {driver as original')+part('export function visible(','export function driver(')
    case 'toll-position':return part('const alive=','export function angles(')
    case 'sally-policy':return part('import {publicField}','export function sally(')
    case 'sally-strike':case 'sally-chance':return part('import {publicField}','export function command(')
    case 'harbor-shield':return part('import {masked}','import {angles,')+part('const key=','export function protect(')
    default:return src
  }
}
export async function embedded(){
  const files=new Map()
  const name=p=>basename(p).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
  const result=await build({stdin:{contents:[
    "export {launch,observe} from './mistvale-evolution-inlet-shoal-web-policy.mjs'",
    "export {pick} from './mistvale-evolution-inlet-shoal-player.mjs'"
  ].join('\n'),resolveDir:dir,sourcefile:'entry.js'},bundle:true,platform:'browser',write:false,
    target:'es2022',legalComments:'none',globalName:'shoalDeploy',format:'iife',minify:true,metafile:true,
    treeShaking:true,plugins:[{name:'public-only',setup(b){
      b.onResolve({filter:/.*/},({path})=>{
        if(!allow.has(name(path)))return {path,external:true,sideEffects:false}
      })
      b.onLoad({filter:/\.mjs$/},({path})=>{
        assert.equal(dirname(path),dir)
        const k=name(path)
        assert.ok(allow.has(k))
        const contents=isolate(k,readFileSync(path,'utf8'))
        files.set(k,sha(contents))
        return {contents,loader:'js'}
      })
    }}]})
  assert.deepEqual(Object.values(result.metafile.outputs)[0].imports,[])
  const js=result.outputFiles[0].text
  // Mask helpers exclude both property names while copying public fields.
  assert.doesNotMatch(js.replaceAll(/!==\"(?:rng|seed)\"/g,''),/<\/script|node:|\b(?:fetch|XMLHttpRequest|WebSocket|Worker|indexedDB|localStorage|process|require|module|exports|Buffer|eval|Function|import|document|navigator|rng|seed|replay|winner|traceHash|workerData|checkpoint)\b|\b[a-f0-9]{64}\b/)
  return {js,hash:sha(js),sources:Object.fromEntries([...files].sort())}
}
if(import.meta.main)console.log((await embedded()).hash)
