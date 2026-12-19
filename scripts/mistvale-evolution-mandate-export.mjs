// Package the live, prefix-only controller. Keep the shared selector and
// the current browser turn's fallback as two separate call sites.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {model} from './mistvale-evolution-duty-export.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {build as joint} from './mistvale-evolution-joint-export.mjs'
import {student} from './mistvale-evolution-joint-brain.mjs'
import {admission,entry} from './mistvale-evolution-entry-policy.mjs'
import {tender,mandate} from './mistvale-evolution-mandate.mjs'
import {menuInput,liveFeatures,chooseLive,controller} from './mistvale-evolution-mandate-policy.mjs'

const clean=s=>s.replaceAll('\r\n','\n')
const source=f=>clean(Function.prototype.toString.call(f))
const marker='session.start??=mandated('
function once(s,token,value){
  const i=s.indexOf(token)
  assert.ok(i>=0&&i===s.lastIndexOf(token),'Changed browser slot '+token.slice(0,56))
  return s.slice(0,i)+value+s.slice(i+token.length)
}
function validate(gate){
  assert.deepEqual(Object.keys(gate).sort(),['margin','models','risk'])
  assert.ok([gate.margin,gate.risk].every(Number.isFinite))
  assert.deepEqual(Object.keys(gate.models).sort(),['1','2','3','4'])
  const triple=a=>assert.ok(Array.isArray(a)&&a.length===3&&Array.from(a).every(Number.isFinite))
  for(const [arm,dim] of Object.entries({1:67,2:67,3:58,4:72})){
    const {n,mean,trees,...extra}=gate.models[arm]
    assert.deepEqual(extra,{})
    assert.equal(n,dim)
    assert.ok(Array.isArray(trees)&&trees.length)
    triple(mean)
    function check(node){
      if(!Array.isArray(node)||node.length!==4)return triple(node)
      assert.ok(Number.isInteger(node[0])&&node[0]>=0&&node[0]<n&&Number.isFinite(node[1]))
      check(node[2])
      check(node[3])
    }
    for(const t of trees)check(t)
  }
}
export function build(spec,march,brain,gate){
  validate(gate)
  const page=joint(spec,march,brain)
  const old='session.start??=joint(M,{fallback:v=>session.fallback(v),memory},{...spec.front,march:spec.march},spec.brain)'
  const at=page.indexOf(old),from=page.lastIndexOf('<script>',at)+8,to=page.indexOf('</script>',at)
  assert.ok(at>from&&from>=8&&to>at&&at===page.lastIndexOf(old))
  const adapter=[...[admission,entry,tender,mandate,menuInput,liveFeatures,chooseLive,controller].map(source),
    'return (M,ctx,model,brain,select,gate)=>controller(M,ctx,model,brain,select,(event,seen)=>chooseLive(gate,event,seen))'
  ].join('\n')
  const data=JSON.stringify(JSON.stringify(gate)).replaceAll('<','\\u003c')
  let body=once(clean(page.slice(from,to)),source(student)+'\nreturn student',adapter)
  body=once(body,'const joint=(()=>{','const mandated=(()=>{')
  body=once(body,'front:model.gate,...JSON.parse(', 'front:model.gate,gate:JSON.parse('+data+'),...JSON.parse(')
  // One controller per game. Its fallback must follow the newly installed
  // turn callback on every invocation, even after a purchase replans.
  body=once(body,
    'session.fallback=v=>adaptiveDriver(M,(live,p)=>previous(live,p,search),v,{memory,weights},session.decide)',
    'session.fallback=(v,select=session.decide)=>adaptiveDriver(M,(live,p)=>previous(live,p,search),v,{memory,weights},select)')
  body=once(body,old,marker+'M,{fallback:(v,select)=>session.fallback(v,select),memory},'+
    '{...spec.front,march:spec.march},spec.brain,session.decide,spec.gate)')
  assert.doesNotMatch(body,/<\/script|\b(?:simulator|optimize|recompute|traceHash)\s*\(|\bworkerData\b/i)
  new Script(body,{filename:'mistvale-mandate.js'})
  const html=once(page.slice(0,from)+body+page.slice(to),
    "T('联合调度实验','Joint orders trial')","T('战术与招募实验','Tactics and recruitment trial')")
  return once(html,'name="mistvale-joint-model" content="'+digest({...spec,march,brain})+'"',
    'name="mistvale-mandate-model" content="'+digest({...spec,gate,march,brain})+'"')
}

export function directory(key){
  assert.match(key,/^[0-9a-f]{64}$/)
  return join(root,'training/mistvale/evolution/mandate-browser',key)
}
export function exportTrial({gate,key,verify=false},folder=directory(key)){
  assert.match(key,/^[0-9a-f]{64}$/)
  const spec=model(),{brain}=trained(),{model:forecast}=loadModel(),{march}=forecast
  assert.equal(digest({...spec.front,march}),digest(forecast))
  const html=build(spec,march,brain,gate)
  const i=html.lastIndexOf('<script>',html.indexOf(marker))
  assert.ok(i>0&&html.indexOf(marker)===html.lastIndexOf(marker))
  const adapter=heroAdapter()
  const arena=html.slice(0,i)+'<script>\n'+adapter+'\n</script>\n  '+html.slice(i)
  const receipt={key,shared:digest(spec.shared),front:digest(spec.front),march:digest(march),
    brain:digest(brain),gate:digest(gate),bytes:Buffer.byteLength(JSON.stringify(gate)),
    adapter:digest(adapter),html:digest(clean(html)),ffa:digest(clean(arena))}
  const files=[['Mistvale-Mandate.html',html],['Mistvale-Mandate-FFA.html',arena],
    ['mandate-portable.json',JSON.stringify(receipt,null,2)+'\n']]
  const check=(file,text)=>assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(text)),
    'Changed mandate player '+file)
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
