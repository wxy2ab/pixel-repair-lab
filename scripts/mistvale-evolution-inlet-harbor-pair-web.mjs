// Import the frozen learner only in the exporter. The browser receives
// live scores and the previous Shoal executor, never the replay scheduler.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {Script} from 'node:vm'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export const home=join(inlet,'..','inlet-harbor-pair-web')
export const file='Mistvale-Harbor-Pair.html'
export const neutral=Object.freeze({mode:'compete',margin:.015,risk:0,cost:.4})
export const parent='70347c186d1f9dc0ae23efdb01301eb1805a6d9f7c2e889151f83d4ede362428'
const study='241e27f9399bfe178c42049ff570b273f7f6b2024e0391ebcbbef4ef336a071d'
const frozen='b7a1797a20069aebdd04b518ead8f0ecf3a7785cda2780771da1fb2e752660e4'
const eq=assert.deepEqual
const read=p=>readFileSync(p,'utf8')
export const sha=x=>createHash('sha256').update(x).digest('hex')
const prior=join(inlet,'..','inlet-shoal-web',parent)
const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c')
const once=(s,a,b)=>{
  eq(s.split(a).length,2,'Ambiguous Shoal template '+a.slice(0,45))
  return s.replace(a,()=>b)
}
export function save(folder,name,body,verify){
  const path=join(folder,name)
  if(!verify){
    try{writeFileSync(path,body,{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  }
  eq(sha(read(path)),sha(body),name)
}
export function project(model){
  const {names,baseline,groups}=model
  const live={names,baseline,groups:Object.fromEntries(Object.entries(groups).map(([group,{arms,live}])=>
    [group,{arms,live}]))}
  eq(Object.keys(names).sort(),['board','matrix'])
  eq([names.board.length,names.matrix.length,baseline.nx],[188,249,464])
  eq(Object.keys(groups).sort(),['duel','multi','siege','town'])
  for(const {arms,live:heads} of Object.values(live.groups)){
    eq(heads.length,2)
    for(const head of heads)eq([head.nx,head.bias.length],[464,2*arms.length])
  }
  assert.doesNotMatch(JSON.stringify(live),/"(?:search|priorities|audit|routes|results|reference|seed|rng|winner|trace|maps)":/)
  return live
}
export async function load(){
  const {root,locked}=await import('./mistvale-evolution-inlet-harbor-pair-study.mjs')
  const full=locked().models.matrix.value,plan=get(root,'plan')
  eq([basename(root),plan.split,digest(full)],[study,'search',frozen])
  const manifest=get(prior,'manifest'),weights=get(prior,'weights')
  eq([digest(manifest),digest(weights)],[parent,manifest.hash])
  return {live:project(full),manifest,weights}
}

// Static module allowlist. Isolate each module's lexical bindings. Extract
// only the live section of mixed modules and reject remaining imports.
export function compile(){
  const sources={}
  function code(name,start,end){
    let src=read(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url))
    sources[name]=sha(src)
    const i=start?src.indexOf(start):0,j=end?src.indexOf(end):src.length
    assert.ok(i>=0&&j>i,name)
    src=src.slice(i,j).replace(/^import \{[^\n]+\} from '\.\/mistvale-evolution-[a-z0-9-]+\.mjs'\s*$/gm,'')
      .replace(/^export /gm,'').replace(/^\s*\/\/[^\n]*/gm,'').trim()
    assert.doesNotMatch(src,/\b(?:import|export|require|priorities|combine|reference|search|fetch|process|window|document|Worker|XMLHttpRequest|navigator|WebSocket|checkpoint|winner)\b|node:|<\/script/i)
    return src
  }
  const part=(names,body)=>'const {'+names+'}=(()=>{\n'+body+'\nreturn {'+names+'}})();'
  const js=[
    'const harbor=(()=>{',
    part('adjacency',code('inlet-hex-plane','export function adjacency','function unitFeatures')),
    part('point,distance,arrival,field',code('inlet-tide-field')),
    part('inspect',code('inlet-tide-board')),
    part('relations',part('matrix',code('role-matrix'))+'\n'+code('inlet-bastion-field')),
    part('board',code('inlet-shoal-board-view')),
    part('matrix',code('inlet-harbor-matrix')),
    part('family,opening',code('inlet-shoal-policy','export function family','export function live(')),
    part('chance,select,inputs',code('inlet-harbor-pair-policy','const clip=','export function reference(')),
    'const rule=Object.freeze('+literal(neutral)+');',
    'function infer(c,x,m){',
    'const incumbent=shoalDeploy.pick(shoalWeights,c),scores=x&&m?chance(shoalWeights.pair,c,x,m):[];',
    'return {arm:select(scores,incumbent,rule),incumbent,scores}}',
    'function read(M,c,v){const x=board(M,v),m=x&&matrix(M,v);',
    'return {...infer(c,x,m),fields:x&&inputs(shoalWeights.pair.names,c,x,m)}}',
    'return {infer,read}})();'
  ].join('\n')
  return {js,sources}
}
export function sandbox(js){
  return new Script(js+'\n;globalThis.MistvaleHarborPair').runInNewContext({structuredClone},
    {contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  const {live,manifest,weights}=await load(),{js:predictor,sources}=compile()
  const kernel=read(join(prior,'shoal.js')),page=read(join(prior,manifest.file))
  eq([sha(kernel),sha(page)],[manifest.js,manifest.html])
  const joined={...weights,pair:live},hash=digest(joined)
  let js=once(kernel,'const shoalWeights='+literal(weights)+';',
    'const shoalWeights='+literal(joined)+';\n'+predictor+'\n')
  js=once(js,'let u=Ne(t,f);r({stage:"routing",window:"opening",round:1,arm:u,c:f})',
    'let {arm:u,fields:y,incumbent:z}=harbor.read(e,f,s);r({stage:"routing",window:"opening",round:1,arm:u,c:f,fields:y,incumbent:z})')
  js=once(js,'decide:v=>{const c=shoalDeploy.observe(v);return c?shoalDeploy.pick(shoalWeights,c):"base"}',
    'infer:harbor.infer,decide:(c,x,m)=>harbor.infer(c,x,m).arm')
  js=once(once(js,'globalThis.MistvaleShoal=','globalThis.MistvaleHarborPair='),'Inlet Shoal trial','Harbor Pair trial')
  assert.doesNotMatch(js,/<\/script|node:|\b(?:workerData|process|require|fetch|XMLHttpRequest|WebSocket|winner|checkpoint|priorities|trainingRows)\b|\.(?:seed|rng)\b/)
  const host={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(host)
  eq(digest(host.v1313Model.weights.campaign),hash)
  let html=once(page,kernel,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleHarborPair.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('港湾开局研究版','Harbor opening trial')")
  html=once(html,'<meta name="mistvale-shoal-model" content="'+manifest.hash+'">',
    '<meta name="mistvale-harbor-pair-model" content="'+hash+'">')
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  const data=JSON.stringify(live)+'\n'
  const receipt={revision:sha(read(new URL(import.meta.url))),file,parent,study,split:'search',promotion:false,
    incumbent:manifest.hash,hash,rule:neutral,sources,fields:live.baseline.nx,
    live:digest(live),parameters:sha(data),js:sha(js),html:sha(html),bytes:Buffer.byteLength(js),
    modelBytes:Buffer.byteLength(data),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'harbor-pair.js':js,'live.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,receipt,js,live,weights}
}
export function cli(){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  return process.argv[2]==='--verify'
}
if(import.meta.main)console.log((await pack(cli())).folder)
