// Same engine and command cursor as the campaign release. Replace only
// the turn constructor, leaving the shared-policy gate inactive.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {actionTurn} from './mistvale-evolution-observe-live.mjs'
import {pickAction} from './mistvale-evolution-observe-action.mjs'
import {attributes} from './mistvale-evolution-fork-learn.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {formation,role} from './mistvale-evolution-fork-formation.mjs'
import {state} from './mistvale-evolution-fork-points.mjs'

const frozen='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const digest=s=>createHash('sha256').update(s.replaceAll('\r\n','\n')).digest('hex')
const record=x=>x&&typeof x==='object'&&!Array.isArray(x)
function validate(model){
  const gate=model?.gate
  assert.ok(record(gate)&&gate.version===3&&Number.isFinite(gate.margin)&&record(gate.heads),
    'Invalid action gate')
  assert.deepEqual(Object.keys(gate).sort(),['heads','margin','version'])
  assert.deepEqual(Object.keys(gate.heads).sort(),['duo','formation','hero','trio'])
  for(const head of Object.values(gate.heads)){
    assert.ok(record(head)&&head.version===2&&Number.isFinite(head.margin)&&record(head.terms),
      'Invalid action head')
    assert.deepEqual(Object.keys(head).sort(),['margin','terms','version'])
    for(const [name,term] of Object.entries(head.terms)){
      assert.ok(name&&!(name in Object.prototype)&&Array.isArray(term)&&term.length===3&&
        Array.from(term).every(Number.isFinite)&&term[1]>0,'Invalid action term')
    }
  }
  assert.ok(record(model.shared)&&digest(JSON.stringify(model.shared))===frozen,'Unexpected shared policy')
}
function replaceOnce(src,slot,value){
  const i=src.indexOf(slot)
  assert.ok(i>=0&&i===src.lastIndexOf(slot),'Unexpected campaign adapter: '+slot)
  return src.slice(0,i)+value+src.slice(i+slot.length)
}
// Include the private square/same helpers and the exact training-time
// squash function, with no fitting code or archive loader.
function part(name,start,end){
  const src=readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8')
  const i=src.indexOf(start),j=end?src.indexOf(end):src.length
  assert.ok(i>=0&&i===src.lastIndexOf(start)&&j>i&&(!end||j===src.lastIndexOf(end)),
    'Unexpected function boundary in '+name)
  return src.slice(i,j).replace(/^export function /gm,'function ').trimEnd()
}
function kernel(){
  return [
    'const {actionTurn,pickAction}=(()=>{',
    part('fork-push','const square='),
    part('observe-learn','const squash=','function normalize('),
    ...[role,formation,hero,state,attributes,space,budget,actionTurn,pickAction].map(f=>f.toString()),
    'return {actionTurn,pickAction}',
    '})()'
  ].join('\n')
}
function keep(){return (kind,plans,natural=0)=>natural}

export function render(model){
  validate(model)
  const html=build(model,keep)
  const slot='const selectPolicy=(',at=html.indexOf(slot)
  const from=html.lastIndexOf('<script>',at)+8,to=html.indexOf('</script>',at)
  assert.ok(at>=0&&at===html.lastIndexOf(slot)&&from>=8&&to>at,'Missing campaign adapter')
  let source=replaceOnce(html.slice(from,to),slot,kernel()+'\n'+slot)
  const sessionStart='const choose=selectPolicy(spec,shared(spec.shared))'
  source=replaceOnce(source,sessionStart,'delete memory.observeLive\n      '+sessionStart)
  source=replaceOnce(source,
    'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    'session.driver=actionTurn(M,(v,p)=>previous(v,p,search),s,{memory,weights},(point,live)=>pickAction(M,spec.gate,point,live))')
  assert.doesNotMatch(source,/<\/script/i,'Unsafe action adapter')
  new Script(source,{filename:'mistvale-action-player.js'})
  return replaceOnce(html.slice(0,from)+source+html.slice(to),
    "T('战役实验','Campaign trial')","T('行动选择实验','Action trial')")
}

export function portable(folder,verify=false){
  const model=JSON.parse(readFileSync(join(folder,'model.json'),'utf8'))
  const html=render(model)
  const receipt={model:digest(JSON.stringify(model)),shared:frozen,kernel:digest(kernel()),
    actionTurn:digest(actionTurn.toString()),pickAction:digest(pickAction.toString()),html:digest(html)}
  const files=[[join(folder,'Mistvale-Action.html'),html],
    [join(folder,'portable.json'),JSON.stringify(receipt)+'\n']]
  const check=(path,text)=>assert.equal(digest(readFileSync(path,'utf8')),digest(text),'Changed '+path)
  // Verify all present files before filling a missing one. Never overwrite
  // a different model, HTML page or receipt, including in verify mode.
  for(const [path,text] of files)if(verify||existsSync(path))check(path,text)
  if(!verify)for(const [path,text] of files)if(!existsSync(path)){
    writeFileSync(path,text,{encoding:'utf8',flag:'wx'})
    check(path,text)
  }
  return receipt
}
