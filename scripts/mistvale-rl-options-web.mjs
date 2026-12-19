// node scripts/mistvale-rl-options-web.mjs MODEL.json OUTDIR [--verify]
// Offline research artifact. Reuse the protected Shoal session once per
// seat, including its fallback, notifications and order legality guard.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve,basename,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {parent,sha} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {adapt} from './mistvale-evolution-inlet-harbor-pair-web-local.mjs'
import {original,sandbox} from './mistvale-evolution-inlet-watchtower-web.mjs'
import {publicPolicy} from './mistvale-evolution-inlet-lance-harbor-web.mjs'
import {publicModel as duetModel} from './mistvale-evolution-inlet-duet-web.mjs'
import {context} from './mistvale-rl-options-policy.mjs'

export const file='Mistvale-Options.html'
export const title='Mistvale Options'
const dir=dirname(fileURLToPath(import.meta.url)),eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const schema='29eeb3070a85325630054651d6df631490785c661725ba6b22da9a234b78db13'
const keys=(x,names)=>eq(Object.keys(x).sort(),names.split(' ').sort())
const vector=(x,n)=>assert.ok(Array.isArray(x)&&x.length===n&&[...x].every(Number.isFinite),'Invalid live vector')

export function publicModel(model,weights){
  keys(model,'opening harbor duet')
  const {opening:m,harbor,duet}=model
  keys(m,'schema scale agents ratio margin')
  eq(digest(m.schema),schema)
  keys(m.scale,'mean scale indices')
  const {indices,mean,scale}=m.scale
  assert.ok(Array.isArray(indices)&&new Set(indices).size===indices.length&&
    indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.schema.length))
  const width=context({}).length+indices.length
  vector(mean,width);vector(scale,width)
  assert.ok(Number.isFinite(m.ratio)&&m.ratio>=0&&m.ratio<=1&&Number.isFinite(m.margin)&&m.margin>=0)
  keys(m.agents,'town siege duel multi')
  for(const [k,h] of Object.entries(m.agents)){
    keys(h,'arms actor value')
    const arms=(k==='town'?weights.town:weights.groups[k]).arms
    eq([...h.arms].sort(),['base',...arms].sort())
    for(const rows of [h.actor,h.value]){
      assert.ok(Array.isArray(rows)&&rows.length===h.arms.length)
      for(const w of rows)vector(w,width+1)
    }
  }
  if(harbor!==null)eq(publicPolicy(harbor),harbor)
  if(duet!==null)eq(duetModel(duet),duet)
  return structuredClone(model)
}

