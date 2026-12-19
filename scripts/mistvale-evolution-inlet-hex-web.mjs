// Standalone trial. Only splice the capped-town dispatcher of the
// already audited Grid IIFE, retaining its UI, sight mask and session code.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {digest,get,home as inlet} from './mistvale-evolution-inlet-purse-data.mjs'
import {limited,pinned,save,cli} from './mistvale-evolution-inlet-purse-web.mjs'

export const series='23d10a38678fae0aa7282df851f340d6ac07de6f09c82cbc1ae1656e0b636ee5'
export const modelHash='18abc03170da846aee7fcef33a24b03409fe0a1ae4d479aebd6396026109b3f1'
export const dir=join(inlet,'hex-choice',series)
export const home=join(inlet,'../inlet-hex-web')
export const file='Mistvale-Hex-Trial.html'
const source=join(inlet,'../inlet-grid-web',pinned)
const gridHash='f5699f44d5d8aaa7169100eeec3b933f2ba3f18bd43d70633503865e760573c9'
const scriptHash='70774d080f2977fddfb27eef07bba1ee980232cb1dead2a6ad0b6d7cbb029c43'
const sha=x=>createHash('sha256').update(x).digest('hex')
const open=limited.map(k=>k.replace('/limited/','/open/'))
const revision=digest(['hex-web','purse-web','purse-data'].map(k=>
  sha(readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url)))))
