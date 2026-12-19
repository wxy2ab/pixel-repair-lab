// Isolated candidate. Preserve the Delta shell's checked actions, known
// forts, per-seat Shared fallback, and the truce(base) staged controller.
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {parent,pinned,get} from './mistvale-evolution-cairn-arena.mjs'
import {sally} from './mistvale-evolution-sally-raider.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {kernel as raider} from './mistvale-evolution-sally-pack.mjs'
import {kernel as delta} from './mistvale-evolution-delta-port-core.mjs'
import {kernel as prior,render as shell} from './mistvale-evolution-detach-port.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {validate} from './mistvale-evolution-maneuver-export.mjs'

export const file='Mistvale-Cairn.html'
export const home=join(root,'training/mistvale/evolution/cairn-port')
export const fitKey='607d59da90df1451c30d6071c171fdb7497c4dc52210b1370694ac1bc845c525'
export const revision=version([import.meta.url,...['cairn-damage','cairn-warning','cairn-shelter','cairn-position',
  'cairn-probability','cairn-formation','sally-chance','sally-policy','sally-strike','sally-pack','sally-raider',
  'contact-field','truce-play','delta-port-core','bay-port-core','detach-port','detach-lanes','detach-policy',
  'beacon-orders','known-forts','toll-position','relief-mask','relief-public','harbor-clear','sentry-export',
  'maneuver-export','campaign-export','ledger-port-bundle'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function options(name){
  const [attack,defense,...other]=name.split('+')
  if(other.length||!['base','raider'].includes(attack)||defense!==undefined&&!Object.hasOwn(responses,defense))
    throw Error('Expected base or raider, optionally followed by +gather, +brace or +keep')
  return {attack,defense:defense??null}
}

export function training(name,key=fitKey){
  const {attack,defense}=options(name)
  const weights=parent()
  assert.equal(digest(weights),pinned)
  validate(weights.intent)
  let model=null,source=null
  if(defense){
    assert.match(key,/^[a-f0-9]{64}$/)
    const dir=join(home,'../cairn/fit',key),plan=get(dir,'plan'),summary=get(dir,'summary')
    assert.deepEqual([digest(plan),summary.key,plan.split],[key,key,'search'])
    model=get(dir,'model')
    assert.equal(digest(model),summary.model)
    assert.ok(model.hit.trees.length&&model.dead.trees.length)
    source={key,last:plan.last,split:plan.split,model:summary.model}
  }
  return {name,source,weights:{...weights,attack,defense,model}}
}

// Keep the same record callback for the offensive event and the post-turn
// forecast. Both are emitted by next(v), after the turn has been created.
export function start(M,ctx,spec,record=()=>{}){
  const base=spec.attack==='raider'?sally(M,ctx,spec,record):truce(M,ctx,spec.intent,()=>'base')
  return spec.defense?shelter(M,ctx,base,spec.model,responses[spec.defense],record):base
}
function replace(text,mark,body){
  const i=text.indexOf(mark)
  assert.ok(i>=0&&i===text.lastIndexOf(mark),'Missing or ambiguous '+mark.slice(0,60))
  return text.slice(0,i)+body+text.slice(i+mark.length)
}
function source(name,from='',until=''){
  const src=clean(readFileSync(new URL('./mistvale-evolution-cairn-'+name+'.mjs',import.meta.url),'utf8'))
  const i=src.indexOf(from),j=until?src.indexOf(until):src.length
  assert.ok(i>=0&&j>i)
  return src.slice(i,j).replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
}
const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c')
export function kernel(){
  const old=delta('function select(){return "base"}')
  const i=old.indexOf('const {sector,escort}=(()=>{')
  const end='\n})()\n})()\n})()'
  assert.ok(i>0&&old.endsWith(end))
  const body=[old.slice(0,i),
    'const sally='+raider()+'(truce)',
    'const {shelter,responses}=(()=>{',
    source('damage'),source('warning'),source('position'),source('probability'),
    'const fill=(()=>{',source('formation','const fighter=','function blessing('),'return fill})()',
    source('shelter'),'return {shelter,responses}})()',
    clean(start.toString()),
    'return (M,ctx,spec,record)=>checked(M,ctx,start(M,ctx,spec,record))'+end
  ].join('\n')
  assert.doesNotMatch(body,/<\/script|\b(import|export|require|assert|process|workerData|globalThis|document|fetch|WebSocket|readFileSync|checkpoint|traceHash|winner|trainingRows|replay|openDelta)\b|\.(?:rng|seed)\b/)
  return body
}
export function standalone(weights,body=kernel()){
  const {shared,...spec}=weights
  const text=["(()=>{'use strict'",body,'const spec='+literal(spec),
    'const driver=(M,ctx,record)=>startSentry(M,ctx,spec,record)',
    'globalThis.MistvaleCairn=Object.freeze({driver})','})()',''].join('\n')
  new Script(text,{filename:'cairn.js'})
  return text
}
export function render(weights,body=kernel()){
  const {shared,...spec}=weights
  const base=shell(shared,spec.intent),hash=digest({shared,gate:true,cairn:spec})
  let html=replace(base.html,prior(),body)
  html=replace(html,'M.sentryPrefix=(notify,observe)=>startSentry(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.detach,observe)','')
  html=replace(html,'model.detach='+JSON.stringify({intent:spec.intent}),'model.cairn='+literal(spec))
  html=replace(html,'spec.detach,e=>{session.vote=e}','spec.cairn,e=>{session.vote.push(e)}')
  html=replace(html,'notify:e=>{session.change=e}','notify:e=>{session.change.push(e)}')
  html=replace(html,'session.driver=session.start(s)','session.vote=[]\n      session.change=[]\n      session.driver=session.start(s)')
  html=replace(html,'session.change=null\n      session.vote=null','session.change=[]\n      session.vote=[]')
  const suffix=[spec.attack,spec.defense].filter(Boolean).join(' + ')
  html=replace(html,"T('协同集火实验','Coordinated fire')","T('突袭与防守实验 · "+suffix+"','Cairn trial · "+suffix+"')")
  html=replace(html,'name="mistvale-detach-model" content="'+base.hash+'"','name="mistvale-cairn-model" content="'+hash+'"')
  const at=html.indexOf('const startSentry=')
  const js=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  assert.doesNotMatch(js,/spec\.detach|campaign\.detach|sentryPrefix|trainingRows|workerData|traceHash|checkpoint/)
  new Script(js,{filename:file})
  return {html,hash}
}
export function pack(name,verify=false,fit=fitKey){
  const {weights,source}=training(name,fit),body=kernel()
  const {html,hash}=render(weights,body),js=standalone(weights,body)
  const data=JSON.stringify(weights)+'\n'
  const receipt={revision,name,hash,file,source,parent:pinned,weights:digest(weights),kernel:checksum(body),
    parameters:checksum(data),html:checksum(html),pageBytes:Buffer.byteLength(html),
    js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'cairn.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {name,key,folder,receipt,weights}
}
if(import.meta.main){
  const name=process.argv.slice(2).find(t=>!t.startsWith('--'))??'raider'
  const out=pack(name,process.argv.includes('--verify'))
  console.log(out.key,out.receipt.hash)
}
