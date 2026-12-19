import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {sally} from './mistvale-evolution-sally-raider.mjs'
import {modes as extra} from './mistvale-evolution-sally-confirmed.mjs'

function part(name,begin,end){
  const src=readFileSync(new URL('./mistvale-evolution-sally-'+name+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')
  const start=src.indexOf(begin),stop=src.indexOf(end)
  assert.ok(start>=0&&stop>start)
  return src.slice(start,stop).replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'')
}
// A browser factory expecting the existing truce function. The external
// shell supplies its checked order guard, known-forts adapter and weights.
export function kernel(arm='raider'){
  assert.ok(['raider','confirmed'].includes(arm))
  const entry=arm==='raider'?sally.toString():sally.toString().replace('modes.raider',JSON.stringify(extra.confirmed))
  const text=['(function makeSally(truce){','"use strict"',
    publicField.toString(),barrage.toString(),
    'const {market,advance,forecast}=(()=>{',
    part('policy','const keys=','function first('),
    part('policy','const key=p=>','function options('),
    'return {market,advance,forecast}})()',
    'const {offer,heading}=(()=>{',
    part('strike','const gear=','function wealth('),
    part('strike','export function heading(','function provision('),
    'return {offer,heading}})()',
    part('chance','export const modes=','export function sally('),
    entry,'return sally})'].join('\n').replace(/^ *\/\/.*$/gm,'')
  assert.doesNotMatch(text,/<\/script|\b(import|export|require|process|document|fetch|WebSocket|globalThis|readFileSync|winner|replay)\b|\.(?:rng|seed|trace|seat)\b/)
  return text
}
export function compile(arm='raider'){
  const fn=new Script(kernel(arm)).runInNewContext({}, {contextCodeGeneration:{strings:false,wasm:false}})
  return fn(truce)
}
