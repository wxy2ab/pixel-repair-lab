// Emit just the public duel runtime. The host supplies its normal game
// engine as M; no policy data or trajectory is embedded here.
import {readFileSync} from 'node:fs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'
import {roleEffect} from './mistvale-evolution-role-effects.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'
import {duelMenu} from './mistvale-evolution-duel-menu.mjs'
import {offer,tracker} from './mistvale-evolution-duel-offer.mjs'

// These helpers are private to the frozen effect module. Include the
// original declarations, keeping the same types and visibility checks.
function helpers(){
  const text=readFileSync(new URL('./mistvale-evolution-role-effects.mjs',import.meta.url),'utf8')
  const first=text.indexOf('function position(M,s){')
  const end=text.indexOf('export '+roleEffect.toString())
  if(first<0||end<=first)throw Error('Unexpected roleEffect source')
  const part=text.slice(first,end)
  const names=Array.from(part.matchAll(/^function (\w+)\(/gm),m=>m[1])
  if(names.join()!=='position,signed,visibleRay,view')throw Error('Unexpected roleEffect helpers')
  return part
}

// Bare VM contexts omit structuredClone. Only the public unit array
// (plain records and arrays) is cloned for deterministic status casts.
function copyUnits(value){
  if(Array.isArray(value))return value.map(copyUnits)
  if(value&&typeof value==='object')
    return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,copyUnits(v)]))
  return value
}

// The arena locates the board by FFA ID. As in scan(), its observation
// has a zero config seed. Even a public building quote can otherwise
// read the seed indirectly when stageConfig enumerates the race data.
// Non-FFA campaigns identify their terrain by the public scenario config.
function publicFrame(live){
  if(!live?.ffaId||!live.config)return live
  function replace(obj,key,value){
    const descriptors=Object.getOwnPropertyDescriptors(obj)
    descriptors[key]={value,writable:true,enumerable:true,configurable:true}
    return Object.create(Object.getPrototypeOf(obj),descriptors)
  }
  return replace(live,'config',replace(live.config,'seed',0))
}

export function portable(){
  const source=[
    '(()=>{',"'use strict'",
    copyUnits.toString(),publicFrame.toString(),
    'const structuredClone=typeof globalThis.structuredClone==="function"?v=>globalThis.structuredClone(v):copyUnits',
    helpers(),
    ...[matrix,evaluateMatrix,roleEffect,measure,duelMenu,offer,tracker].map(f=>f.toString()),
    'return {offer:(M,v,a,t)=>offer(M,publicFrame(v),a,t),tracker,duelMenu:(M,v,a)=>duelMenu(M,publicFrame(v),a)}',
    '})()'
  ].join('\n').replaceAll('\r\n','\n')
  if(/\b(?:import|export|require|process)\b|<\/script/i.test(source))
    throw Error('Invalid inline duel runtime')
  return source
}
