// Offline experiment. The source is the exact pinned Grid browser bundle.
// Replace its limited dispatcher inside the existing sight boundary.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {home as inlet,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {frozen,readModel,liveModel,predict} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {publicTerms,prices,best,openPlan,routes} from './mistvale-evolution-inlet-purse-policy.mjs'

export const home=join(inlet,'../inlet-purse-web')
export const file='Mistvale-Inlet-Purse-200.html'
export const pinned='452f475139db29fd8dcdbd18d954a2956363bbc40eb771108f02238349853a2b'
const source=join(inlet,'../inlet-grid-web',pinned)
const gridHash='f5699f44d5d8aaa7169100eeec3b933f2ba3f18bd43d70633503865e760573c9'
const series='57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428'
const origin=join(inlet,'purse',series)
export const limited=['leaders','eliminate'].flatMap(rule=>[2,3,4].map(n=>rule+'/limited/'+n))
const open=limited.map(k=>k.replace('/limited/','/open/'))
const sha=x=>createHash('sha256').update(x).digest('hex')
const revision=digest(['web','policy','frozen','data'].map(s=>sha(readFileSync(new URL('mistvale-evolution-inlet-purse-'+s+'.mjs',import.meta.url)))))
const keys=obj=>Object.keys(obj).sort()
export function validate(models){
  assert.deepEqual(keys(models),['army','quota'])
  for(const [kind,m] of Object.entries(models)){
    assert.deepEqual(keys(m),['defer','margin','open'])
    assert.ok(m.defer===false&&Number.isFinite(m.margin))
    const h=m.open
    assert.deepEqual(keys(h),['arms','kind','n','weights'])
    assert.deepEqual([h.kind,h.arms],[kind,routes.slice(1)])
    assert.ok(Number.isSafeInteger(h.n)&&h.n>0)
    for(const [key,row] of Object.entries(h.weights)){
      const common=/^(all|turn\/[01]|win\/[01]|turnWin\/[01]{2})$/
      const army=/^(army\/[0-5]|army(Win|Turn)\/[0-5][01]|limit\/[1-4]|players\/[2-4]|supply\/[1-3]|mode\/[01]|fog\/[0-2])$/
      assert.ok(common.test(key)||(kind==='army'&&army.test(key)),key)
      assert.deepEqual(keys(row),[...h.arms].sort())
      assert.ok(Object.values(row).every(Number.isFinite))
    }
  }
}
export function combine(original,models){
  assert.equal(digest(original.grid),gridHash)
  assert.equal(original.grid.index,187)
  assert.deepEqual(keys(original.grid.groups),[...limited,...open].sort())
  validate(models)
  const out=structuredClone(original)
  for(const k of limited)delete out.grid.groups[k]
  out.purse=structuredClone(models)
  return out
}

// liveModel is the frozen evaluation driver. Only translate its telemetry
// so the Grid session's .route and sentryVote keep working. A midgame
// attachment without its opening memory cannot reconstruct the choice.
export function launch(M,ctx,base,record,build,look,models){
  const emit=t=>record(t.stage==='purse'
    ?{stage:'routing',window:'invest',arm:t.arm,round:1,race:t.race,victory:t.victory,x:t.x}:t)
  const run=liveModel(models,look,build)(M,ctx,base,emit)
  let driver
  return v=>{
    if(!driver)driver=v.round===1?run:base
    return driver(v)
  }
}
export function embedded(){
  const funcs=[publicTerms,prices,best,openPlan,predict,liveModel,launch].map(f=>f.toString().replaceAll('\r\n','\n'))
  const js='(()=>{const assert={equal(a,b){if(a!==b)throw Error("Invalid opening")},notEqual(a,b){if(a===b)throw Error("Invalid route")}};\n'+funcs.join('\n')+'\nreturn launch})()'
  assert.doesNotMatch(js,/<\/script|\b(import|export|require|process|fetch|document|WebSocket|history|trace|results|selected|seed|rng|enlist|draftPlan)\b/)
  return js
}
function once(text,token,value){
  const i=text.indexOf(token)
  assert.ok(i>=0&&text.indexOf(token,i+token.length)<0,'Unexpected Grid token')
  return text.slice(0,i)+value+text.slice(i+token.length)
}
export function extendScript(kernel,weights){
  assert.equal(sha(kernel),'70774d080f2977fddfb27eef07bba1ee980232cb1dead2a6ad0b6d7cbb029c43')
  const prefix='globalThis.MistvaleGrid=Ft({player:'
  const at=kernel.indexOf(prefix)
  assert.ok(at>0&&kernel.lastIndexOf(prefix)===at)
  const old='let c=zt(t,y),g=e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const next='let c=zt(t,y),g=c.includes("/limited/")?purseLaunch(t,d,f,p,h,G0,e.purse):e.grid.groups[c]?X0(t,d,f,p,c,e.grid,h):f;'
  const core=once(once(kernel.slice(0,at),old,next),'version:"Inlet Grid"','version:"Inlet Purse 200 trial"')
  const data=JSON.stringify(weights).replaceAll('<','\\u003c')
  return core+'const purseLaunch='+embedded()+';\nglobalThis.MistvalePurse=globalThis.MistvaleGrid=Ft('+data+');})();\n'
}
export function sandbox(js){
  return new Script(js+'\n;MistvalePurse').runInNewContext({},{contextCodeGeneration:{strings:false,wasm:false}})
}
export function save(folder,name,data,verify){
  const target=join(folder,name)
  if(!verify){
    try{writeFileSync(target,data,{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  }
  assert.equal(sha(readFileSync(target)),sha(data),name)
}
export function pack(verify=false){
  const models=readModel(),ready=get(origin,'ready-200')
  assert.equal(ready.key,frozen)
  const base=get(source,'manifest')
  const kernel=readFileSync(join(source,'grid.js'),'utf8'),page=readFileSync(join(source,base.file),'utf8')
  const body=readFileSync(join(source,'weights.json'),'utf8'),original=JSON.parse(body)
  assert.deepEqual([digest(base),sha(kernel),sha(page),sha(body),digest(original)],
    [pinned,base.js,base.html,base.parameters,base.hash])
  const weights=combine(original,models),hash=digest(weights),js=extendScript(kernel,weights)
  const M={v1312Model:{},v1312Turn(){}}
  sandbox(js).install(M)
  assert.equal(digest(M.v1313Model.weights.campaign),hash)
  const named=once(once(page,kernel,js),"T('分阶段策略实验','Inlet Grid trial')","T('首轮策略试用版','Purse 200 trial')")
  const html=once(named,'<meta name="mistvale-grid-model" content="'+base.hash+'">',
    '<meta name="mistvale-grid-model" content="'+hash+'">\n  <meta name="mistvale-purse-origin" content="'+frozen+'">')
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,file,hash,promotion:false,source:{bundle:pinned,grid:gridHash,html:base.html,js:base.js},
    limited:{series,...ready,index:200,split:'search',name:'mixed',heads:digest(models),dispatch:sha(embedded())},
    replaced:limited,open:digest(open.map(k=>weights.grid.groups[k])),
    parameters:sha(data),js:sha(js),html:sha(html),bytes:Buffer.byteLength(js),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,text] of Object.entries({[file]:html,'purse.js':js,'weights.json':data,'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))
    save(folder,name,text,verify)
  return {key,folder,receipt,weights,original}
}
export const cli=()=>parseArgs({options:{verify:{type:'boolean'}}}).values.verify
if(import.meta.main)console.log(pack(cli()).folder)
