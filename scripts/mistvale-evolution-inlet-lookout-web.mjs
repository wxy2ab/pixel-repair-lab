// Export a separate, opt-in page. Keep the pinned Shoal chooser, command
// implementation and public observer. Lookout never provides an order.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {home as inlet,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha,save,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {gates} from './mistvale-evolution-inlet-lookout-state.mjs'

const dir=dirname(fileURLToPath(import.meta.url))
const source=join(inlet,'../inlet-shoal-web',parent)
const read=p=>readFileSync(p,'utf8')
const eq=assert.deepEqual
export const home=join(inlet,'../inlet-lookout-web')
export function variant(){
  const key=process.argv[3]??'model'
  assert.ok(['pilot','model'].includes(key))
  return key
}
const revision=sha(read(new URL(import.meta.url)))
function once(s,a,b){
  eq(s.split(a).length,2,'Ambiguous Shoal marker '+a.slice(0,45))
  return s.replace(a,()=>b)
}
export function sandbox(js){
  return new Script(js+'\n;globalThis.MistvaleShoal').runInNewContext({structuredClone},
    {contextCodeGeneration:{strings:false,wasm:false}})
}
export function original(){
  const m=get(source,'manifest'),page=read(join(source,m.file)),kernel=read(join(source,'shoal.js'))
  eq([digest(m),sha(page),sha(kernel),m.split],[parent,m.html,m.js,'search'])
  return {m,page,kernel}
}
async function compile(){
  const old=process.env.GOMAXPROCS
  process.env.GOMAXPROCS='1'
  let output
  try{
    const {build}=await import('esbuild')
    const contents=[
      "import {observe,trajectory,gates} from './mistvale-evolution-inlet-lookout-state.mjs'",
      "import {predict} from './mistvale-evolution-inlet-lookout-value.mjs'",
      "import {recorder} from './mistvale-evolution-inlet-lookout-web-runtime.mjs'",
      'export const load=model=>recorder({observe,trajectory,gates,predict},model)'
    ].join('\n')
    output=await build({absWorkingDir:dir,stdin:{contents,resolveDir:dir},platform:'browser',target:'es2022',
      bundle:true,write:false,treeShaking:true,minify:true,format:'iife',charset:'utf8',
      legalComments:'none',globalName:'lookoutFactory',metafile:true})
  }finally{
    if(old===undefined)delete process.env.GOMAXPROCS
    else process.env.GOMAXPROCS=old
  }
  eq(Object.values(output.metafile.outputs)[0].imports,[])
  const sources={}
  for(const k of Object.keys(output.metafile.inputs).sort()){
    if(k==='<stdin>')continue
    assert.match(k,/^mistvale-evolution-inlet-(?:harbor-matrix|lookout-(?:state|value|web-runtime))\.mjs$/)
    sources[k]=sha(read(join(dir,k)))
  }
  const bundle=output.outputFiles[0].text
  assert.doesNotMatch(bundle,/<\/script|\b(?:document|window|winner|checkpoint|trace|XMLHttpRequest|WebSocket|require|fetch|Worker|eval|import|process)\b|node:|\.(?:seed|rng)\b/)
  return {bundle,sources}
}
export function embed({kernel,page,m},bundle,model,pilot=false){
  const literal=JSON.stringify(model).replaceAll('<','\\u003c')
  assert.doesNotMatch(literal,/"(?:trace|winner|seed|rng|maps|archive|checkpoint|results|labels|rows|targets)":/)
  let js=once(kernel,'let u=xt(t,o,y=>{if(!l){',
    'const watch=lookout.driver(t);let u=xt(t,o,y=>{watch.sample(y);if(!l){')
  js=once(js,'Object.assign(u,{choice:()=>m})',
    'Object.assign(u,{choice:()=>m,scores:watch.scores,attach:watch.bind})')
  js=once(js,'g.turn=g.begin(f)','g.begin.attach(f),g.turn=g.begin(f)')
  js=once(js,'globalThis.MistvaleShoal=Object.freeze(',
    '\n'+bundle+'\nconst lookout=lookoutFactory.load('+literal+');\nglobalThis.MistvaleShoal=Object.freeze(')
  js=once(js,'{...Ft(shoalWeights),','{review:lookout.ui,...Ft(shoalWeights),')
  const host={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(host)
  eq(digest(host.v1313Model.weights.campaign),m.hash)
  let html=once(page,kernel,js)
  html=once(html,"T('浅滩开局研究版','Shoal opening trial')",pilot?
    "T('浅滩 · 胜率复盘试版','Shoal · Review pilot')":"T('浅滩 · 胜率复盘','Shoal · Position review')")
  html=once(html,'<meta name="mistvale-shoal-model"','<meta name="mistvale-lookout-model" content="'+digest(model)+'">\n<meta name="mistvale-shoal-model"')
  const ui='globalThis.MistvaleShoal.review'
  html=once(html,"initial=base;s=current;cast=''","initial=base;s=current;cast='';"+ui+'.open(s)')
  const carry='carryLargeMap(before,before.side||commanderActive()?after:null)'
  html=once(html,carry,carry+';'+ui+'.carry(before,after)')
  const review='$'+'{'+ui+'.summary(s,T)}'
  for(const marker of ['$'+'{retryTip}','$'+'{episode()?M.storyResult(ui(),choice):\'\'}'])
    html=once(html,marker,review+marker)
  assert.doesNotMatch(html,/<script[^>]+src=/i)
  return {html,js}
}
export function sealed(root,edition){
  const plan=get(root,'plan'),key=digest(plan)
  eq([basename(root),plan.split],[plan.revision,'search'])
  const model=get(root,edition)
  if(edition==='pilot'){
    const seal=get(root,'pilot-seal'),{simple,rule}=get(root,'pilot-controls')
    eq([seal.key,seal.models,seal.through,model.through],
      [key,digest({board:model,simple,rule}),plan.pilot,plan.pilot])
  }else{
    const seal=get(root,'release')
    eq([seal.key,seal.model,model.through],[key,digest(model),plan.through])
  }
  eq(Object.keys(model).sort(),['forest','keys','samples','seats','through'])
  const f=model.forest
  eq(Object.keys(f).sort(),['bias','nx','trees'])
  eq([model.keys.length,f.bias.length],[f.nx,1])
  assert.ok(f.bias.every(Number.isFinite)&&f.trees.length)
  for(const {splits,values} of f.trees){
    assert.ok(splits.every(([i,t])=>Number.isInteger(i)&&i>=0&&i<f.nx&&Number.isFinite(t)))
    assert.ok(values.length===2**splits.length&&values.every(Number.isFinite))
  }
  return model
}
export async function pack(verify=false,edition='model'){
  assert.ok(['pilot','model'].includes(edition))
  const {root}=await import('./mistvale-evolution-inlet-lookout-fit.mjs')
  const model=sealed(root,edition)
  const file=edition==='pilot'?'Mistvale-Lookout-Pilot.html':'Mistvale-Lookout.html'
  const originalPage=original(),{bundle,sources}=await compile()
  const {html,js}=embed(originalPage,bundle,model,edition==='pilot')
  const manifest={revision,file,parent,edition,shoal:originalPage.m.hash,baseline:sha(originalPage.kernel),
    local:'Shoal follows its V13.12 fallback on local expeditions without a physical seat.',
    fit:basename(root),model:digest(model),gates,sources,split:'search',promotion:false,
    reference:'V13.12 self-play. Own public view before orders. Postgame only. No controller win-rate claim.',
    js:sha(js),html:sha(html),bytes:Buffer.byteLength(js),modelBytes:Buffer.byteLength(JSON.stringify(model)),
    pageBytes:Buffer.byteLength(html)}
  const key=digest(manifest),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of Object.entries({[file]:html,'lookout.js':js,'manifest.json':JSON.stringify(manifest,null,2)+'\n'}))
    save(folder,name,body,verify)
  return {key,folder,manifest,js,model}
}
if(import.meta.main)console.log((await pack(cli(),variant())).folder)
