// Embed the joint firing, movement and stopping policies in the frozen Shoal shell. Search labels,
// tickets and map-specific information stay in the training directory.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {embed} from './mistvale-evolution-inlet-stance-web.mjs'
import {secondModel} from './mistvale-evolution-inlet-duet-web.mjs'
import {pair,checkpoint,root as source} from './mistvale-evolution-inlet-duet-guard.mjs'
import {setPriority,constants} from 'node:os'

export const root=join(home,'../inlet-duet-guard-web')
export const file='Mistvale-Duet-Guard.html'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(str,from,to){
  eq(str.split(from).length,2,'Ambiguous Shoal template')
  return str.replace(from,()=>to)
}
export function publicModel({stop,...joint}){
  return pair(secondModel(joint),stop)
}
export async function compile(model){
  eq(publicModel(model),model)
  const entry="import {player} from './mistvale-evolution-inlet-duet-guard-policy.mjs';"+
    'const model='+JSON.stringify(model)+';export const wrap=build=>player(build,model);'
  const {outputFiles,metafile}=await build({
    stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:entry},
    bundle:true,write:false,metafile:true,platform:'browser',globalName:'stancePlayer',
    format:'iife',minify:true,target:'es2022'
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,meta])=>meta.bytesInOutput&&name!=='<stdin>').map(([name])=>basename(name)).sort()
  eq(used,['contact-field','detach-lanes','inlet-duet-guard-policy','inlet-duet-policy',
    'inlet-duet-second','inlet-rung-policy','inlet-rung-stop-policy','inlet-selfplay-policy',
    'inlet-stance-policy','inlet-stance-space','inlet-watchtower-choice','inlet-watchtower-policy'].map(name=>'mistvale-evolution-'+name+'.mjs'))
  const code=outputFiles[0].text
  assert.doesNotMatch(code,/node:|<\/script|process\.|\b(?:require|fetch|XMLHttpRequest|WebSocket|workerData|winner|outAt|archive|checkpoint|traceHash|trainingRows)\b/)
  // place() omits rng and seed by name when building a hypothetical view.
  assert.doesNotMatch(code.replace(/!==["'](?:rng|seed)["']/g,''),/\b(?:rng|seed)\b/)
  return code
}
export async function pack(n,verify=false){
  const plan=get(source,'plan')
  eq(plan.split,'search')
  assert.ok(Number.isSafeInteger(n)&&n>=0&&(n+1)%plan.interval===0)
  const {weights:raw,before,source:retained,spec}=checkpoint(n)
  // Validate the projection, then preserve the exact key order used in
  // the ticket so the browser's public model has the same digest.
  eq(publicModel(raw),raw)
  const weights=raw,student=digest(weights)
  const dir=join(source,'before-'+n),ticket=get(dir,'ticket')
  const receipt=digest(n+1===plan.interval?plan:get(source,'checked-'+(n-plan.interval)))
  eq(ticket,{j:n,receipt,source:retained,before,student})
  const base=original(),code=await compile(weights)
  const draft=embed(base,code,student)
  let js=once(draft.js,'Stance firing positions','Duet guarded actions')
  js=once(js,'globalThis.MistvaleStance=','globalThis.MistvaleDuetGuard=')
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleDuetGuard').install(host)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  let html=once(draft.html,draft.js,js)
  html=once(html,'globalThis.MistvaleStance.install','globalThis.MistvaleDuetGuard.install')
  html=once(html,'mistvale-stance-model','mistvale-duet-guard-model')
  html=once(html,"T('攻击站位研究版','Firing position trial')","T('换招时机与站位研究版','Tactical timing and positioning')")
  const manifest={revision,parent,file,beforeMap:n,plan:digest(plan),ticket:digest(ticket),retained,
    split:'search',promotion:false,base:base.m.hash,student,
    js:sha(js),html:sha(html),policy:sha(code),modelBytes:Buffer.byteLength(JSON.stringify(weights)),
    policyBytes:Buffer.byteLength(code),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'duet-guard.js':js,
    'manifest.json':JSON.stringify(manifest,null,2)+'\n','student.json':JSON.stringify(weights)+'\n'}))
    save(folder,name,body,verify)
  return {key,manifest,folder,weights,source,ticket,spec}
}
if(import.meta.main){
  const verify=cli()
  setPriority(0,constants.priority.PRIORITY_LOW)
  console.log((await pack(Number(process.argv[3]),verify)).folder)
}
