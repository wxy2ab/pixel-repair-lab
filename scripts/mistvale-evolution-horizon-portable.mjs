// Reuse the release engine, visible-state hooks and browser turn cursor.
// A plan lives in the same per-game memory as the original controller.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {role,formation} from './mistvale-evolution-fork-formation.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {spend} from './mistvale-evolution-horizon-spend.mjs'
import {position} from './mistvale-evolution-horizon-position.mjs'
import {situation,opening,route,proposal,horizonTurn} from './mistvale-evolution-horizon-policy.mjs'

const digest=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
// An empty public view exposes the same fixed feature names as a live
// board. Check both children up front, including rarely visited branches.
const fields=situation({v4Visible:s=>s,mapOf:()=>({rules:{},realms:[]}),
  income:()=>0,recruitTypes:()=>[]},{units:[],gold:[0,0]})
function validate(model){
  const gate=model?.gate
  assert.ok(object(gate)&&gate.version===4,'Invalid horizon gate')
  assert.deepEqual(Object.keys(gate).sort(),['tree','version'])
  function visit(node,depth){
    assert.ok(object(node)&&depth<=8,'Invalid horizon node or depth')
    if(Object.hasOwn(node,'arm')){
      assert.deepEqual(Object.keys(node),['arm'])
      route(node,fields)
      return
    }
    assert.deepEqual(Object.keys(node).sort(),['feature','high','low','threshold'])
    assert.ok(typeof node.feature==='string'&&Object.hasOwn(fields,node.feature)&&
      Number.isFinite(node.threshold),'Invalid horizon split')
    visit(node.low,depth+1)
    visit(node.high,depth+1)
  }
  visit(gate.tree,0)
}
function replaceOnce(text,token,value){
  const start=text.indexOf(token)
  assert.ok(start>=0&&start===text.lastIndexOf(token),'Unexpected release adapter: '+token)
  return text.slice(0,start)+value+text.slice(start+token.length)
}
function keep(){return (kind,plans,natural=0)=>natural}
// All code is trusted application source. The serialized tree remains
// JSON data, as escaped by campaign-export.build.
const kernel=[
  'const horizonTurn=(()=>{',
  ...[role,formation,hero,space,budget,spend,position,situation,opening,route,proposal,horizonTurn].map(fn=>fn.toString()),
  'return horizonTurn',
  '})()'
].join('\n')

export function render(model){
  validate(model)
  const html=build(model,keep)
  const anchor='const selectPolicy=(',at=html.indexOf(anchor)
  const from=html.lastIndexOf('<script>',at)+8,to=html.indexOf('</script>',at)
  assert.ok(at>=0&&at===html.lastIndexOf(anchor)&&from>=8&&to>at,'Missing campaign adapter')
  let source=replaceOnce(html.slice(from,to),anchor,kernel+'\n'+anchor)
  // Reset the horizon only when the host discards a game session. The
  // normal round transition replaces the driver but keeps the plan.
  const start='const choose=selectPolicy(spec,shared(spec.shared))'
  source=replaceOnce(source,start,'delete memory.horizon\n      '+start)
  source=replaceOnce(source,
    'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    'session.driver=horizonTurn(M,(v,p)=>previous(v,p,search),s,{memory,weights},spec.gate)')
  assert.doesNotMatch(source,/<\/script/i,'Unsafe horizon adapter')
  new Script(source,{filename:'mistvale-horizon-player.js'})
  return replaceOnce(html.slice(0,from)+source+html.slice(to),
    "T('战役实验','Campaign trial')","T('多回合策略实验','Horizon trial')")
}

export function portable(folder,verify=false){
  const model=JSON.parse(readFileSync(join(folder,'model.json'),'utf8'))
  const html=render(model)
  const receipt={model:digest(JSON.stringify(model)),shared:digest(JSON.stringify(model.shared)),kernel:digest(kernel),
    horizonTurn:digest(horizonTurn.toString()),html:digest(html)}
  const files=[[join(folder,'Mistvale-Horizon.html'),html],
    [join(folder,'portable.json'),JSON.stringify(receipt)+'\n']]
  const check=(path,text)=>assert.equal(digest(readFileSync(path,'utf8')),digest(text),'Changed '+path)
  // Preflight both paths. A mismatched artifact must never be overwritten.
  for(const [path,text] of files)if(verify||existsSync(path))check(path,text)
  if(!verify)for(const [path,text] of files)if(!existsSync(path)){
    writeFileSync(path,text,{encoding:'utf8',flag:'wx'})
    check(path,text)
  }
  return receipt
}
if(import.meta.main){
  const {values}=parseArgs({options:{folder:{type:'string'},verify:{type:'boolean'}}})
  assert.ok(values.folder,'Expected --folder <model directory> [--verify]')
  console.log(JSON.stringify(portable(values.folder,values.verify)))
}
