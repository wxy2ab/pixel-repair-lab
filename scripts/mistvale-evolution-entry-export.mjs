// Retain the portable joint player's models, public menus, memory adapter,
// and offline UI. Replace only the live controller and add the timing gate.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {model} from './mistvale-evolution-duty-export.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {build as joint} from './mistvale-evolution-joint-export.mjs'
import {student} from './mistvale-evolution-joint-brain.mjs'
import {admission,entryChoice,entry} from './mistvale-evolution-entry-policy.mjs'

const clean=s=>s.replaceAll('\r\n','\n')
const source=f=>clean(Function.prototype.toString.call(f))
function once(s,token,value){
  const i=s.indexOf(token)
  assert.ok(i>=0&&i===s.lastIndexOf(token),'Changed joint slot '+token.slice(0,56))
  return s.slice(0,i)+value+s.slice(i+token.length)
}
function validate(gate){
  assert.deepEqual(Object.keys(gate).sort(),['caution','margin','models'])
  assert.ok([gate.margin,gate.caution].every(Number.isFinite))
  assert.ok(Array.isArray(gate.models)&&gate.models.length===2)
  const triple=a=>assert.ok(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))
  for(const {n,mean,trees,...rest} of gate.models){
    assert.deepEqual(rest,{})
    assert.equal(n,64)
    assert.ok(Array.isArray(trees)&&trees.length)
    triple(mean)
    function inspect(node){
      if(!Array.isArray(node)||node.length!==4)return triple(node)
      assert.ok(Number.isInteger(node[0])&&node[0]>=0&&node[0]<n&&Number.isFinite(node[1]))
      inspect(node[2]);inspect(node[3])
    }
    trees.forEach(inspect)
  }
}
export function build(spec,march,brain,gate){
  validate(gate)
  const html=joint(spec,march,brain)
  const anchor='session.start??=joint('
  const pos=html.indexOf(anchor),from=html.lastIndexOf('<script>',pos)+8,to=html.indexOf('</script>',pos)
  assert.ok(pos>from&&from>=8&&to>pos&&pos===html.lastIndexOf(anchor))
  const embedded=JSON.stringify(JSON.stringify(gate)).replaceAll('<','\\u003c')
  const adapter=[...[admission,entryChoice,entry].map(source),
    'return (M,ctx,model,brain,gate)=>entry(M,ctx,model,brain,input=>entryChoice(input,gate))'].join('\n')
  let body=once(clean(html.slice(from,to)),source(student)+'\nreturn student',adapter)
  body=once(body,'const joint=(()=>{','const timed=(()=>{')
  body=once(body,anchor,'session.start??=timed(')
  body=once(body,'march:spec.march},spec.brain)','march:spec.march},spec.brain,spec.gate)')
  body=once(body,'front:model.gate,...JSON.parse(', 'front:model.gate,gate:JSON.parse('+embedded+'),...JSON.parse(')
  assert.doesNotMatch(body,/<\/script|\b(?:simulator|optimize|recompute|traceHash)\s*\(|\bworkerData\b/i)
  new Script(body,{filename:'mistvale-entry.js'})
  const title=once(html.slice(0,from)+body+html.slice(to),
    "T('联合调度实验','Joint orders trial')","T('接管时机实验','Intervention timing trial')")
  return once(title,'name="mistvale-joint-model" content="'+digest({...spec,march,brain})+'"',
    'name="mistvale-entry-model" content="'+digest({...spec,gate,march,brain})+'"')
}

export function directory(key){
  assert.match(key,/^[0-9a-f]{64}$/)
  return join(root,'training/mistvale/evolution/entry-browser',key)
}
export function exportTrial({gate,key,verify=false},folder=directory(key)){
  const spec=model(),{brain}=trained(),{model:forecast}=loadModel(),{march}=forecast
  assert.equal(digest({...spec.front,march}),digest(forecast))
  const html=build(spec,march,brain,gate)
  const marker='session.start??=timed(',adapter=heroAdapter()
  const i=html.lastIndexOf('<script>',html.indexOf(marker))
  assert.ok(i>0&&html.indexOf(marker)===html.lastIndexOf(marker))
  const arena=html.slice(0,i)+'<script>\n'+adapter+'\n</script>\n  '+html.slice(i)
  const receipt={key,shared:digest(spec.shared),front:digest(spec.front),march:digest(march),
    brain:digest(brain),gate:digest(gate),bytes:Buffer.byteLength(JSON.stringify(gate)),
    adapter:digest(adapter),html:digest(clean(html)),ffa:digest(clean(arena))}
  const files=[['Mistvale-Entry.html',html],['Mistvale-Entry-FFA.html',arena],
    ['entry-portable.json',JSON.stringify(receipt,null,2)+'\n']]
  const check=(file,text)=>assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(text)),
    'Changed entry player '+file)
  for(const [name,text] of files)if(verify||existsSync(join(folder,name)))check(join(folder,name),text)
  if(!verify){
    mkdirSync(folder,{recursive:true})
    for(const [name,text] of files){
      const file=join(folder,name)
      if(!existsSync(file))writeFileSync(file,text,{encoding:'utf8',flag:'wx'})
      check(file,text)
    }
  }
  return receipt
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const {frozen}=await import('./mistvale-evolution-entry-fit.mjs')
  const trial=frozen()
  console.log(JSON.stringify({dir:directory(trial.key),...exportTrial({...trial,...values})}))
}
