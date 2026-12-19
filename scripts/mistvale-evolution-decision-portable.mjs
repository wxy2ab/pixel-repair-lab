// The release page supplies the ordinary player and turn queue. Only the
// experimental adapter is replaced. Gate data remains escaped JSON.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {role,formation} from './mistvale-evolution-fork-formation.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {spend} from './mistvale-evolution-horizon-spend.mjs'
import {position} from './mistvale-evolution-horizon-position.mjs'
import {opening,proposal} from './mistvale-evolution-horizon-policy.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'
import {economy} from './mistvale-evolution-race-economy.mjs'
import {detail} from './mistvale-evolution-race-detail.mjs'
import {state} from './mistvale-evolution-decision-state.mjs'
import {vector,score,choose,decisionTurn} from './mistvale-evolution-decision-policy.mjs'

const digest=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
const keys=x=>Object.keys(x).sort()
const arms=['line','hire','hold','support','growth','reserve','escort']
const frame=state({v4Visible:s=>s,mapOf:()=>({rules:{}})},{gold:[0,0],units:[]})
function validate({gate}){
  assert.ok(object(gate)&&gate.version===5&&Number.isFinite(gate.threshold),'Invalid decision gate')
  assert.deepEqual(keys(gate),['arms','fields','threshold','version','weights'])
  assert.ok(Array.isArray(gate.arms)&&object(gate.weights),'Invalid decision arms')
  assert.deepEqual(gate.arms.toSorted(),arms.toSorted(),'Changed decision arms')
  assert.deepEqual(keys(gate.weights),arms.toSorted(),'Missing decision weights')
  const {fields}=gate
  assert.ok(Array.isArray(fields)&&fields.length&&fields.every((k,i)=>
    typeof k==='string'&&Object.hasOwn(frame,k)&&(!i||fields[i-1]<k)),'Unexpected decision fields')
  const width=vector(fields,frame,{}).length
  for(const arm of arms){
    const w=gate.weights[arm]
    assert.ok(Array.isArray(w)&&w.length===width&&Array.from(w).every(Number.isFinite),
      'Invalid decision weights for '+arm)
  }
}

function replaceOnce(text,token,value){
  const at=text.indexOf(token)
  assert.ok(at>=0&&at===text.lastIndexOf(token),'Unexpected release adapter: '+token)
  return text.slice(0,at)+value+text.slice(at+token.length)
}
function keep(){return (kind,plans,natural=0)=>natural}
const kernel=[
  'const decisionTurn=(()=>{',
  ...[role,formation,hero,spend,position,opening,proposal,measure,economy,
    detail,state,vector,score,choose,decisionTurn].map(fn=>fn.toString()),
  'return decisionTurn',
  '})()'
].join('\n')

export function render(model){
  validate(model)
  const html=build(model,keep),anchor='const selectPolicy=(',at=html.indexOf(anchor)
  const from=html.lastIndexOf('<script>',at)+8,to=html.indexOf('</script>',at)
  assert.ok(at>=0&&at===html.lastIndexOf(anchor)&&from>=8&&to>at,'Missing campaign adapter')
  let source=replaceOnce(html.slice(from,to),anchor,kernel+'\n'+anchor)
  // The host owns the session. Preserve the committed decision across
  // turns and reset only when starting a different game or changing model.
  const start='const choose=selectPolicy(spec,shared(spec.shared))'
  source=replaceOnce(source,start,'delete memory.decision\n      '+start)
  source=replaceOnce(source,
    'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    'session.driver=decisionTurn(M,(v,p)=>previous(v,p,search),s,{memory,weights},spec.gate)')
  assert.doesNotMatch(source,/<\/script/i,'Unsafe decision adapter')
  new Script(source,{filename:'mistvale-decision-player.js'})
  return replaceOnce(html.slice(0,from)+source+html.slice(to),
    "T('战役实验','Campaign trial')","T('局面决策实验','Decision trial')")
}

export function portable(folder,verify=false){
  const model=JSON.parse(readFileSync(join(folder,'model.json'),'utf8'))
  const html=render(model)
  const receipt={model:digest(JSON.stringify(model)),shared:digest(JSON.stringify(model.shared)),
    kernel:digest(kernel),decisionTurn:digest(decisionTurn.toString()),html:digest(html)}
  const files=[[join(folder,'Mistvale-Decision.html'),html],
    [join(folder,'portable.json'),JSON.stringify(receipt)+'\n']]
  const check=(path,text)=>assert.equal(digest(readFileSync(path,'utf8')),digest(text),'Changed '+path)
  // Refuse a mismatched existing artifact before creating either file.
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
