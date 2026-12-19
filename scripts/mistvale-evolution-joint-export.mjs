// Only the public student and its four sets of weights are portable.
// Keep the browser's normal AI, order cursor and per-match state adapter.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {model,render} from './mistvale-evolution-duty-export.mjs'
import {duty} from './mistvale-evolution-duty-policy.mjs'
import {protect} from './mistvale-evolution-duty-stay.mjs'
import {flankPlan} from './mistvale-evolution-duty-flank.mjs'
import {shelterPlan} from './mistvale-evolution-duty-lord.mjs'
import {travel,marchDesign} from './mistvale-evolution-march-field.mjs'
import {context,alternatives} from './mistvale-evolution-joint-search.mjs'
import {features,ranking,decision,student} from './mistvale-evolution-joint-brain.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'

const clean=s=>s.replaceAll('\r\n','\n')
const source=f=>clean(Function.prototype.toString.call(f))
function once(s,t,value){
  const i=s.indexOf(t)
  assert.ok(i>=0&&i===s.lastIndexOf(t),'Changed browser adapter near '+t.slice(0,54))
  return s.slice(0,i)+value+s.slice(i+t.length)
}
function functions(file,start){
  const src=clean(readFileSync(new URL('./mistvale-evolution-joint-'+file+'.mjs',import.meta.url),'utf8'))
  const i=src.indexOf(start)
  assert.ok(i>=0&&i===src.lastIndexOf(start))
  const body=src.slice(i).replace(/^export function /gm,'function ').trimEnd()
  assert.doesNotMatch(body,/\b(import|export|require|process|simulator|traceHash)\b/)
  return body
}
function kernel(){
  return [
    ...[protect,flankPlan,shelterPlan,travel,marchDesign].map(source),
    'const jointOrders=(()=>{',functions('orders','const top='),'return jointOrders','})()',
    functions('policy','export function predict('),
    'const round=x=>Math.round(x*1e5)/1e5',
    ...[context,alternatives,features,ranking,decision,student].map(source),
    'return student'
  ].join('\n')
}
// The learner produces only scalar settings, numeric splits and triples.
// Exclude training provenance and reject malformed trees before packaging.
function validate(brain){
  assert.deepEqual(Object.keys(brain).sort(),['budget','cost','forest','margin','risk'])
  const {budget,cost,margin,risk,forest}=brain
  assert.ok(Number.isSafeInteger(budget)&&budget>0&&[cost,margin,risk].every(Number.isFinite))
  assert.deepEqual(Object.keys(forest).sort(),['mean','n','trees'])
  assert.equal(forest.n,features({},'focus').length)
  const triple=a=>assert.ok(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))
  triple(forest.mean)
  function node(t){
    if(!Array.isArray(t)||t.length!==4)return triple(t)
    assert.ok(Number.isInteger(t[0])&&t[0]>=0&&t[0]<forest.n&&Number.isFinite(t[1]))
    node(t[2]);node(t[3])
  }
  assert.ok(Array.isArray(forest.trees)&&forest.trees.length)
  forest.trees.forEach(node)
}
export function build(spec,march,brain){
  validate(brain)
  const html=render(spec)
  const entry='session.start??=duty(M,{fallback:v=>session.fallback(v)},spec.front,()=>true)'
  const p=html.indexOf(entry),from=html.lastIndexOf('<script>',p)+8,to=html.indexOf('</script>',p)
  assert.ok(p>from&&from>=8&&to>p&&p===html.lastIndexOf(entry))
  let body=once(clean(html.slice(from,to)),'const duty=(()=>{','const joint=(()=>{')
  body=once(body,source(duty)+'\nreturn duty',kernel())
  const extra=JSON.stringify(JSON.stringify({march,brain})).replaceAll('<','\\u003c')
  body=once(body,'campaign:{shared:model.shared,front:model.gate}',
    'campaign:{shared:model.shared,front:model.gate,...JSON.parse('+extra+')}')
  body=once(body,entry,
    'session.start??=joint(M,{fallback:v=>session.fallback(v),memory},{...spec.front,march:spec.march},spec.brain)')
  assert.doesNotMatch(body,/<\/script|\b(?:simulator|optimize|recompute|traceHash)\s*\(|\bworkerData\b/i)
  new Script(body,{filename:'mistvale-joint-player.js'})
  const page=once(html.slice(0,from)+body+html.slice(to),
    "T('职责协同实验','Unit duties trial')","T('联合调度实验','Joint orders trial')")
  return once(page,'name="mistvale-duty-model" content="'+digest(spec)+'"',
    'name="mistvale-joint-model" content="'+digest({...spec,march,brain})+'"')
}

// The nested training archive exceeds the Windows Chromium file:// limit.
// Keep the original seal there and expose an identical short-path copy.
export function browserPath({dir,key,plan}){
  if(!plan)return join(dir,'Mistvale-Joint.html')
  assert.match(key,/^[0-9a-f]{64}$/)
  return join(root,'training/mistvale/evolution/joint-browser',key,'Mistvale-Joint.html')
}
export const arenaPath=trial=>join(dirname(browserPath(trial)),'Mistvale-Joint-FFA.html')
export function exportTrial({brain,key,dir,plan,verify=false}){
  const spec=model(),teacher=loadModel(),{march}=teacher.model
  if(plan){
    assert.deepEqual(plan.model,teacher.seal)
    assert.equal(key,digest({plan:digest(plan),brain:digest(brain)}))
  }
  assert.equal(digest({...spec.front,march}),digest(teacher.model))
  const html=build(spec,march,brain)
  const receipt={training:key,shared:digest(spec.shared),front:digest(spec.front),march:digest(march),
    brain:digest(brain),bytes:Buffer.byteLength(JSON.stringify(brain)),html:digest(clean(html))}
  const trial={dir,key,plan}
  const pairs=[[join(dir,'Mistvale-Joint.html'),html],[join(dir,'joint-portable.json'),JSON.stringify(receipt,null,2)+'\n']]
  if(plan)pairs.push([browserPath(trial),html])
  // Arena callers supply a relative-side layout. The FFA variant gives
  // heroes the same stats as in a Node match, even when seen as enemies.
  const adapter=heroAdapter(),marker='session.start??=joint('
  const at=html.lastIndexOf('<script>',html.indexOf(marker))
  assert.ok(at>0&&html.indexOf(marker)===html.lastIndexOf(marker))
  const arena=html.slice(0,at)+'<script>\n'+adapter+'\n</script>\n  '+html.slice(at)
  const ffa={original:receipt.html,adapter:digest(adapter),html:digest(clean(arena))}
  pairs.push([arenaPath(trial),arena],[join(dir,'joint-ffa.json'),JSON.stringify(ffa,null,2)+'\n'])
  const check=(file,text)=>assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(text)),
    'Changed portable player '+file)
  for(const [file,text] of pairs)if(verify||existsSync(file))check(file,text)
  if(!verify){
    for(const [file,text] of pairs){
      mkdirSync(dirname(file),{recursive:true})
      if(!existsSync(file))writeFileSync(file,text,{encoding:'utf8',flag:'wx'})
      check(file,text)
    }
  }
  return {...receipt,ffa}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const {trained}=await import('./mistvale-evolution-joint-fit.mjs')
  const trial=trained()
  console.log(JSON.stringify({file:browserPath(trial),arena:arenaPath(trial),...exportTrial({...trial,...values})}))
}
