import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli,save,pinned} from './mistvale-evolution-inlet-purse-web.mjs'
import {embedded,sha} from './mistvale-evolution-inlet-shoal-web-bundle.mjs'
import {extend,pack as previous} from './mistvale-evolution-inlet-shoal-web.mjs'
import {models,common,root} from './mistvale-evolution-inlet-shoal-study.mjs'
const eq=assert.deepEqual
const parent='70347c186d1f9dc0ae23efdb01301eb1805a6d9f7c2e889151f83d4ede362428'
export const network='104956ba48036a1b6a54fcd17b131115042c9b804c9ba4e8ad680f0973518408'
export const home=join(inlet,'../inlet-shoal-net-web')
export const file='Mistvale-Inlet-Shoal-Net.html'
const revision=sha(readFileSync(new URL(import.meta.url)))
const base=join(inlet,'../inlet-grid-web',pinned)
const here=dirname(fileURLToPath(import.meta.url))
const allowed=new Set(['role-matrix','inlet-hex-plane','inlet-bastion-field','inlet-tide-board',
  'inlet-tide-field','inlet-shoal-board-view','inlet-shoal-value','inlet-shoal-policy'])
const once=(s,a,b)=>{
  eq(s.split(a).length,2,'Ambiguous frozen code span')
  return s.replace(a,()=>b)
}
export function load(){
  const model=models().map.model,plan=get(root,'plan'),report=get(root,'summary')
  eq([digest(report),plan.split,plan.common,common,digest(model)],
    ['e74997d3166526e5c5a7421700add15c17c8c52bc5164b957a769b59cb15c8c2','search',
      common,{margin:.015,cost:.5,risk:0},network])
  eq([model.kind,model.width,model.nets.length,model.norm.keys.length,model.norm.mean.length],['map',24,3,88,115])
  assert.ok(model.norm.keys.every(k=>!k.startsWith('matrix_')))
  return model
}
export async function predictor(){
  const contents=[
    "import {board} from './mistvale-evolution-inlet-shoal-board-view.mjs'",
    "import {decide,predict} from './mistvale-evolution-inlet-shoal-value.mjs'",
    'export const infer=(w,c,x)=>decide(predict(w.model,c,x),w.common)',
    'export function read(M,w,c,v){const x=board(M,v);return {arm:infer(w,c,x),fields:x&&w.model.norm.keys.map(k=>x[k])}}'
  ].join('\n')
  const files=new Map()
  const output=await build({stdin:{contents,resolveDir:here,sourcefile:'net.js'},target:'es2022',
    globalName:'shoalNet',format:'iife',platform:'browser',bundle:true,write:false,metafile:true,
    minify:true,legalComments:'none',treeShaking:true,plugins:[{name:'public',setup(b){
      b.onLoad({filter:/.*/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(dirname(path)===here&&allowed.has(name),'Unexpected input '+name)
        const contents=readFileSync(path,'utf8')
        files.set(name,sha(contents))
        return {contents,loader:'js'}
      })
    }}]})
  eq(Object.values(output.metafile.outputs)[0].imports,[])
  const js=output.outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|node:|\b(?:trace|trainingRows|workerData|process|require|module|document|fetch|WebSocket|XMLHttpRequest|indexedDB|localStorage|winner|checkpoint)\b|\.(?:seed|rng)\b/)
  return {js,sources:Object.fromEntries([...files].sort())}
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleShoalNet').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  const prior=await previous(true)
  eq(prior.key,parent)
  const {player,selector}=prior.weights,model=load(),weights={common,model,player,selector}
  const hash=digest(weights),old=await embedded(),net=await predictor()
  eq(old.hash,'874d29b66ca64e06a5f233b664ebf01088e817d6c25102d67f202f927d258090')
  const origin=get(base,'manifest'),kernel=readFileSync(join(base,'grid.js'),'utf8')
  eq([digest(origin),sha(kernel)],[pinned,origin.js])
  // Keep the original per-seat session, mask, observer and actor. Replace
  // only the model invocation inside the first protected turn.
  const dispatcher=once(old.js,'let u=Ne(t,f);r({stage:"routing",window:"opening",round:1,arm:u,c:f})',
    'let {arm:u,fields:y}=shoalNet.read(e,t,f,s);r({stage:"routing",window:"opening",round:1,arm:u,c:f,fields:y})')
  let js=extend(kernel,weights,net.js+'\n'+dispatcher)
  js=once(js,'decide:v=>{const c=shoalDeploy.observe(v);return c?shoalDeploy.pick(shoalWeights,c):"base"}',
    'decide:(c,x)=>shoalNet.infer(shoalWeights,c,x)')
  js=once(once(js,'globalThis.MistvaleShoal=','globalThis.MistvaleShoalNet='),'Inlet Shoal trial','Inlet Shoal Net trial')
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  eq(digest(M.v1313Model.weights.campaign),hash)
  const body=readFileSync(join(prior.folder,prior.receipt.file),'utf8')
  const oldJS=readFileSync(join(prior.folder,'shoal.js'),'utf8')
  eq([sha(body),sha(oldJS)],[prior.receipt.html,prior.receipt.js])
  let html=once(body,oldJS,js)
  html=once(html,'globalThis.MistvaleShoal.install(globalThis.MV)','globalThis.MistvaleShoalNet.install(globalThis.MV)')
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')","T('浅滩神经网络研究版','Shoal neural trial')")
  html=once(html,'<meta name="mistvale-shoal-model" content="'+prior.receipt.hash+'">',
    '<meta name="mistvale-shoal-net-model" content="'+hash+'">')
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,parent,hash,network,split:'search',promotion:false,common,
    player:digest(player),selector:digest(selector),source:basename(root),inputs:net.sources,
    js:sha(js),html:sha(html),parameters:sha(data),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [k,v] of Object.entries({[file]:html,'shoal-net.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,k,v,verify)
  return {key,folder,receipt,weights}
}
if(import.meta.main)console.log((await pack(cli())).folder)
