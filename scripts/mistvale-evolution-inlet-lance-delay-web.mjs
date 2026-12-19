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
import {menu,observe} from './mistvale-evolution-inlet-lance-delay-policy.mjs'

export const root=join(home,'../inlet-lance-delay-web'),file='Mistvale-Lance-Delay.html'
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
  const {keys,mean,scale,w,margin}=policy
  assert.ok(Array.isArray(keys)&&new Set(keys).size===keys.length&&keys.every(k=>names.has(k)))
  assert.ok(Number.isFinite(margin)&&margin>=0)
  const vector=(xs,n)=>{
    assert.ok(Array.isArray(xs)&&xs.length===n&&[...xs].every(Number.isFinite))
    return [...xs]
  }
  const rows=Object.fromEntries(menu.map(arm=>[arm,vector(w[arm],keys.length+1)]))
  const result={keys:[...keys],mean:vector(mean,keys.length),scale:vector(scale,keys.length),w:rows,margin}
  return JSON.parse(JSON.stringify(result))
}
function portable(name,src){
  const part=(a,b)=>{
    const start=src.indexOf(a),end=src.indexOf(b,start+1)
    assert.ok(start>=0&&end>start)
    return src.slice(start,end)
  }
  if(name==='inlet-lance-delay-live')return part('import {board as opening}','import {checked}')+
    part('export function delayCore(','export function delayPlayer(')
  if(name==='inlet-hex-plane')return part('export function adjacency(','function unitFeatures')
  return src
}
export async function compile(){
  const sources={},allowed=['inlet-lance-delay-live','inlet-lance-delay-policy','inlet-hex-plane',
    'inlet-shoal-board-view','inlet-shoal-window-view','inlet-tide-board','inlet-tide-field',
    'inlet-bastion-field','role-matrix']
  const entry="export {delayCore} from './mistvale-evolution-inlet-lance-delay-live.mjs';"+
    "export {decide} from './mistvale-evolution-inlet-lance-delay-policy.mjs';"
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
  js=once(js,'Inlet Shoal trial','Lance recruitment delay')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',
    code+'\nconst delayPolicy='+JSON.stringify(model)+';\nglobalThis.MistvaleLanceDelay=Object.freeze({')
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceDelay').install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install','globalThis.MistvaleLanceDelay.install')
  html=once(html,'<meta name="mistvale-shoal-model"',
    '<meta name="mistvale-lance-delay" content="'+key+'">\n<meta name="mistvale-shoal-model"')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('第五回合招募研究版','Round five recruitment trial')")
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
  for(const [name,body] of Object.entries({[file]:html,'delay.js':js,
    'policy.json':JSON.stringify(model)+'\n','manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,model}
}
export async function packFrozen(verify=false,last=9){
  const {readFrozen}=await import('./mistvale-evolution-inlet-lance-delay-study.mjs')
  const {policy,report,stamp}=readFrozen(last)
  eq(publicPolicy(policy),policy)
  return pack(policy,verify,{last,stamp,leader:report.leader,policy:report.policy})
}
if(import.meta.main)console.log((await packFrozen(cli(),Number(process.argv[3]??9))).folder)
