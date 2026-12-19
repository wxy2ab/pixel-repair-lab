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
import {extract as core} from './mistvale-evolution-inlet-rung-web.mjs'
import {root as training} from './mistvale-evolution-inlet-rung-loop.mjs'
import {root as source,header} from './mistvale-evolution-inlet-rung-stop.mjs'
import {fit,evaluate,summary} from './mistvale-evolution-inlet-rung-stop-learn.mjs'
import {size} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
export const root=join(home,'../inlet-rung-stop-web')
export const file='Mistvale-Rung-Stop.html'
function once(s,a,b){
  eq(s.split(a).length,2,'Ambiguous browser template')
  return s.replace(a,()=>b)
}
export function extract(n){
  const base=core(n),plan=get(source,'plan')
  eq(plan,header())
  const history=[],totals=summary([])
  let chain=digest(plan),model
  for(let j=0;j<n;j++){
    const dir=join(source,'map-'+j),t=get(dir,'ticket'),rows=get(dir,'rows')
    const seal=get(source,'closed-'+j),p=get(training,'closed-'+j)
    eq(t,{j,chain,source:digest(p),history:digest(history),stop:fit(history)})
    const input=join(training,'map-'+j),ticket=get(input,'ticket'),references=get(input,'rows')
    eq([digest(references),digest(ticket)],[p.rows,p.ticket])
    eq(rows.map(t=>t.seat),ticket.m.seats)
    for(const r of rows){
      const {seat,i,start,changes,proof,...measured}=r
      const parent=references[seat]
      eq([i,start.link,start.y],[parent.i,parent.control,parent.b])
      eq(measured,evaluate(start,changes,t.stop,ticket.m.players))
      eq((changes.at(-1)?.result??start).link,parent.link)
      history.push(...measured.labels)
    }
    if(history.length>4096)history.splice(0,history.length-4096)
    model=get(dir,'model')
    const {stop,...raw}=model
    eq(stop,fit(history))
    eq(raw,get(input,'model').model)
    const current=summary(rows)
    for(const k in current)totals[k]+=current[k]
    eq(seal,{chain,j,source:digest(p),ticket:digest(t),model:digest(model),rows:digest(rows),current,totals})
    chain=digest(seal)
  }
  const {stop}=model
  eq(stop.weights.length,size)
  const weights={...base.weights,stop}
  eq(weights,model)
  return {weights,chain}
}
export function pack(n,verify=false){
  return compileGuard(n,verify,extract(n),{root,file,revision,zh:'连续换招 · 择机停止',en:'Selective targeting'})
}
export async function compileGuard(n,verify,{weights,chain},variant){
  const base=original(),{file,root,zh,en}=variant
  eq(weights.stop.weights.length,size)
  assert.ok(weights.stop.weights.every(Number.isFinite)&&Number.isFinite(weights.stop.threshold))
  const {outputFiles}=await build({stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),
    contents:"import {choose} from './mistvale-evolution-inlet-rung-policy.mjs';"+
      "import {guarded as player,accept} from './mistvale-evolution-inlet-rung-stop-policy.mjs';"+
      'export const allow=x=>accept(model.stop,x);'+
      'const model='+JSON.stringify(weights)+';export const decide=options=>choose(model,options);'+
      'export const wrap=build=>player(build,model);'},
    bundle:true,platform:'browser',write:false,globalName:'rungPlayer',format:'iife',minify:true,target:'es2022'})
  const code=outputFiles[0].text
  assert.doesNotMatch(code,/node:|<\/script|process\.|\b(?:require|fetch|XMLHttpRequest|WebSocket|winner|outAt|rescue|refine|archive|seed|rng)\b/)
  let js=once(base.kernel,'let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
    'let c=zt(t,y),g=rungPlayer.wrap((...params)=>shoalDeploy.launch(...params,e,c))(t,d,f,p);')
  js=once(js,'Inlet Shoal trial','Rung selective targeting')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze({',code+'\nglobalThis.MistvaleRung=Object.freeze({allow:rungPlayer.allow,scoreContinuation:rungPlayer.decide,')
  const api=sandbox(js,'MistvaleRung'),host={v1312Model:{},v1312Turn(){}}
  api.install(host)
  eq(api.scoreContinuation([]),null)
  eq(digest(host.v1313Model.weights.campaign),base.m.hash)
  const student=digest(weights)
  let html=once(base.html,base.kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleRung.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('"+zh+"','"+en+"')")
  html=once(html,'<meta name="mistvale-shoal-model"','<meta name="mistvale-rung-model" content="'+student+'">\n<meta name="mistvale-shoal-model"')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const manifest={revision,variant:variant.revision,n,chain,split:'search',promotion:false,base:base.m.hash,student,
    js:sha(js),html:sha(html),policy:sha(code),file,bytes:Buffer.byteLength(code)}
  const key=digest(manifest),folder=join(root,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'manifest.json':JSON.stringify(manifest,null,2)+'\n',
    'student.json':JSON.stringify(weights)+'\n','rung.js':js}))
    save(folder,name,body,verify)
  return {key,manifest,folder,js,weights}
}
if(import.meta.main)console.log((await pack(Number(process.argv[3]),cli())).folder)
