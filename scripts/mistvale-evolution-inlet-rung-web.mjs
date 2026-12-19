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
import {root as source} from './mistvale-evolution-inlet-rung-loop.mjs'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
export const root=join(home,'../inlet-rung-web')
export const file='Mistvale-Rung.html'
function once(s,a,b){
  eq(s.split(a).length,2,'Ambiguous browser template')
  return s.replace(a,()=>b)
}
import {width} from './mistvale-evolution-inlet-rung-policy.mjs'
import {setup,input} from './mistvale-evolution-inlet-rung-loop.mjs'
import {fit,advance} from './mistvale-evolution-inlet-rung-learn.mjs'
export function publicModel({live,margin,heads,mix,penalty,maxLoss,margin2}){
  for(const t of [margin,mix,penalty,maxLoss,margin2])assert.ok(Number.isFinite(t))
  assert.ok(mix>=0&&mix<=1&&maxLoss>=0&&maxLoss<=1&&penalty>=1)
  eq(heads.length,4)
  for(const w of [live,...heads])if(w!==null)assert.ok(Array.isArray(w)&&w.every(Number.isFinite))
  if(live!==null)eq(live.length,33)
  for(const w of heads)if(w!==null)eq(w.length,width)
  return {live,margin,heads,mix,penalty,maxLoss,margin2}
}
export function extract(n){
  assert.ok(Number.isSafeInteger(n)&&n>0)
  const plan=get(source,'plan')
  eq(plan,setup())
  const history=[]
  let chain=digest(plan),prev=plan.source,diag={dry:0,bad:0},student
  for(let j=0;j<n;j++){
    const {m,first,source:prior}=input(j,prev)
    const weights=fit(first,history,diag)
    const seal=get(source,'closed-'+j),d=join(source,'map-'+j)
    const t=get(d,'ticket'),rows=get(d,'rows'),labels=get(d,'labels')
    eq(t,{j,chain,m,source:prior,weights,history:digest(history)})
    eq([seal.j,seal.chain,seal.source,seal.ticket,seal.rows,seal.labels],
      [j,chain,prior,digest(t),digest(rows),digest(labels)])
    eq(rows.map(r=>r.seat),m.seats)
    history.push(...labels)
    if(history.length>4096)history.splice(0,history.length-4096)
    diag=advance(diag,rows)
    eq(diag,seal.diag)
    student=fit(first,history,diag)
    eq([digest(student),digest(get(d,'model'))],[seal.model,seal.model])
    chain=digest(seal);prev=prior
  }
  return {chain,weights:publicModel(student.model),diag}
}
export async function pack(n,verify=false){
  const {weights,chain}=extract(n),base=original()
  const {outputFiles}=await build({stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),
    contents:"import {player,choose} from './mistvale-evolution-inlet-rung-policy.mjs';"+
      'const model='+JSON.stringify(weights)+';export const decide=options=>choose(model,options);'+
      'export const wrap=build=>player(build,model);'},
    bundle:true,platform:'browser',write:false,globalName:'rungPlayer',format:'iife',minify:true,target:'es2022'})
  const code=outputFiles[0].text
  assert.doesNotMatch(code,/node:|<\/script|process\.|\b(?:require|fetch|XMLHttpRequest|WebSocket|winner|outAt|rescue|refine|archive|seed|rng)\b/)
  let js=once(base.kernel,'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let c=zt(t,y),g=rungPlayer.wrap((...params)=>shoalDeploy.launch(...params,e,c))(t,d,f,p);')
  js=once(js,'Inlet Shoal trial','Rung adaptive targeting')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',code+'\nglobalThis.MistvaleRung=Object.freeze({scoreContinuation:rungPlayer.decide,')
  const api=sandbox(js,'MistvaleRung'),host={v1312Model:{},v1312Turn(){}}
  api.install(host)
  eq(api.scoreContinuation([]),null)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  const student=digest(weights)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleRung.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('连续换招 · 自训练','Adaptive targeting')")
  html=once(html,'<meta name="mistvale-shoal-model"','<meta name="mistvale-rung-model" content="'+student+'">\n<meta name="mistvale-shoal-model"')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const manifest={revision,n,chain,split:'search',promotion:false,base:base.m.hash,student,
    js:sha(js),html:sha(html),policy:sha(code),file,bytes:Buffer.byteLength(code)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'manifest.json':JSON.stringify(manifest,null,2)+'\n',
    'student.json':JSON.stringify(weights)+'\n','rung.js':js}))
    save(folder,name,body,verify)
  return {key,manifest,folder,js,weights}
}
if(import.meta.main)console.log((await pack(Number(process.argv[3]),cli())).folder)
