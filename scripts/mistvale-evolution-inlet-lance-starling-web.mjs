// SEARCH only. Reuse the R1 / R5 window, with three direct comparisons.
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
import {observe} from './mistvale-evolution-inlet-lance-delay-policy.mjs'

export const root=join(home,'../inlet-lance-starling-web'),file='Mistvale-Lance-Starling.html'
const dir=dirname(fileURLToPath(import.meta.url)),eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(s,from,to){
  eq(s.split(from).length,2,'Ambiguous shell marker '+from)
  return s.replace(from,()=>to)
}
export function publicPolicy(policy){
  // Get the feature vocabulary from the live formula, never a saved example.
  const unit=new Proxy({},{get:()=>1})
  const names=new Set(Object.keys(observe({c:unit,x:unit,now:unit})))
  const {keys,mean,scale,w,mode}=policy
  assert.ok(Array.isArray(keys)&&new Set(keys).size===keys.length&&keys.every(k=>names.has(k)))
  eq(mode,'agree')
  const vector=(xs,n)=>{
    assert.ok(Array.isArray(xs)&&xs.length===n&&[...xs].every(Number.isFinite))
    return [...xs]
  }
  const rows=Object.fromEntries(['base/guild','base/line','guild/line'].map(arm=>[arm,vector(w[arm],keys.length+1)]))
  const result={keys:[...keys],mean:vector(mean,keys.length),scale:vector(scale,keys.length),w:rows,mode}
  return JSON.parse(JSON.stringify(result))
}
function portable(name,src){
  const part=(a,b)=>{
    const start=src.indexOf(a),end=src.indexOf(b,start+1)
    assert.ok(start>=0&&end>start)
    return src.slice(start,end)
  }
  if(name==='inlet-lance-starling-pairs'){
    return part('import {menu','import {update}')+part('const id=','export function create')+
      src.slice(src.indexOf('export function choices('))
  }
  if(name==='inlet-lance-delay-live')return part('import {board as opening}','import {decide}')+
    "import {route as decide} from './mistvale-evolution-inlet-lance-starling-pairs.mjs';\n"+
    part('export function delayCore(','export function delayPlayer(')
  if(name==='inlet-hex-plane')return part('export function adjacency(','function unitFeatures')
  return src
}
export async function compile(){
  const sources={},allowed=['inlet-lance-starling-pairs','inlet-lance-harbor-policy','inlet-lance-delay-live','inlet-lance-delay-policy','inlet-hex-plane',
    'inlet-shoal-board-view','inlet-shoal-window-view','inlet-tide-board','inlet-tide-field',
    'inlet-bastion-field','role-matrix']
  const entry="export {delayCore} from './mistvale-evolution-inlet-lance-delay-live.mjs';"+
    "export {route as decide} from './mistvale-evolution-inlet-lance-starling-pairs.mjs';"
  const r=await build({stdin:{contents:entry,resolveDir:dir},bundle:true,write:false,metafile:true,
    platform:'browser',target:'es2022',format:'iife',globalName:'delayLive',minify:true,
    legalComments:'none',plugins:[{name:'delay-live',setup(b){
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
    'let g=delayLive.delayCore(t,d,f,p,e,delayPolicy,shoalDeploy,h);')
  js=once(js,'Inlet Shoal trial','Starling paired recruitment')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',
    code+'\nconst delayPolicy='+JSON.stringify(model)+';\nglobalThis.MistvaleLanceStarling=Object.freeze({')
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceStarling').install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install','globalThis.MistvaleLanceStarling.install')
  html=once(html,'<meta name="mistvale-shoal-model"',
    '<meta name="mistvale-lance-starling" content="'+key+'">\n<meta name="mistvale-shoal-model"')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('双方案比较研究版','Starling recruitment trial')")
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  return {js,html,model}
}
export async function pack(policy,verify=false,training=null){
  const {code,sources}=await compile(),{js,html,model}=shell(original(),code,policy)
  const manifest={revision,parent,file,base:hash,split:'search',promotion:false,training,
    rule:'limited / base, guild or line / first command of round five',sources,
    model:digest(model),code:sha(code),js:sha(js),html:sha(html),features:model.keys.length,
    modelBytes:Buffer.byteLength(JSON.stringify(model)),policyBytes:Buffer.byteLength(code),
    pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'starling.js':js,
    'policy.json':JSON.stringify(model)+'\n','manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,model}
}
export async function packFrozen(verify=false,last=10){
  const {root}=await import('./mistvale-evolution-inlet-lance-starling-forward.mjs')
  const {get}=await import('./mistvale-evolution-inlet-purse-data.mjs')
  const report=get(root,'through-'+last),policy=get(root,'policy-'+last),plan=get(root,'plan')
  eq([report.policy,report.j,plan.split],[digest(policy),last,'search'])
  eq(publicPolicy(policy),policy)
  return pack(policy,verify,{last,stamp:digest(report),policy:report.policy})
}
if(import.meta.main)console.log((await packFrozen(cli(),Number(process.argv[3]??10))).folder)
