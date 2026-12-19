// Single-file Shoal experiment with a second, public recruitment decision.
import assert from 'node:assert/strict'
import {join,basename,dirname} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {adapt} from './mistvale-evolution-inlet-harbor-pair-web-local.mjs'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {hash} from './mistvale-evolution-inlet-shoal-web.mjs'
import {augmented,effects} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {menu,observe} from './mistvale-evolution-inlet-lance-delay-policy.mjs'

export const root=join(home,'../inlet-lance-harbor-web'),file='Mistvale-Lance-Harbor.html'
const dir=dirname(fileURLToPath(import.meta.url)),eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(s,from,to){
  eq(s.split(from).length,2,'Ambiguous shell marker '+from)
  return s.replace(from,()=>to)
}
export function publicPolicy(policy){
  // Get the feature vocabulary from the live formula, never a saved example.
  const unit=new Proxy({},{get:()=>1})
  const v={c:unit,x:unit,now:unit}
  const vector=(xs,n)=>{
    assert.ok(Array.isArray(xs)&&xs.length===n&&[...xs].every(Number.isFinite))
    return [...xs]
  }
  const head=({keys,mean,scale,w,margin},inputs,shared=false)=>{
    const names=new Set(Object.keys(inputs))
    assert.ok(Array.isArray(keys)&&new Set(keys).size===keys.length&&[...keys].every(k=>names.has(k)))
    const n=keys.length
    const stats={keys:[...keys],mean:vector(mean,n),scale:vector(scale,n)}
    if(shared)return {...stats,w:vector(w,n+1)}
    assert.ok(Number.isFinite(margin)&&margin>=0)
    return {...stats,w:Object.fromEntries(menu.map(a=>[a,vector(w[a],n+1)])),margin}
  }
  const {pick,board,wide,shared}=policy
  eq(pick,'both')
  return {pick,board:head(board,observe(v)),wide:head(wide,augmented(v,unit)),
    shared:head(shared,effects(v,unit).base,true)}
}
function portable(name,src){
  const part=(a,b)=>{
    const start=src.indexOf(a),end=src.indexOf(b,start+1)
    assert.ok(start>=0&&end>start)
    return src.slice(start,end)
  }
  if(name==='inlet-lance-harbor-live')return part('import {board as opening}','import {checked}')+
    part('export function harborCore(','export function harborPlayer(')
  if(name==='inlet-hex-plane')return part('export function adjacency(','function unitFeatures')
  return src
}
export async function compile(){
  const sources={},allowed=['inlet-lance-harbor-live','inlet-lance-delay-policy','inlet-hex-plane',
    'inlet-shoal-board-view','inlet-shoal-window-view','inlet-tide-board','inlet-tide-field',
    'inlet-bastion-field','role-matrix','inlet-lance-harbor-preview','inlet-lance-harbor-policy',
    'inlet-lance-harbor-effect','detach-lanes','contact-field','relief-mask']
  const entry="export {harborCore} from './mistvale-evolution-inlet-lance-harbor-live.mjs';"+
    "export {decide} from './mistvale-evolution-inlet-lance-harbor-effect.mjs';"
  const r=await build({stdin:{contents:entry,resolveDir:dir},bundle:true,write:false,metafile:true,
    platform:'browser',target:'es2022',format:'iife',globalName:'harborLive',minify:true,
    legalComments:'none',plugins:[{name:'harbor-live',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(dirname(path)===dir&&allowed.includes(name),path)
        const contents=portable(name,readFileSync(path,'utf8'))
        sources[name]=sha(contents)
        return {contents,loader:'js'}
      })
    }}]})
  eq(Object.values(r.metafile.outputs)[0].imports,[])
  eq(Object.keys(sources).sort(),allowed.sort())
  const code=r.outputFiles[0].text
  // Both views use literal zero for hypothetical shop offers.
  const publicOnly=code.replaceAll('seed:{value:0},rng:{value:0}','')
    .replace('.seed={value:0,enumerable:!0,writable:!0,configurable:!0}','')
  assert.doesNotMatch(publicOnly,/<\/script|node:|\b(?:seed|rng|process|require|fetch|XMLHttpRequest|WebSocket|winner|workerData|checkpoint|replay|traceHash|localStorage|document|archive)\b|\b[a-f0-9]{64}\b/)
  return {code,sources:Object.fromEntries(Object.entries(sources).sort())}
}
export function shell(base,code,policy){
  eq(base.m.hash,hash)
  const model=publicPolicy(policy),key=digest(model)
  // The pinned Grid/Shoal runtime supplies h(arm) = release(...,plans[arm]).
  // Its wrapper owns command checks, sight limits, and private seat memory.
  assert.ok(base.kernel.includes('if(y==="guild"||y==="line")return(...c)=>te(...c,P0[y])'))
  let js=once(adapt(base.kernel),'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let g=harborLive.harborCore(t,d,f,p,e,harborPolicy,shoalDeploy,h);')
  js=once(js,'Inlet Shoal trial','Lance recruitment preview')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',
    code+'\nconst harborPolicy='+JSON.stringify(model)+';\nglobalThis.MistvaleLanceHarbor=Object.freeze({')
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceHarbor').install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install','globalThis.MistvaleLanceHarbor.install')
  html=once(html,'<meta name="mistvale-shoal-model"',
    '<meta name="mistvale-lance-harbor" content="'+key+'">\n<meta name="mistvale-shoal-model"')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('第五回合三方案预览研究版','Round five recruitment preview')")
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  return {js,html,model}
}
export async function pack(policy,verify=false,training=null){
  const {code,sources}=await compile(),{js,html,model}=shell(original(),code,policy)
  const manifest={revision,parent,file,base:hash,split:'search',promotion:false,training,
    rule:'limited / base, guild or line / first command of round five',sources,
    model:digest(model),code:sha(code),js:sha(js),html:sha(html),
    features:[model.board,model.wide,model.shared].map(t=>t.keys.length),
    modelBytes:Buffer.byteLength(JSON.stringify(model)),policyBytes:Buffer.byteLength(code),
    pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'harbor.js':js,
    'policy.json':JSON.stringify(model)+'\n','manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,model}
}
export async function packFrozen(verify=false){
  const {frozenPolicy,revision:study}=await import('./mistvale-evolution-inlet-lance-harbor-eval.mjs')
  const policy=frozenPolicy(9)
  eq(publicPolicy(policy),policy)
  eq(digest(policy),'0ca8a1fe001fbf2bca294a3e2703a696bfc5d2e0f565c95d978668e308896e59')
  return pack(policy,verify,{last:9,study,leader:policy.pick,policy:digest(policy)})
}
if(import.meta.main)console.log((await packFrozen(cli())).folder)
