// Embed the public retargeting and movement policies in the frozen Shoal shell. Search labels,
// tickets and map-specific information stay in the training directory.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {embed,publicModel as stance} from './mistvale-evolution-inlet-stance-web.mjs'
import {publicModel as rung} from './mistvale-evolution-inlet-rung-web.mjs'

export const root=join(home,'../inlet-duet-web')
export const file='Mistvale-Duet.html'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(str,from,to){
  eq(str.split(from).length,2,'Ambiguous Shoal template')
  return str.replace(from,()=>to)
}
export function publicModel(m){
  eq(Object.keys(m).sort(),['attack','gate','space'])
  const {weights,mix}=m.gate
  eq(Object.keys(m.gate).sort(),['mix','weights'])
  assert.ok(Number.isFinite(mix)&&mix>=0&&mix<=1)
  if(weights===null)eq(mix,0)
  else assert.ok(Array.isArray(weights)&&weights.length===12&&[...weights].every(Number.isFinite))
  const attack=rung(m.attack)
  eq(Object.keys(attack).sort(),Object.keys(m.attack).sort())
  for(const w of [attack.live,...attack.heads])if(w)assert.ok([...w].every(Number.isFinite))
  return {attack,space:stance(m.space,true),gate:{weights:weights&&[...weights],mix}}
}
export function secondModel(m){
  eq(Object.keys(m).sort(),['duet','enabled','stance'])
  eq(typeof m.enabled,'boolean')
  return {duet:publicModel(m.duet),stance:stance(m.stance),enabled:m.enabled}
}
export async function compile(model,second=false){
  const entry="import {player} from './mistvale-evolution-inlet-duet-"+(second?'second':'policy')+".mjs';"+
    'const model='+JSON.stringify(second?secondModel(model):publicModel(model))+';export const wrap=build=>player(build,model);'
  const {outputFiles,metafile}=await build({
    stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:entry},
    bundle:true,write:false,metafile:true,platform:'browser',globalName:'stancePlayer',
    format:'iife',minify:true,target:'es2022'
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,meta])=>meta.bytesInOutput&&name!=='<stdin>').map(([name])=>basename(name)).sort()
  eq(used,['contact-field','detach-lanes','inlet-duet-policy',...(second?['inlet-duet-second']:[]),'inlet-rung-policy','inlet-selfplay-policy',
    'inlet-stance-policy','inlet-stance-space','inlet-watchtower-choice','inlet-watchtower-policy'].map(name=>'mistvale-evolution-'+name+'.mjs'))
  const code=outputFiles[0].text
  assert.doesNotMatch(code,/node:|<\/script|process\.|\b(?:require|fetch|XMLHttpRequest|WebSocket|workerData|winner|outAt|archive|checkpoint|traceHash|trainingRows)\b/)
  // place() omits rng and seed by name when building a hypothetical view.
  assert.doesNotMatch(code.replace(/!==["'](?:rng|seed)["']/g,''),/\b(?:rng|seed)\b/)
  return code
}
export async function pack(n,verify=false,second=false){
  assert.ok(Number.isSafeInteger(n)&&n>=0)
  const {extract,root:source}=second?await import('./mistvale-evolution-inlet-duet-second-loop.mjs'):
    await import('./mistvale-evolution-inlet-duet-loop.mjs')
  const weights=(second?secondModel:publicModel)(await extract(n)),student=digest(weights)
  const plan=get(source,'plan'),dir=join(source,'map-'+n),ticket=get(dir,'ticket')
  eq([plan.split,ticket.j],['search',n])
  eq(ticket.weights,weights)
  const base=original(),code=await compile(weights,second)
  const draft=embed(base,code,student)
  let js=once(draft.js,'Stance firing positions','Duet tactical choice')
  js=once(js,'globalThis.MistvaleStance=','globalThis.MistvaleDuet=')
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleDuet').install(host)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  let html=once(draft.html,draft.js,js)
  html=once(html,'globalThis.MistvaleStance.install','globalThis.MistvaleDuet.install')
  html=once(html,'mistvale-stance-model','mistvale-duet-model')
  html=once(html,"T('攻击站位研究版','Firing position trial')","T('换招与站位研究版','Target and position trial')")
  const manifest={revision,parent,file,beforeMap:n,plan:digest(plan),ticket:digest(ticket),
    split:'search',promotion:false,base:base.m.hash,student,
    js:sha(js),html:sha(html),policy:sha(code),modelBytes:Buffer.byteLength(JSON.stringify(weights)),
    policyBytes:Buffer.byteLength(code),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'duet.js':js,
    'manifest.json':JSON.stringify(manifest,null,2)+'\n','student.json':JSON.stringify(weights)+'\n'}))
    save(folder,name,body,verify)
  return {key,manifest,folder,weights,source,ticket}
}
if(import.meta.main)console.log((await pack(Number(process.argv[3]),cli(),process.argv.includes('--second'))).folder)
