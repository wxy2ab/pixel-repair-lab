import assert from 'node:assert/strict'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {build} from 'esbuild'
import {load} from './mistvale-evolution-inlet-advance-fit.mjs'
import {digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {pack,hash,root} from './mistvale-evolution-inlet-advance-web-bundle.mjs'

const dir=dirname(fileURLToPath(import.meta.url))
const seal='4d1456b0b3aa088ee2fafa27d8f609e9f8cb883ed1735d6bd71c059cb3dfdc00'
const engine='74451561317ddd067ba9472583a01af4564acf443b1b24672fb2dfcb2f2beae4'
export function read(){
  const {result,heads,model,rows}=load()
  assert.deepEqual([digest(result),result.split,rows.length], [seal,'search',91])
  const {hazard,player}=heads,{weights,intercept}=hazard.old
  const payload={heads:{hazard:{...hazard,old:{weights,intercept}},player},model}
  for(const [w,n] of [[hazard.schedule,18],...[hazard.lost,hazard.win,hazard.wave].map(t=>[t,68]),
    ...player.weights.map(t=>[t,25]),...Object.values(model.weights).map(t=>[t,30])])
    assert.ok(w.length===n&&w.every(Number.isFinite))
  assert.equal(digest(model),result.candidate)
  return {payload,result,rows,heads}
}
export async function frozen(verify=false){
  const {payload,result}=read(),core=await pack(true)
  assert.equal(core.key,engine)
  // Capture the exact two existing factories inside a private scope.
  // Supply no rows, traces or post-match optimizer to the browser.
  const contents=[
    "import {choose} from './mistvale-evolution-inlet-advance-value.mjs'",
    'const local=Object.create(null)',
    'function install(globalThis){'+core.js+'}',
    'install(local)',
    'const {heads,model}='+JSON.stringify(payload),
    'const pick=x=>choose(model,x)',
    'const {launch,player}=local.MistvaleAdvance',
    'globalThis.MistvaleAdvanceFrozen=Object.freeze({launch:launch(heads),player:player(heads,pick),choose:pick})'
  ].join('\n')
  const output=await build({stdin:{contents,sourcefile:'frozen.js',resolveDir:dir},
    platform:'browser',format:'iife',target:'es2022',minify:true,bundle:true,metafile:true,
    legalComments:'none',charset:'utf8',write:false})
  assert.deepEqual(Object.keys(output.metafile.inputs).map(p=>p.replaceAll('\\','/').split('/').pop()).sort(),
    ['frozen.js','mistvale-evolution-inlet-advance-value.mjs'])
  assert.equal(output.outputFiles.length,1)
  assert.deepEqual(Object.values(output.metafile.outputs)[0].imports,[])
  const js=output.outputFiles[0].text,key=hash(js),dist=join(root,'frozen',key),file=join(dist,'controller.js')
  assert.doesNotMatch(js,/<\/script|node:|\b(?:fetch|WebSocket|XMLHttpRequest|Worker|indexedDB|localStorage|process|require|module|exports|Buffer|eval|Function|import|document|navigator|rng|replay|trace|winner|losses|history|positives|stalled|records|examples|trigger)\b|\b[a-f0-9]{64}\b/)
  const ticket={key,bytes:Buffer.byteLength(js),core:engine,seal,heads:digest(payload.heads),
    model:digest(payload.model),payload:digest(payload),passed:result.passed}
  if(!verify&&!existsSync(file)){
    mkdirSync(dist,{recursive:true})
    writeFileSync(file,js,{flag:'wx'})
  }
  assert.equal(hash(readFileSync(file)),key)
  save(dist,'manifest',ticket,verify)
  return {ticket,dist,js}
}
if(import.meta.main)console.log((await frozen(process.argv.includes('--verify'))).ticket)