const eq=assert.deepEqual
const keys=o=>Object.keys(o).sort()
export function validate(m){
  eq(keys(m),['choice','draft','start'])
  eq(m.choice,{mode:'commit',margin:.08})
  const vector=(v,n)=>Array.isArray(v)&&v.length===n&&Array.from(v).every(Number.isFinite)
  const matrix=(a,n,d)=>Array.isArray(a)&&a.length===n&&Array.from(a).every(v=>vector(v,d))
  for(const [phase,n] of [['start',159],['draft',235]]){
    assert.ok(Array.isArray(m[phase])&&m[phase].length===2)
    for(const net of m[phase]){
      eq(keys(net),['G','U','W','a','b','d'])
      assert.ok(matrix(net.G,64,8)&&vector(net.a,8))
      assert.ok(matrix(net.U,n,32)&&vector(net.b,32))
      assert.ok(matrix(net.W,32,13)&&vector(net.d,13))
    }
  }
}
export function readModel(){
  const plan=get(dir,'plan'),ticket=get(dir,'ticket'),raw=get(dir,'hex')
  eq([plan.split,plan.revision,digest(plan),digest(ticket),digest(raw),digest(raw.purse),raw.choice],
    ['search',series,ticket.selected.plan,'018803ec6591d45a99ad65010cbdf7af788583c9c51cd7575501d427105dc0a3',
      modelHash,plan.purse,ticket.selected.hex.live])
  const {name,...choice}=raw.choice
  eq(name,'hex12')
  const m={choice,start:raw.start,draft:raw.draft}
  validate(m)
  return m
}
export function combine(original,model){
  eq([original.grid.index,digest(original.grid)],[187,gridHash])
  eq(keys(original.grid.groups),[...limited,...open].sort())
  validate(model)
  const out=structuredClone(original)
  for(const key of limited)delete out.grid.groups[key]
  out.hex=structuredClone(model)
  return out
}
function once(s,old,replacement){
  assert.equal(s.split(old).length,2,'Ambiguous Grid splice '+old.slice(0,40))
  return s.replace(old,()=>replacement)
}
// Reuse the pinned Grid functions that implement the public economy and
// the actual recruitment preview. Names only valid for this exact script.
const primitives={
  'inlet-grid-view':'export const look=G0',
  'tideline-gate':'export const release=te',
  'tideline-draft':'export const plans=P0'
}
export async function embedded(){
  const files=new Map(),base=dirname(fileURLToPath(import.meta.url))
  const {outputFiles}=await build({
    stdin:{contents:"export {launch,decide} from './mistvale-evolution-inlet-hex-web-policy.mjs'",resolveDir:base,sourcefile:'hex-entry.js'},
    bundle:true,write:false,treeShaking:true,format:'iife',globalName:'hexDeploy',
    platform:'browser',target:'es2022',minify:true,legalComments:'none',charset:'utf8',
    plugins:[{name:'public-inputs',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const name=basename(path).match(/^mistvale-evolution-([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(Object.hasOwn(primitives,name)||/^(role-matrix|inlet-(hex-(web-policy|net|input|plane)|bastion-(field|choices)|pivot-(policy|view)))$/.test(name),'Unexpected dependency '+name)
        const contents=primitives[name]??readFileSync(path,'utf8')
        files.set(name,sha(contents))
        return {contents,loader:'js'}
      })
    }}]
  })
  for(const name of Object.keys(primitives))assert.ok(files.has(name))
  const js=outputFiles[0].text
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|XMLHttpRequest|checkpoint|replay|results|winner|trainingRows|traceHash)\b|\.(?:rng|seed)\b/i)
  new Script(js)
  return {js,sources:Object.fromEntries([...files].sort())}
}
export function extend(kernel,weights,dispatch){
  assert.equal(sha(kernel),scriptHash)
  const marker='globalThis.MistvaleGrid=Ft({player:'
  const at=kernel.indexOf(marker)
  assert.ok(at>0&&kernel.lastIndexOf(marker)===at)
  const old='let c=zt(t,y),g=e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const next='let c=zt(t,y),g=c.includes("/limited/")?hexDeploy.launch(t,d,f,p,h,e.hex):e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const runtime=once(once(kernel.slice(0,at),old,next),'version:"Inlet Grid"','version:"Inlet Hex trial"')
  const data=JSON.stringify(weights).replaceAll('<','\\u003c')
  return runtime+'\n'+dispatch+'\nconst hexWeights='+data+';'+
    'globalThis.MistvaleHex=globalThis.MistvaleGrid=Object.freeze({...Ft(hexWeights),'+
    'decide:(w,x)=>hexDeploy.decide(hexWeights.hex,w,x)});})();\n'
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleHex').runInNewContext({structuredClone},{contextCodeGeneration:{strings:false,wasm:false}})
}
export async function pack(verify=false){
  const base=get(source,'manifest')
  eq(digest(base),pinned)
  const kernel=readFileSync(join(source,'grid.js'),'utf8'),page=readFileSync(join(source,base.file),'utf8')
  const body=readFileSync(join(source,'weights.json'),'utf8'),original=JSON.parse(body)
  eq([sha(kernel),sha(page),sha(body),digest(original)],[base.js,base.html,base.parameters,base.hash])
  const model=readModel(),weights=combine(original,model),hash=digest(weights),data=JSON.stringify(weights)+'\n'
  const dispatch=await embedded(),js=extend(kernel,weights,dispatch.js)
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),hash)
  const named=once(once(page,kernel,js),"T('分阶段策略实验','Inlet Grid trial')","T('六边形棋盘策略试用版','Hex board trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+base.hash+'">',
    '<meta name="mistvale-grid-model" content="'+hash+'">\n  <meta name="mistvale-hex-origin" content="'+modelHash+'">')
  const receipt={revision,file,hash,promotion:false,source:{bundle:pinned,grid:gridHash,html:base.html,js:base.js},
    limited:{series,modelHash,split:'search',head:'hex12',choice:model.choice,hash:digest(model),dispatch:sha(dispatch.js),sources:dispatch.sources},
    replaced:limited,open:digest(open.map(k=>weights.grid.groups[k])),parameters:sha(data),
    js:sha(js),html:sha(html),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,text] of Object.entries({[file]:html,'hex.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,text,verify)
  return {key,folder,receipt,weights,original}
}
if(import.meta.main)console.log((await pack(cli())).folder)
