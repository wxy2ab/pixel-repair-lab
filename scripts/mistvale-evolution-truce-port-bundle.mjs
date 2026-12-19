// Package the very same frozen public functions for standalone browsers.
// No training code, retry policy, board, example or training receipt belongs
// to this classic script. Metadata lives outside the executable.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book} from './mistvale-evolution-truce-cycle.mjs'
import {portable,features,score,select} from './mistvale-evolution-truce-learn.mjs'

export const home=join(root,'training/mistvale/evolution/truce-port')
export const cycleKey='34e0631fcc09884eb4431befa802741b4fa7ac7c926a8970ded264cc8036c086'
export const weightKey='14449fd8e5194face0835f6e91d73ed71628b5a652c6aa6614fb65acf617316f'
const revision=version([import.meta.url,'mistvale-evolution-truce-cycle.mjs','mistvale-evolution-truce-learn.mjs'])
const headNames=['shield','wait']
export const checksum=text=>createHash('sha256').update(text).digest('hex')
export function validate(player){
  assert.deepEqual(Object.keys(player).sort(),headNames)
  for(const k of headNames){
    assert.deepEqual(Object.keys(player[k]),['w'])
    const {w}=player[k]
    assert.ok(Array.isArray(w)&&w.length===29&&Array.from(w).every(Number.isFinite))
  }
  return player
}
export function model(){
  const c=book(35)
  assert.equal(c.key,cycleKey)
  assert.equal(digest(c.player),weightKey)
  assert.equal(c.summary.player,weightKey)
  assert.deepEqual(portable(c.model),c.player)
  return validate(c.player)
}
// This exact field projection runs both before crossing the browser boundary
// and on each invocation. Unknown keys and nested state cannot be copied.
export function project(p){
  const out={}
  for(const k of ['cap','players','others','cover','round','visible','support','army','ready','evade',
    'ratio','threat','attackers','kill','loss','gold','points','away']){
    const v=p[k]
    if(!Number.isFinite(v))throw Error('Invalid public point '+k)
    out[k]=v
  }
  for(const k of ['fog','spent']){
    const v=p[k]
    if(typeof v!=='boolean')throw Error('Invalid public flag '+k)
    out[k]=v
  }
  out.stored={}
  for(const k of ['elixir','tailwind','skyhorn','potion']){
    const v=p.stored[k]
    if(!Number.isFinite(v))throw Error('Invalid public supplies '+k)
    out.stored[k]=v
  }
  return out
}
export function render(player){
  validate(player)
  const body=[project,features,score,select].map(f=>f.toString().replaceAll('\r\n','\n')).join('\n')
  const weights=Object.fromEntries(headNames.map(k=>[k,{w:Array.from(player[k].w)}]))
  const text=[
    "(()=>{'use strict'",
    body,
    'const player='+JSON.stringify(weights),
    'function inspect(proposal){',
    '  const p=project(proposal),x=features(p)',
    '  return {x,shield:score(player.shield,x),wait:score(player.wait,x),choice:select(player,p)}',
    '}',
    'globalThis.MistvaleTruce=Object.freeze({',
    '  features:p=>features(project(p)),',
    "  select:p=>p===null?'base':select(player,project(p)),",
    '  inspect',
    '})',
    '})()',
    ''
  ].join('\n')
  assert.doesNotMatch(text,/\b(?:require|import|fetch|eval|module|process|WebSocket|XMLHttpRequest|Worker|Function|winner|retry|timeout|samples|seed|terrain|index|seat|trace|gain|recover|refine|results|actions|losses)\b/)
  assert.doesNotMatch(text,/<\/script/i)
  return text
}
function emit(dir,file,content,verify){
  const path=join(dir,file)
  if(verify||existsSync(path))assert.equal(readFileSync(path,'utf8'),content)
  else{mkdirSync(dir,{recursive:true});writeFileSync(path,content,{flag:'wx'})}
}
export function bundle(verify=false){
  const player=model(),text=render(player)
  const weights=JSON.stringify(player)+'\n'
  const meta={revision,cycle:cycleKey,weights:weightKey,sha256:checksum(text),bytes:Buffer.byteLength(text),
    weightBytes:Buffer.byteLength(weights),featureCount:29,heads:headNames,api:'MistvaleTruce',promotion:false}
  const key=digest(meta),dir=join(home,'candidate',key)
  emit(dir,'truce.js',text,verify)
  emit(dir,'weights.json',weights,verify)
  write(dir,'manifest',meta,verify)
  return {key,dir,meta,text,player}
}
if(import.meta.main){
  const {dir,meta}=bundle(process.argv.includes('--verify'))
  console.log(dir,meta.sha256,meta.bytes,meta.weightBytes)
}