function portable(k,text){
  const part=(start,end)=>{
    const i=text.indexOf(start),j=text.indexOf(end,i+1)
    assert.ok(i>=0&&j>i,'Missing public boundary in '+k)
    return text.slice(i,j)
  }
  if(k==='rl-options-live')return part('import {board}','// Native arena.')
  if(k==='inlet-lance-harbor-live')return part('import {board as opening}','import {checked}')+
    part('export function harborCore(','export function harborPlayer(')
  if(k==='inlet-hex-plane')return part('export function adjacency(','function unitFeatures')
  return text
}
export async function compile(){
  const sources={},allowed=new Set([
    'rl-options-combo','rl-options-live','rl-options-policy','inlet-shoal-policy',
    'inlet-lance-harbor-live','inlet-lance-delay-policy','inlet-hex-plane',
    'inlet-shoal-board-view','inlet-shoal-window-view','inlet-tide-board','inlet-tide-field',
    'inlet-bastion-field','role-matrix','inlet-lance-harbor-preview','inlet-lance-harbor-policy',
    'inlet-lance-harbor-effect','detach-lanes','contact-field','relief-mask','inlet-duet-policy',
    'inlet-rung-policy','inlet-selfplay-policy','inlet-stance-policy','inlet-stance-space',
    'inlet-watchtower-choice','inlet-watchtower-policy','inlet-watchtower-driver'
  ])
  const entry="export {compose} from './mistvale-rl-options-combo.mjs'"
  const r=await build({stdin:{contents:entry,resolveDir:dir},bundle:true,write:false,metafile:true,
    platform:'browser',target:'es2022',format:'iife',globalName:'optionsLive',minify:true,
    legalComments:'none',plugins:[{name:'public-options',setup(b){
      b.onLoad({filter:/\.mjs$/},({path})=>{
        const k=basename(path).match(/^mistvale-(?:evolution-)?([a-z0-9-]+)\.mjs$/)?.[1]
        assert.ok(dirname(path)===dir&&allowed.has(k),path)
        const contents=portable(k,readFileSync(path,'utf8'))
        sources[k]=sha(contents)
        return {contents,loader:'js'}
      })
    }}]})
  eq(Object.values(r.metafile.outputs)[0].imports,[])
  const code=r.outputFiles[0].text
  // The shop uses public zero-seeded offers. The hypothetical movement
  // clone explicitly skips private fields, including both RNG fields.
  const visible=code.replaceAll('seed:{value:0},rng:{value:0}','')
    .replaceAll('.seed={value:0,enumerable:!0,writable:!0,configurable:!0}','')
    .replaceAll(/!==["'](?:rng|seed)["']/g,'')
  assert.doesNotMatch(visible,/<\/script|node:|\b(?:seed|rng|process|require|fetch|XMLHttpRequest|WebSocket|winner|workerData|checkpoint|replay|traceHash|localStorage|document|archive)\b|\b[a-f0-9]{64}\b/)
  return {code,sources:Object.fromEntries(Object.entries(sources).sort())}
}
function splice(s,changes){
  const edits=changes.map(([from,to])=>{
    const i=s.indexOf(from)
    assert.ok(i>=0&&s.indexOf(from,i+1)<0,'Ambiguous signed marker '+from.slice(0,45))
    return {i,n:from.length,to}
  }).sort((a,b)=>a.i-b.i)
  const parts=[]
  let offset=0
  for(const {i,n,to} of edits){
    assert.ok(i>=offset)
    parts.push(s.slice(offset,i),to)
    offset=i+n
  }
  return parts.join('')+s.slice(offset)
}

export function shell({m,kernel,html},code,model){
  eq([digest(m),sha(kernel),sha(html)],[parent,m.js,m.html])
  const host={v1312Model:{},v1312Turn(){}}
  sandbox(kernel,'MistvaleShoal').install(host)
  const weights=host.v1313Model.weights.campaign
  eq(digest(weights),m.hash)
  const live=publicModel(model,weights),key=digest(live)
  const literal=JSON.stringify(live).replaceAll('<','\\u003c')
  const old='globalThis.MistvaleShoal=Object.freeze({...Ft(shoalWeights),decide:v=>{const c=shoalDeploy.observe(v);return c?shoalDeploy.pick(shoalWeights,c):"base"}});'
  assert.ok(kernel.includes('ir(i,u,{player:t.player,model:t.selector})(e,o,n,r)'))
  const js=splice(adapt(kernel),[
    ['return pr(bn);})();','return {...pr(bn),actor:ir};})();'],
    ['let c=zt(t,y),g=shoalDeploy.launch(t,d,f,p,e,c);',
      'let g=optionsLive.compose(shoalDeploy,e,optionsModel)(t,d,f,p);'],
    ['Inlet Shoal trial',title],
    [old,code+'\nconst optionsModel='+literal+';\n'+
      'globalThis.MistvaleOptions=Object.freeze({...Ft(shoalWeights),modelHash:"'+key+'"});']
  ])
  const api=sandbox(js,'MistvaleOptions')
  const target={v1312Model:{},v1312Turn(){}}
  api.install(target)
  eq([api.modelHash,typeof api.driver,api.decide,target.v1313Model.version,digest(target.v1313Model.weights.campaign)],
    [key,'function',undefined,title,m.hash])
  const page=splice(html,[
    [kernel,js],['globalThis.MistvaleShoal.install','globalThis.MistvaleOptions.install'],
    ['<meta name="mistvale-shoal-model"','<meta name="mistvale-options-model" content="'+key+'">\n<meta name="mistvale-shoal-model"'],
    ["T('浅滩开局研究版','Shoal opening trial')","T('开局与协同研究版','Opening and tactics trial')"]
  ])
  assert.doesNotMatch(page,/<script[^>]+src=|globalThis\.MistvaleShoal\b/i)
  return {js,html:page,model:live}
}

export async function pack(model,folder,verify=false){
  const {code,sources}=await compile()
  const base=original(),out=shell(base,code,model)
  const manifest={revision,parent,file,promotion:false,base:base.m.hash,model:digest(out.model),
    js:sha(out.js),html:sha(out.html),policy:sha(code),sources,
    modelBytes:Buffer.byteLength(JSON.stringify(out.model)),pageBytes:Buffer.byteLength(out.html)}
  const files={[file]:out.html,'options.js':out.js,'student.json':JSON.stringify(out.model)+'\n',
    'manifest.json':JSON.stringify(manifest,null,2)+'\n'}
  // Preflight the whole destination. Never replace an existing artifact.
  for(const [name,text] of Object.entries(files)){
    const path=join(folder,name)
    if(verify||existsSync(path))eq(sha(readFileSync(path)),sha(text),'Conflicting artifact '+path)
  }
  if(!verify){
    mkdirSync(folder,{recursive:true})
    for(const [name,text] of Object.entries(files)){
      const path=join(folder,name)
      if(!existsSync(path))writeFileSync(path,text,{flag:'wx'})
      eq(sha(readFileSync(path)),sha(text),name)
    }
  }
  return {key:digest(manifest),manifest,folder,model:out.model}
}
if(import.meta.main){
  const [source,out,mode,...extra]=process.argv.slice(2)
  assert.ok(source&&out&&(!mode||mode==='--verify')&&!extra.length,'Expected MODEL.json OUTDIR [--verify]')
  const {key,manifest,folder}=await pack(JSON.parse(readFileSync(source,'utf8')),resolve(out),mode==='--verify')
  console.log(JSON.stringify({key,model:manifest.model,file:join(folder,file),bytes:manifest.pageBytes}))
}
