// Portable public policy layered over the signed Shoal driver. Bind only
// the live decision heads. Do not serialize plans, seeds or search weights.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {root as source} from './mistvale-evolution-inlet-ladder-loop.mjs'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
export const root=join(home,'../inlet-ladder-web')
export const file='Mistvale-Ladder.html'
function once(s,a,b){
  eq(s.split(a).length,2,'Ambiguous browser template')
  return s.replace(a,()=>b)
}
export function publicModel({margin,threshold,team,live}){
  for(const x of [margin,threshold])assert.ok(Number.isFinite(x))
  for(const [w,n] of [[team,32],[live,33]])assert.ok(w===null||Array.isArray(w)&&w.length===n&&w.every(Number.isFinite))
  return {live,margin,team,threshold}
}
export function extract(n){
  assert.ok(Number.isSafeInteger(n)&&n>0)
  const p=get(source,'plan')
  eq(p.split,'search')
  let chain=digest(p),model
  for(let j=0;j<n;j++){
    const seal=get(source,'closed-'+j),d=join(source,'map-'+j),ticket=get(d,'ticket')
    model=get(d,'model')
    eq([ticket.j,ticket.chain,seal.chain,seal.j,seal.ticket,seal.model,seal.rows,seal.labels],
      [j,chain,chain,j,digest(ticket),digest(model),digest(get(d,'rows')),digest(get(d,'labels'))])
    chain=digest(seal)
  }
  return {n,chain,weights:publicModel(model)}
}
export async function pack(n,verify=false){
  const {weights,chain}=extract(n),base=original()
  const {outputFiles}=await build({stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),
    contents:"import {player,pick} from './mistvale-evolution-inlet-ladder-policy.mjs';"+
      'const model='+JSON.stringify(weights)+';export const choose=(c,e)=>pick(c,e,model);'+
      'export const wrap=build=>player(build,model);'},
    bundle:true,platform:'browser',write:false,globalName:'ladderPlayer',format:'iife',minify:true,target:'es2022'})
  const code=outputFiles[0].text
  assert.doesNotMatch(code,/node:|<\/script|process\.|\b(?:require|fetch|XMLHttpRequest|WebSocket|winner|outAt|rescue|refine|archive|seed|rng)\b/)
  let js=once(base.kernel,'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let c=zt(t,y),g=ladderPlayer.wrap((...params)=>shoalDeploy.launch(...params,e,c))(t,d,f,p);')
  js=once(js,'Inlet Shoal trial','Ladder coordinated strikes')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',code+'\nglobalThis.MistvaleLadder=Object.freeze({choose:ladderPlayer.choose,')
  const api=sandbox(js,'MistvaleLadder'),host={v1312Model:{},v1312Turn(){}}
  api.install(host)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  const student=digest(weights)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleLadder.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('协同攻击 · 自训练','Coordinated strikes')")
  html=once(html,'<meta name="mistvale-shoal-model"','<meta name="mistvale-ladder-model" content="'+student+'">\n<meta name="mistvale-shoal-model"')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const manifest={revision,n,chain,split:'search',promotion:false,base:base.m.hash,student,
    js:sha(js),html:sha(html),policy:sha(code),file,bytes:Buffer.byteLength(code)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'manifest.json':JSON.stringify(manifest,null,2)+'\n',
    'student.json':JSON.stringify(weights)+'\n','ladder.js':js}))
    save(folder,name,body,verify)
  return {key,manifest,folder,js,weights}
}
if(import.meta.main)console.log((await pack(Number(process.argv[3]),cli())).folder)
