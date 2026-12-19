// SEARCH only. Reuse the R1 / R5 window for the staged decision.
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
import {weights} from './mistvale-evolution-inlet-lance-kestrel-source.mjs'

export const root=join(home,'../inlet-lance-kestrel-web'),file='Mistvale-Lance-Kestrel.html'
const dir=dirname(fileURLToPath(import.meta.url)),eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(s,from,to){
  eq(s.split(from).length,2,'Ambiguous shell marker '+from)
  return s.replace(from,()=>to)
}
// Limit the package to inference parameters. No archived examples,
// learner balances, scheduler data or per-map choices are embedded.
export function publicPolicy(p,map){
  eq(p.active,{2:'net',3:'guard',4:'together'})
  const town=map.heads.town,width=map.width+1
  eq(town.arms,['caravan','foundry','guild','line'])
  const net={width:map.width,heads:{town:{arms:town.arms,offset:0}},norm:map.norm,
    nets:map.nets.map(({W,U})=>({W,U:U.slice(width*town.offset,width*(town.offset+16))}))}
  const early=p.table.early,ffa=p.pairs.ffa
  for(const v of Object.values(early))for(const row of Object.values(v))
    assert.ok(row.length===4&&row.every(Number.isFinite))
  for(const row of Object.values(ffa.w))assert.ok(row.length===ffa.keys.length+1&&row.every(Number.isFinite))
  return {map:net,active:p.active,table:{early},pairs:{ffa}}
}
function portable(name,src){
  if(name==='inlet-hex-plane'){
    const i=src.indexOf('export function adjacency('),j=src.indexOf('function unitFeatures',i+1)
    assert.ok(i>=0&&j>i)
    return src.slice(i,j)
  }
  return src
}
export async function compile(){
  const sources={},allowed=['inlet-lance-kestrel-live','inlet-lance-kestrel-choice','inlet-lance-kestrel-policy',
    'inlet-lance-routing','inlet-shoal-value','inlet-shoal-policy','inlet-lance-delay-policy','inlet-hex-plane',
    'inlet-shoal-board-view','inlet-shoal-window-view','inlet-tide-board','inlet-tide-field','inlet-bastion-field','role-matrix']
  const entry="export {core} from './mistvale-evolution-inlet-lance-kestrel-live.mjs';"+
    "export {prepare,opening,close} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs';"
  const r=await build({stdin:{contents:entry,resolveDir:dir},bundle:true,write:false,metafile:true,
    platform:'browser',target:'es2022',format:'iife',globalName:'kestrelLive',minify:true,
    legalComments:'none',plugins:[{name:'kestrel-live',setup(b){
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
  const model=policy,key=digest(model)
  // The pinned Grid/Shoal runtime supplies h(arm) = release(...,plans[arm]).
  // Its wrapper owns command checks, sight limits, and private seat memory.
  assert.ok(base.kernel.includes('if(y==="guild"||y==="line")return(...c)=>te(...c,P0[y])'))
  let js=once(adapt(base.kernel),'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let g=kestrelLive.core(t,d,f,p,e,kestrelPolicy,shoalDeploy,h);')
  js=once(js,'Inlet Shoal trial','Kestrel opening and recruitment')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',
    code+'\nconst kestrelPolicy='+JSON.stringify(model)+';\nglobalThis.MistvaleLanceKestrel=Object.freeze({')
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceKestrel').install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install','globalThis.MistvaleLanceKestrel.install')
  html=once(html,'<meta name="mistvale-shoal-model"',
    '<meta name="mistvale-lance-kestrel" content="'+key+'">\n<meta name="mistvale-shoal-model"')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('双阶段开局研究版','Kestrel recruitment trial')")
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  return {js,html,model}
}
export async function pack(policy,verify=false,training=null){
  const {code,sources}=await compile(),{js,html,model}=shell(original(),code,policy)
  const manifest={revision,parent,file,base:hash,split:'search',promotion:false,training,
    rule:'limited towns / public opening / common round 5 only',sources,
    model:digest(model),code:sha(code),js:sha(js),html:sha(html),features:[model.map.norm.keys.length,model.pairs.ffa.keys.length],
    modelBytes:Buffer.byteLength(JSON.stringify(model)),policyBytes:Buffer.byteLength(code),
    pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'kestrel.js':js,
    'policy.json':JSON.stringify(model)+'\n','manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,model}
}
export async function packFrozen(verify=false,last=10){
  const {root}=await import('./mistvale-evolution-inlet-lance-kestrel-relay.mjs')
  const {get}=await import('./mistvale-evolution-inlet-purse-data.mjs')
  const report=get(root,'through-'+last),policy=get(root,'policy-'+last),plan=get(root,'plan')
  eq([report.policy,report.j,plan.split],[digest(policy),last,'search'])
  const live=publicPolicy(policy,weights())
  return pack(live,verify,{last,stamp:digest(report),policy:report.policy})
}
if(import.meta.main)console.log((await packFrozen(cli(),Number(process.argv[3]??10))).folder)
