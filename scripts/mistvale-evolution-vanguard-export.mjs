// Layer one public recruitment decision over Entry. Keep the exact
// inherited shared policy, per-game order cursor and hero adapter.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {model as sharedModel} from './mistvale-evolution-duty-export.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {frozen as entry} from './mistvale-evolution-entry-fit.mjs'
import {build as timed} from './mistvale-evolution-entry-export.mjs'
import {slotValue,roster,approval,vanguard} from './mistvale-evolution-vanguard.mjs'

const clean=s=>s.replaceAll('\r\n','\n')
const source=f=>clean(Function.prototype.toString.call(f))
function once(s,k,x){
  const i=s.indexOf(k)
  assert.ok(i>=0&&i===s.lastIndexOf(k),'Missing or ambiguous Entry slot '+k.slice(0,56))
  return s.slice(0,i)+x+s.slice(i+k.length)
}

export function validate(candidate){
  const shape=(o,keys)=>{
    assert.equal(Object.getPrototypeOf(o),Object.prototype)
    assert.deepEqual(Reflect.ownKeys(o).sort(),keys)
    for(const k of keys)assert.ok(Object.hasOwn(Object.getOwnPropertyDescriptor(o,k),'value'))
  }
  const array=a=>{
    assert.ok(Array.isArray(a)&&Object.getPrototypeOf(a)===Array.prototype)
    assert.equal(Reflect.ownKeys(a).length,a.length+1)
    for(let i=0;i<a.length;i++)assert.ok(Object.hasOwn(Object.getOwnPropertyDescriptor(a,i)??{},'value'))
  }
  shape(candidate,['caution','forest','margin'])
  const {forest,caution,margin}=candidate
  assert.ok([caution,margin].every(Number.isFinite))
  shape(forest,['mean','n','trees'])
  assert.equal(forest.n,73)
  const triple=t=>{array(t);assert.ok(t.length===3&&t.every(Number.isFinite))}
  triple(forest.mean)
  const path=new Set()
  function inspect(node){
    array(node)
    if(node.length!==4)return triple(node)
    const [j,v,l,r]=node
    assert.ok(Number.isInteger(j)&&j>=0&&j<73&&Number.isFinite(v)&&!path.has(node))
    path.add(node)
    inspect(l);inspect(r)
    path.delete(node)
  }
  array(forest.trees)
  assert.ok(forest.trees.length)
  forest.trees.forEach(inspect)
  assert.deepEqual(JSON.parse(JSON.stringify(candidate)),candidate)
}
export function weights(candidate){
  validate(candidate)
  const spec=sharedModel(),{model}=loadModel(),{brain}=trained(),parent=entry()
  const {march}=model
  assert.equal(digest({...spec.front,march}),digest(model))
  const campaign={...spec,vanguard:candidate,gate:parent.gate,march,brain}
  return {spec,march,brain,forecast:model,entry:parent.key,gate:parent.gate,campaign}
}

export function build(spec,march,brain,gate,candidate){
  validate(candidate)
  const html=timed(spec,march,brain,gate)
  const marker='session.start??=timed(',at=html.indexOf(marker)
  const from=html.lastIndexOf('<script>',at)+8,to=html.indexOf('</script>',at)
  assert.ok(at>from&&at===html.lastIndexOf(marker)&&from>=8&&to>at)
  const encoded=JSON.stringify(JSON.stringify(candidate)).replaceAll('<','\\u003c')
  // Duty already defines a roster helper. Scope the draft helper to a
  // child closure so it cannot shadow the existing formation controller.
  const bridge=['return (()=>{',...[slotValue,roster,approval,vanguard].map(source),
    'return (M,ctx,model,brain,gate,candidate)=>vanguard(M,ctx,model,brain,gate,x=>approval(candidate,x))',
    '})()'].join('\n')
  let body=once(clean(html.slice(from,to)),
    'return (M,ctx,model,brain,gate)=>entry(M,ctx,model,brain,input=>entryChoice(input,gate))',bridge)
  body=once(body,'const timed=(()=>{','const equipped=(()=>{')
  body=once(body,marker,'session.start??=equipped(')
  body=once(body,'march:spec.march},spec.brain,spec.gate)',
    'march:spec.march},spec.brain,spec.gate,spec.vanguard)')
  body=once(body,'front:model.gate,gate:JSON.parse(',
    'front:model.gate,vanguard:JSON.parse('+encoded+'),gate:JSON.parse(')
  assert.doesNotMatch(body,/<\/script|\b(?:simulator|optimize|recompute|traceHash|readPanel|frozen)\s*\(|\bworkerData\b/i)
  new Script(body,{filename:'mistvale-vanguard.js'})
  const renamed=once(html.slice(0,from)+body+html.slice(to),
    "T('接管时机实验','Intervention timing trial')","T('先锋招募实验','Vanguard recruitment trial')")
  return once(renamed,'name="mistvale-entry-model" content="'+digest({...spec,gate,march,brain})+'"',
    'name="mistvale-vanguard-model" content="'+digest({...spec,vanguard:candidate,gate,march,brain})+'"')
}

export function directory(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  return join(root,'training/mistvale/evolution/vanguard-browser',key)
}

export function exportTrial({model,key,verify=false},folder=directory(key)){
  assert.match(key,/^[a-f0-9]{64}$/)
  const {spec,march,brain,gate,campaign,entry:parent}=weights(model)
  const html=build(spec,march,brain,gate,model)
  const marker='session.start??=equipped(',at=html.indexOf(marker)
  const i=html.lastIndexOf('<script>',at),adapter=heroAdapter()
  assert.ok(i>0&&at===html.lastIndexOf(marker))
  const arena=html.slice(0,i)+'<script>\n'+adapter+'\n</script>\n  '+html.slice(i)
  const receipt={key,entry:parent,campaign:digest(campaign),vanguard:digest(model),
    shared:digest(spec.shared),front:digest(spec.front),gate:digest(gate),march:digest(march),
    brain:digest(brain),bytes:Buffer.byteLength(JSON.stringify(model)),adapter:digest(adapter),
    html:digest(clean(html)),ffa:digest(clean(arena))}
  const files=[['Mistvale-Vanguard.html',html],['Mistvale-Vanguard-FFA.html',arena],
    ['vanguard-portable.json',JSON.stringify(receipt,null,2)+'\n']]
  const verifyFile=(path,data)=>assert.equal(digest(clean(readFileSync(path,'utf8'))),
    digest(clean(data)),'Changed offline player '+path)
  for(const [name,data] of files){
    const path=join(folder,name)
    if(verify||existsSync(path))verifyFile(path,data)
  }
  if(!verify){
    mkdirSync(folder,{recursive:true})
    for(const [name,data] of files){
      const path=join(folder,name)
      if(!existsSync(path))writeFileSync(path,data,{encoding:'utf8',flag:'wx'})
      verifyFile(path,data)
    }
  }
  return receipt
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const {frozen}=await import('./mistvale-evolution-vanguard-fit.mjs')
  const trial=frozen()
  console.log(JSON.stringify({folder:directory(trial.key),...exportTrial({...trial,...values})}))
}
