// Opt-in Shoal page. Only the live defer controller and its fixed
// parameters are added. No map, trial or saved decision is an input.
import assert from 'node:assert/strict'
import {join,basename,dirname} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {plans} from './mistvale-evolution-inlet-lance-bank.mjs'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {embed} from './mistvale-evolution-inlet-stance-web.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {hash} from './mistvale-evolution-inlet-shoal-web.mjs'

export const root=join(home,'../inlet-lance-defer-web'),file='Mistvale-Lance-Defer.html'
const dir=dirname(fileURLToPath(import.meta.url)),eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
function once(s,from,to){
  eq(s.split(from).length,2,'Ambiguous shell marker '+from)
  return s.replace(from,()=>to)
}
function portable(name,src){
  const slice=(from,to)=>{
    const i=src.indexOf(from),j=src.indexOf(to,i+1)
    assert.ok(i>=0&&j>i)
    return src.slice(i,j)
  }
  if(name==='harbor-clear')return slice('import {publicAPI}','import {driver as original')+
    slice('export function visible(','export function driver(')
  if(name==='relief-public')return slice('export function publicVolley(','export function publicAxis(')
  if(name==='inlet-lance-policy')return slice('const active=','export function player(')
  return src
}
// Keep the original controller source intact so the first intervention
// is tested once per game, with the same private Shoal memory throughout.
export async function compile(){
  eq(plans.volley,{stock:0,launch:0,last:45,margin:1.12,limit:0,screen:0,side:0})
  const sources={},allowed=['inlet-lance-bank','inlet-lance-policy','inlet-lance-contact',
    'inlet-lance-pincer','inlet-lance-defer',
    'relief-public','relief-mask','harbor-clear','outrider-wing','detach-lanes','contact-field']
  const entry="import {defer} from './mistvale-evolution-inlet-lance-defer.mjs';"+
    'export const enabled=c=>c.victory==="leaders"&&!!c.townLimits?.actions;'+
    'export const wrap=build=>(...args)=>{let start;return v=>{'+
    'start??=(enabled(v.config)?defer(build):build)(...args);return start(v)}}'
  const r=await build({stdin:{contents:entry,resolveDir:dir},bundle:true,write:false,metafile:true,
    platform:'browser',target:'es2022',format:'iife',globalName:'stancePlayer',minify:true,
    legalComments:'none',plugins:[{name:'lance-defer-live',setup(b){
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
  assert.doesNotMatch(code.replace(/!==["'](?:rng|seed)["']/g,''),/<\/script|node:|\b(?:seed|rng|process|require|fetch|XMLHttpRequest|WebSocket|winner|workerData|checkpoint|replay|traceHash|localStorage|document)\b|\b[a-f0-9]{64}\b/)
  return {code,sources:Object.fromEntries(Object.entries(sources).sort())}
}
export async function pack(verify=false){
  const {code,sources}=await compile(),base=original()
  eq(base.m.hash,hash)
  const policy=sha(code),draft=embed(base,code,policy)
  let js=once(draft.js,'Stance firing positions','Lance defer')
  js=once(js,'globalThis.MistvaleStance=','globalThis.MistvaleLanceDefer=')
  const host={v1312Turn(){},v1312Model:{}}
  sandbox(js,'MistvaleLanceDefer').install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(draft.html,draft.js,js)
  html=once(html,'globalThis.MistvaleStance.install','globalThis.MistvaleLanceDefer.install')
  html=once(html,'mistvale-stance-model','mistvale-lance-defer-policy')
  html=once(html,"T('攻击站位研究版','Firing position trial')","T('主将战集火与夹击研究版','Commander volley and pincer trial')")
  const manifest={revision,parent,file,base:hash,split:'search',promotion:false,
    rule:'leaders/limited',controller:'defer',settings:plans.volley,sources,policy,js:sha(js),html:sha(html),
    policyBytes:Buffer.byteLength(code),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'lance-defer.js':js,
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))save(folder,name,body,verify)
  return {key,folder,manifest}
}
if(import.meta.main)console.log((await pack(cli())).folder)
