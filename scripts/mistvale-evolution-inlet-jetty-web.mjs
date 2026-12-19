import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,save,sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'

export const home=join(inlet,'..','inlet-jetty-web')
export const file='Mistvale-Jetty-Duel.html'
const source=join(inlet,'..','inlet-shoal-web',parent)
const text=p=>readFileSync(p,'utf8')
const eq=assert.deepEqual
const revision=sha(text(new URL(import.meta.url)))
function once(s,old,next){
  eq(s.split(old).length,2,'Ambiguous marker '+old.slice(0,42))
  return s.replace(old,()=>next)
}
export function sandbox(js){
  return new Script(js+'\n;globalThis.MistvaleJetty').runInNewContext({structuredClone},
    {contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify){
  const dir=dirname(fileURLToPath(import.meta.url))
  const old=process.env.GOMAXPROCS
  process.env.GOMAXPROCS='1'
  let output
  try{
    const {build}=await import('esbuild')
    output=await build({absWorkingDir:dir,entryPoints:['mistvale-evolution-inlet-jetty-duel.mjs'],
      platform:'browser',target:'es2022',bundle:true,write:false,treeShaking:true,minify:true,
      format:'iife',legalComments:'none',globalName:'jettyDispatch',metafile:true})
  }finally{
    if(old===undefined)delete process.env.GOMAXPROCS
    else process.env.GOMAXPROCS=old
  }
  eq(Object.values(output.metafile.outputs)[0].imports,[])
  const sources={}
  for(const k of Object.keys(output.metafile.inputs).sort()){
    assert.match(k,/^mistvale-evolution-[a-z0-9-]+\.mjs$/)
    sources[k]=sha(text(join(dir,k)))
  }
  const bundle=output.outputFiles[0].text
  assert.doesNotMatch(bundle,/<\/script|\b(?:document|window|winner|checkpoint|trace|XMLHttpRequest|WebSocket|require|fetch|Worker|eval|import|process)\b|node:|\.(?:seed|rng)\b/)
  // Preserve the earlier signed public-view boundary, scheduler, carry and
  // menu. Drop its learner, weights and dispatch routine entirely.
  const m=get(source,'manifest'),shell=text(join(source,m.file)),kernel=text(join(source,'shoal.js'))
  eq([digest(m),sha(shell),sha(kernel)],[parent,m.html,m.js])
  const end=kernel.indexOf('var shoalDeploy=')
  assert.ok(end>0)
  const model={name:'Jetty duel diagnostic',policy:sha(bundle)}
  const hash=digest(model)
  const dispatch='let arm=jettyDispatch.route(y.config);p({stage:"routing",arm,round:y.round});let g=jettyDispatch.duel(t,d,f,p);'
  let js=once(kernel.slice(0,end),'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',dispatch)
  js=once(js,'Inlet Shoal trial',model.name)
  js+=bundle+'\nglobalThis.MistvaleJetty=Object.freeze({...Ft('+JSON.stringify(model)+'),route:jettyDispatch.route});})();\n'
  assert.doesNotMatch(js,/shoalDeploy|shoalWeights|<\/script|node:|\b(?:fetch|workerData|XMLHttpRequest|WebSocket)\b/)
  const host={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(shell,kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleJetty.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('双人主将诊断版','Jetty duel diagnostic')")
  html=once(html,'<meta name="mistvale-shoal-model" content="'+m.hash+'">',
    '<meta name="mistvale-jetty-model" content="'+hash+'">')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const manifest={revision,file,parent,hash,sources,js:sha(js),html:sha(html),
    split:'search',promotion:false,diagnostic:'Fog rule tuned on five historic duel losses. No held-out claim.',
    bytes:Buffer.byteLength(js),policyBytes:Buffer.byteLength(bundle),htmlBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'jetty.js':js,'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,manifest,js,folder}
}
if(import.meta.main)console.log((await pack(cli())).folder)
