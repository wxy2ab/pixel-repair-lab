// Pure packaging: return a separate experimental page. The release and
// installed player stay untouched. The caller owns the destination.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'

const template=new URL('../release/Mistvale.html',import.meta.url)
const slot='<!-- mistvale-v13-auto-model -->'
const button="T('自训模型 ','Self-trained ')+autoVersion"

// Include only the live parts of the original modules. Keep private
// helpers in the same scope as their public entry points.
function part(name,first,stop){
  const src=readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8')
  const start=src.indexOf(first),end=stop?src.indexOf(stop):src.length
  assert.ok(start>=0&&end>start&&src.lastIndexOf(first)===start&&(!stop||src.lastIndexOf(stop)===end),
    'Unexpected portable section in '+name)
  return src.slice(start,end).replace(/^export function /gm,'function ').trimEnd()
}

// This adapter is embedded verbatim. Each game gets one classifier and
// gate. Accepted commands replace the browser board, so carry their memory
// across board identities and retain the current turn's command cursor.
function install(M,model,shared,selectPolicy,adaptiveDriver){
  const previous=M.v1313Turn,carry=M.v1313Carry
  const local=new WeakMap(),sessions=new WeakMap()
  const weights={schema:1,stage:0,heads:{}}
  M.v1313Model={version:'13.auto',weights:{...weights,campaign:model}}
  M.v1313Carry=(before,after)=>{
    if(before!==after&&local.has(before)){
      const memory=local.get(before)
      if(after)local.set(after,memory)
      else sessions.delete(memory)
      local.delete(before)
    }
    return carry?.(before,after)
  }
  M.v1313Turn=(s,m=M.v1313Model,search=true,running)=>{
    const spec=m?.weights?.campaign
    if(!spec)return previous(s,m,search,running)
    const wrap=x=>running?Promise.resolve(x):x
    if(running&&!running()||!M.v7Supported(s))return wrap(null)
    const {seat,chapter,round}=s
    const memory=m.memory??local.get(s)??{}
    if(!m.memory)local.set(s,memory)
    let session=sessions.get(memory)
    if(!session||session.spec!==spec||session.chapter!==chapter||session.seat!==seat||round<session.round){
      delete memory.axis
      const choose=selectPolicy(spec,shared(spec.shared))
      session={spec,chapter,seat,decide(kind,plans,natural){
        const choice=choose(kind,plans,natural)
        if(!Number.isInteger(choice)||choice<0||choice>=plans.length)throw Error('Invalid campaign decision')
        return choice
      }}
      sessions.set(memory,session)
    }
    if(session.round!==round){
      session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)
      session.round=round
    }
    const driver=session.driver
    return wrap({next(v=s){
      if(running&&!running()||v.phase!=='playing'||v.side||v.round!==round||
        v.seat!==seat||v.chapter!==chapter||sessions.get(memory)!==session||session.driver!==driver)return null
      return driver.next(v)
    }})
  }
}

export function build(model,selectPolicy){
  assert.equal(typeof selectPolicy,'function','Expected a self-contained selector')
  assert.ok(model?.shared?.classifier?.version===1&&model.shared.classifier.trees&&
    model.shared.split&&Object.hasOwn(model,'gate'),'Expected a shared policy and gate')
  assert.deepEqual(Object.keys(model).sort(),['gate','shared'])
  const json=JSON.stringify(model,(k,v)=>{
    assert.ok(v===null||typeof v==='object'||typeof v==='string'||typeof v==='boolean'||
      Number.isFinite(v),'Model must be portable JSON')
    return v
  })
  // Only trusted application functions become code. Parse the weights as
  // JSON data, including special keys, and never allow a literal HTML tag.
  const data=JSON.stringify(json).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
  const source=[
    ';(function(M){',
    "'use strict'",
    "const assert={ok(x){if(!x)throw Error('Invalid recruitment menu')}}",
    part('known-forts','export function installKnownForts('),
    part('adaptive-recipe','export function category(','function describe('),
    part('reactive-union','function feature(','const logMass='),
    part('reactive-format','function context(','export function resolve('),
    part('sortie','const {distance:d}=M'),
    part('recruit-menu','export function draftOptions(','export function withRecruit('),
    part('adaptive-town','export function townAlternatives('),
    part('adaptive-menu','export function replacements(','export function withAdaptive('),
    part('adaptive-driver','export function adaptiveDriver('),
    'const selectPolicy=('+Function.prototype.toString.call(selectPolicy)+'\n)',
    'installKnownForts(M)',
    ';('+install.toString()+')(M,JSON.parse('+data+'),shared,selectPolicy,adaptiveDriver)',
    '})(globalThis.MV);'
  ].join('\n')
  assert.doesNotMatch(source,/<\/script/i,'Unsafe portable script')
  new Script(source,{filename:'mistvale-campaign-player.js'})
  const html=readFileSync(template,'utf8'),at=html.indexOf(slot),ui=html.indexOf(button)
  assert.ok(at>=0&&at===html.lastIndexOf(slot)&&ui>at&&ui===html.lastIndexOf(button),
    'Expected one model slot and one model button')
  return html.slice(0,at)+'<script>'+source+'</script>'+html.slice(at+slot.length,ui)+
    "T('战役实验','Campaign trial')"+html.slice(ui+button.length)
}
