// SEARCH export. The browser receives only the decision-time dependency
// graph, the three risk heads and the pinned Shoal controller.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {build} from 'esbuild'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {adapt} from './mistvale-evolution-inlet-harbor-pair-web-local.mjs'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'

const eq=assert.deepEqual,revision=sha(readFileSync(new URL(import.meta.url)))
export const root=join(home,'../inlet-lance-osprey-web'),file='Mistvale-Lance-Osprey.html'
export const through=48
const live='./mistvale-evolution-inlet-lance-osprey-'
const allowed=new Set([
  ...['live','moves','field','risk','focus'].map(t=>live+t+'.mjs'),
  ...['inlet-crossfire-policy','contact-field','detach-lanes','relief-mask'].map(t=>'./mistvale-evolution-'+t+'.mjs')
])
function once(s,a,b){
  eq(s.split(a).length,2,'Unexpected Shoal template '+a.slice(0,44))
  return s.replace(a,()=>b)
}
export function publicPolicy({net,arm}){
  const {n,mean,scale,w}=net
  eq([n,arm],[27,'initiative'])
  const vector=a=>{
    assert.ok(Array.isArray(a)&&a.length===n&&[...a].every(Number.isFinite))
    return [...a]
  }
  assert.ok(Array.isArray(w)&&w.length===3&&[...w].every(Array.isArray))
  const model={arm,net:{n,mean:vector(mean),scale:vector(scale),w:w.map(vector)}}
  assert.ok(model.net.scale.every(x=>x>0))
  return model
}
export async function compile(){
  const sources={}
  const entry=[
    "import {driver} from '"+live+"live.mjs'",
    'export function start(M,ctx,base,record,launch,weights,group,policy){',
    '  const build=(m,c,f,r)=>launch(m,c,f,r,weights,group)',
    '  return driver(build,structuredClone(policy))(M,ctx,base,record)',
    '}'
  ].join('\n')
  const bundle=await build({stdin:{contents:entry,loader:'js'},write:false,bundle:true,minify:true,
    platform:'browser',format:'iife',globalName:'ospreyLive',target:'es2022',metafile:true,legalComments:'none',
    plugins:[{name:'osprey-inference',setup(b){
      b.onResolve({filter:/.*/},({path,kind})=>{
        assert.ok(kind==='import-statement'&&allowed.has(path),'Unexpected inference dependency '+path)
        return {path,namespace:'osprey'}
      })
      b.onLoad({filter:/.*/,namespace:'osprey'},({path})=>{
        const contents=readFileSync(new URL(path,import.meta.url),'utf8')
        sources[path]=sha(contents)
        return {contents,loader:'js'}
      })
    }}]})
  eq(bundle.outputFiles.length,1)
  eq(Object.values(bundle.metafile.outputs)[0].imports,[])
  eq(Object.keys(sources).sort(),[...allowed].sort())
  const code=bundle.outputFiles[0].text
  assert.doesNotMatch(code,/<\/script|node:|\b(?:fetch|XMLHttpRequest|WebSocket|require|process|eval|document|localStorage|workerData|traceHash|checkpoint|winner|brier)\b|Math\.random|\bimport\s*\(|\.(?:seed|rng)\b|three binary outcomes|risk width|\b[a-f0-9]{64}\b/i)
  return {code,sources:Object.fromEntries(Object.entries(sources).sort())}
}

export function shell(base,code,policy){
  eq([digest(base.m),base.m.split,sha(base.kernel),sha(base.html)],[parent,'search',base.m.js,base.m.html])
  const model=publicPolicy(policy)
  let js=once(adapt(base.kernel),'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let c=zt(t,y),g=ospreyLive.start(t,d,f,p,shoalDeploy.launch,e,c,ospreyPolicy);')
  js=once(js,'Inlet Shoal trial','Osprey commander trial')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',
    code+'\nconst ospreyPolicy='+JSON.stringify(model)+';\nglobalThis.MistvaleLanceOsprey=Object.freeze({')
  assert.doesNotMatch(js,/<\/script/i)
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceOsprey').install(host)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleLanceOsprey.install(globalThis.MV)')
  html=once(html,'<meta name="mistvale-shoal-model"',
    '<meta name="mistvale-lance-osprey" content="'+digest(model)+'">\n<meta name="mistvale-shoal-model"')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('主将应急研究版','Osprey commander trial')")
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  return {js,html,model}
}

export async function pack(verify=false){
  const {root:school,plan,read}=await import('./mistvale-evolution-inlet-lance-osprey-school.mjs')
  eq([plan.split,plan.from],['search',through])
  const policy={arm:'initiative',net:read(through).full}
  const training={through,protocol:digest(plan),stamp:digest(get(school,'through-'+through))}
  const {code,sources}=await compile()
  const base=original(),{js,html,model}=shell(base,code,policy)
  eq(model,policy)
  const manifest={revision,split:'search',promotion:false,file,parent,base:base.m.hash,training,
    sources,model:digest(model),code:sha(code),js:sha(js),html:sha(html),
    modelBytes:Buffer.byteLength(JSON.stringify(model)),policyBytes:Buffer.byteLength(code),
    pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'osprey.js':js,
    'policy.json':JSON.stringify(model)+'\n','manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {folder,key,manifest,model}
}
if(import.meta.main)console.log((await pack(cli())).folder)
