// Embed the four online heads in the frozen Shoal shell. Search labels,
// tickets and map-specific information stay in the training directory.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {width} from './mistvale-evolution-inlet-stance-policy.mjs'

export const root=join(home,'../inlet-stance-web')
export const file='Mistvale-Stance.html'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(str,from,to){
  eq(str.split(from).length,2,'Ambiguous Shoal template')
  return str.replace(from,()=>to)
}
export function publicModel(m,space=false){
  eq(Object.keys(m).sort(),['heads','margin','mix','penalty'])
  const {heads,mix,penalty,margin}=m
  assert.ok([mix,penalty,margin].every(Number.isFinite))
  assert.ok(mix>=0&&mix<=1&&penalty>=0)
  if(heads===null){
    eq(mix,0)
    return {heads:null,mix,penalty,margin}
  }
  assert.ok(Array.isArray(heads)&&heads.length===4)
  eq(width,34)
  for(const w of heads){
    assert.ok(Array.isArray(w)&&w.length===width+(space?16:0))
    for(const v of w)assert.ok(Number.isFinite(v))
  }
  return {heads:heads.map(w=>[...w]),mix,penalty,margin}
}
export async function compile(model,space=false){
  const entry="import {player} from './mistvale-evolution-inlet-stance-"+(space?'space':'policy')+".mjs';"+
    'const model='+JSON.stringify(publicModel(model,space))+';export const wrap=build=>player(build,model);'
  const {outputFiles,metafile}=await build({
    stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:entry},
    bundle:true,write:false,metafile:true,platform:'browser',globalName:'stancePlayer',
    format:'iife',minify:true,target:'es2022'
  })
  const used=Object.entries(Object.values(metafile.outputs)[0].inputs)
    .filter(([name,meta])=>meta.bytesInOutput&&name!=='<stdin>').map(([name])=>basename(name)).sort()
  const files=['contact-field','detach-lanes','inlet-stance-policy']
  if(space)files.push('inlet-stance-space')
  eq(used,files.map(name=>'mistvale-evolution-'+name+'.mjs'))
  const code=outputFiles[0].text
  assert.doesNotMatch(code,/node:|<\/script|process\.|\b(?:require|fetch|XMLHttpRequest|WebSocket|workerData|winner|outAt|archive|checkpoint|traceHash|trainingRows)\b/)
  // place() omits rng and seed by name when building a hypothetical view.
  assert.doesNotMatch(code.replace(/!==["'](?:rng|seed)["']/g,''),/\b(?:rng|seed)\b/)
  return code
}
export function embed(base,code,student){
  let js=once(base.kernel,'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let c=zt(t,y),g=stancePlayer.wrap((...args)=>shoalDeploy.launch(...args,e,c))(t,d,f,p);')
  js=once(js,'Inlet Shoal trial','Stance firing positions')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',
    code+'\nglobalThis.MistvaleStance=Object.freeze({')
  const host={v1312Model:{},v1312Turn(){}}
  sandbox(js,'MistvaleStance').install(host)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleStance.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('攻击站位研究版','Firing position trial')")
  html=once(html,'<meta name="mistvale-shoal-model"',
    '<meta name="mistvale-stance-model" content="'+student+'">\n<meta name="mistvale-shoal-model"')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  return {js,html}
}
async function spatial(n){
  const {root:source,fit}=await import('./mistvale-evolution-inlet-stance-space-train.mjs')
  let chain=digest(get(source,'plan')),bad=0,weights
  const history=[]
  for(let j=0;j<n;j++){
    const dir=join(source,'map-'+j),seal=get(source,'closed-'+j),ticket=get(dir,'ticket')
    eq([seal.j,seal.chain,seal.ticket,ticket.j,ticket.chain],[j,chain,digest(ticket),j,chain])
    eq(ticket.weights,fit(history,bad))
    const labels=get(dir,'labels')
    eq([digest(labels),digest(get(dir,'rows')),digest(get(dir,'frames'))],[seal.labels,seal.rows,seal.frames])
    history.push(...labels)
    if(history.length>4096)history.splice(0,history.length-4096)
    bad=seal.bad
    weights=fit(history,bad)
    eq([digest(weights),get(dir,'model')],[seal.model,weights])
    chain=digest(seal)
  }
  return {source,model:weights.model}
}
export async function pack(n,verify=false,space=false){
  assert.ok(Number.isSafeInteger(n)&&n>0)
  const {extract,root:previous}=await import('./mistvale-evolution-inlet-stance-loop.mjs')
  const {source,model}=space?await spatial(n):{source:previous,model:extract(n)}
  const weights=publicModel(model,space),student=digest(weights)
  const plan=get(source,'plan'),seal=get(source,'closed-'+(n-1))
  eq([plan.split,seal.j],['search',n-1])
  const base=original(),code=await compile(weights,space)
  const {js,html:page}=embed(base,code,student)
  const html=space?once(page,"T('攻击站位研究版','Firing position trial')",
    "T('协同站位研究版','Team positioning trial')"):page
  const manifest={revision,parent,file,n,plan:digest(plan),seal:digest(seal),
    split:'search',promotion:false,base:base.m.hash,student,
    js:sha(js),html:sha(html),policy:sha(code),modelBytes:Buffer.byteLength(JSON.stringify(weights)),
    policyBytes:Buffer.byteLength(code),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'stance.js':js,
    'manifest.json':JSON.stringify(manifest,null,2)+'\n','student.json':JSON.stringify(weights)+'\n'}))
    save(folder,name,body,verify)
  return {key,manifest,folder,weights,source}
}
if(import.meta.main)console.log((await pack(Number(process.argv[3]),cli(),process.argv.includes('--space'))).folder)
