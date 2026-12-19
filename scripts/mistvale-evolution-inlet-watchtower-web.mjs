// Opt-in single-file export. Reuse the signed Shoal kernel including its
// protected views, per-seat memory, stale-turn guard and command checks.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'

export const home=join(inlet,'../inlet-watchtower-web')
export const file='Mistvale-Watchtower.html'
const prior=join(inlet,'../inlet-shoal-web',parent)
const read=p=>readFileSync(p,'utf8')
const eq=assert.deepEqual
const revision=sha(read(new URL(import.meta.url)))
function once(s,src,to){
  eq(s.split(src).length,2,'Ambiguous signed Shoal marker '+src.slice(0,42))
  return s.replace(src,()=>to)
}
export function original(){
  const m=get(prior,'manifest'),kernel=read(join(prior,'shoal.js')),html=read(join(prior,m.file))
  eq([digest(m),sha(kernel),sha(html),m.split],[parent,m.js,m.html,'search'])
  return {m,kernel,html}
}
export function sandbox(js,name='MistvaleWatchtower'){
  return new Script(js+'\n;globalThis.'+name).runInNewContext({structuredClone},
    {contextCodeGeneration:{strings:false,wasm:false}})
}
export function compile(){
  // Include exactly the portable economy module. No trial runner, scenario
  // table, other candidate or outcome can enter this closure.
  const src=read(new URL('./mistvale-evolution-inlet-watchtower-project.mjs',import.meta.url))
  eq([...src.matchAll(/^export function (\w+)\(/gm)].map(t=>t[1]),['projectOrder','closeProject'])
  const body=src.replace(/^export function /gm,'function ').replace(/^[ \t]*\/\/[^\n]*/gm,'')
  assert.doesNotMatch(body,/<\/script|node:|\b(?:import|export|require|process|eval|fetch|XMLHttpRequest|WebSocket|window|document|seed|rng|trace|winner|result|archive|ffaId|seat|checkpoint|outAt)\b/)
  const code=[
    'const watchtower=(()=>{',body,
    'return (M,ctx,base,record,weights,group)=>{',
    '  const build=(m,c,f,r)=>shoalDeploy.launch(m,c,f,r,weights,group)',
    "  return closeProject(build,'finish')(M,ctx,base,record)",
    '}', '})();'
  ].join('\n')
  return {code,source:sha(src)}
}
export function embed({m,kernel,html}){
  const {code,source}=compile(),policy=sha(code)
  // The factory runs once per session before the first action. Each new
  // protected turn invokes the returned function on the current view.
  let js=once(kernel,'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let c=zt(t,y),g=watchtower(t,d,f,p,e,c);')
  js=once(js,'globalThis.MistvaleShoal=','\n'+code+'\nglobalThis.MistvaleWatchtower=')
  js=once(js,'Inlet Shoal trial','Watchtower project finish')
  const host={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(host)
  eq(digest(host.v1313Model.weights.campaign),m.hash)
  html=once(html,kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleWatchtower.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('瞭望塔 · 工程收官','Watchtower · Project finish')")
  html=once(html,'<meta name="mistvale-shoal-model"','<meta name="mistvale-watchtower-policy" content="'+policy+'">\n<meta name="mistvale-shoal-model"')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  return {js,html,source,policy}
}
export function pack(verify=false){
  const base=original(),{js,html,source,policy}=embed(base)
  const manifest={revision,file,parent,shoal:base.m.hash,source,policy,mode:'finish',
    split:'search',promotion:false,scope:'Late city projects, one economy order per eligible turn before the original Shoal controller.',
    local:'When no physical seat is supplied, the original Shoal opening keeps its V13.12 fallback.',
    js:sha(js),html:sha(html),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'watchtower.js':js,'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,js}
}
if(import.meta.main)console.log(pack(cli()).folder)
