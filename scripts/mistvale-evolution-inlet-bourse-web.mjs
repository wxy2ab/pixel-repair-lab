// Trial only. Keep the pinned Grid page and kernel byte for byte except
// for an additive installer, model receipt and the visible trial label.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'

export const home=join(root,'training/mistvale/evolution/inlet-bourse-web')
export const file='Mistvale-Inlet-Bourse-195.html'
export const pinned='452f475139db29fd8dcdbd18d954a2956363bbc40eb771108f02238349853a2b'
const source=join(home,'../inlet-grid-web')
const gridHash='f5699f44d5d8aaa7169100eeec3b933f2ba3f18bd43d70633503865e760573c9'
const series='22eb1966c30d6e0c917a59d0f7c2390be7baded9ccb71bcf0decadc4909a65f9'
export const frozen='2dcfc2ea203f28ab816d1f46f2a2603da3430f72bd71040f19c7a02307cf6892'
export const limited=['leaders','eliminate'].flatMap(rule=>[2,3,4].map(n=>rule+'/limited/'+n))
const revision=version([import.meta.url])
const sorted=x=>Object.keys(x).sort()
const sha=/^[a-f0-9]{64}$/

export function validate(player){
  assert.equal(player.index,195)
  assert.deepEqual(sorted(player.groups),[...limited].sort())
  for(const windows of Object.values(player.groups)){
    assert.deepEqual(sorted(windows),['enlist','invest'])
    for(const [window,heads] of Object.entries(windows)){
      assert.ok(Array.isArray(heads))
      for(const h of heads){
        assert.deepEqual(sorted(h),['arm','bias','offset'])
        assert.ok((window==='invest'?['caravan','foundry']:['guild','line']).includes(h.arm))
        assert.ok(Number.isFinite(h.bias)&&h.offset&&typeof h.offset==='object'&&!Array.isArray(h.offset))
        for(const [k,v] of Object.entries(h.offset)){
          assert.match(k,/^(town[1-3]\.[01]|rules[01]\.[123]\.[012])$/)
          assert.ok(Number.isFinite(v))
        }
      }
    }
  }
}
export function combine(original,player){
  validate(player)
  assert.equal(original.grid.index,187)
  assert.deepEqual(sorted(original.grid.groups),limited.flatMap(g=>[g,g.replace('/limited/','/open/')]).sort())
  const result=structuredClone(original)
  // Index 187 continues to identify the base. The manifest separately
  // identifies the six replacement groups. No retraining or new fallback.
  for(const g of limited)result.grid.groups[g]=structuredClone(player.groups[g])
  return result
}
export async function parameters(key){
  assert.match(key,sha)
  assert.equal(key,frozen)
  const trained=join(home,'../inlet/bourse',series)
  const folder=join(trained,'195',key)
  const plan=get(folder,'plan'),model=get(folder,'model'),previous=get(trained,'batch-194')
  const revision=trained.split(/[\\/]/).at(-1)
  assert.match(revision,sha)
  assert.equal(previous.index,194)
  assert.equal(key,digest(plan))
  assert.deepEqual(plan,{revision,chain:digest(previous),split:'search',index:195,hash:digest(model)})
  validate(model.player)
  return {player:model.player,origin:{key,...plan,player:digest(model.player)}}
}

// Browser-only code. Grid's session and driver close over the very object
// installed as .campaign. Never replace that object or copy its methods.
function overlay(grid,groups){
  const installed=new WeakSet()
  function install(M){
    if(installed.has(M))return
    grid.install(M)
    const model=M.v1313Model,root=model.weights.campaign.grid
    if(root.index!==187||Object.keys(groups).length!==6)throw Error('Unexpected Grid model')
    for(const [name,value] of Object.entries(groups)){
      if(!name.includes('/limited/')||!Object.hasOwn(root.groups,name))throw Error('Unexpected group')
      root.groups[name]=value
    }
    model.version='Inlet Bourse 195 trial'
    installed.add(M)
  }
  function driver(M,...args){
    if(!installed.has(M))throw Error('Install Bourse before creating a driver')
    return grid.driver(M,...args)
  }
  return Object.freeze({install,driver})
}
export function extendScript(kernel,player){
  validate(player)
  const data=JSON.stringify(player.groups).replaceAll('<','\\u003c')
  const patch='\n;globalThis.MistvaleBourse=globalThis.MistvaleGrid=('+clean(overlay.toString())+')(globalThis.MistvaleGrid,'+data+');\n'
  assert.doesNotMatch(patch,/<\/script|\b(import|export|require|process|fetch|document|WebSocket|winner|trace|history|results|pooled)\b|\.(?:seed|rng)\b/)
  return kernel+patch
}
export function sandbox(js){
  return new Script(js+'\n;MistvaleBourse').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
}
function once(text,token,value){
  const i=text.indexOf(token)
  assert.ok(i>=0&&text.indexOf(token,i+token.length)===-1,'Ambiguous Grid page token')
  return text.slice(0,i)+value+text.slice(i+token.length)
}
export function save(folder,name,data,verify){
  const target=join(folder,name)
  if(!verify){
    try{writeFileSync(target,data,{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  }
  assert.equal(checksum(readFileSync(target)),checksum(data),name)
}
export async function pack(key,verify=false){
  const {player,origin}=await parameters(key)
  const src=join(source,pinned),base=get(src,'manifest')
  const kernel=readFileSync(join(src,'grid.js'),'utf8'),page=readFileSync(join(src,base.file),'utf8')
  const body=readFileSync(join(src,'weights.json'),'utf8'),original=JSON.parse(body)
  assert.deepEqual([digest(base),checksum(kernel),checksum(page),checksum(body),digest(original),digest(original.grid)],
    [pinned,base.js,base.html,base.parameters,base.hash,gridHash])
  const weights=combine(original,player),hash=digest(weights),js=extendScript(kernel,player)
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),hash)
  const named=once(once(page,kernel,js),"T('分阶段策略实验','Inlet Grid trial')","T('限次策略试用版','Bourse 195 trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+base.hash+'">',
    '<meta name="mistvale-grid-model" content="'+hash+'">\n  <meta name="mistvale-bourse-origin" content="'+key+'">')
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,promotion:false,source:{bundle:pinned,grid:gridHash,html:base.html,js:base.js},
    limited:origin,replaced:limited,open:digest(limited.map(k=>weights.grid.groups[k.replace('/limited/','/open/')])),
    parameters:checksum(data),js:checksum(js),html:checksum(html),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const id=digest(receipt),folder=join(home,id)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,text] of Object.entries({[file]:html,'bourse.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,text,verify)
  return {key:id,folder,receipt,weights,original}
}
export function parse(){
  return parseArgs({options:{model:{type:'string'},verify:{type:'boolean'}}}).values
}
if(import.meta.main){
  const {model,verify}=parse()
  console.log((await pack(model,verify)).folder)
}
