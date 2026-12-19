// The offensive factory already includes the confirmed-only switch. Wrap
// its entire checked driver, including the fallback, in the public observer.
// Keep these hooks private to one synchronous invocation of this candidate.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {pinned} from './mistvale-evolution-cairn-arena.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {confirmedKernel} from './mistvale-evolution-cairn-port-confirmed.mjs'
import {training,home,file,standalone,render} from './mistvale-evolution-cairn-port-core.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {fort} from './mistvale-evolution-cairn-port-fort-games.mjs'

const revision=version([import.meta.url,...['cairn-port-core','cairn-port-confirmed','cairn-public','delta-parity',
  'known-forts','cairn-shelter','sally-confirmed','sally-pack'].map(n=>'mistvale-evolution-'+n+'.mjs')])

// Normal expedition autoplay starts from the engine state. FFA already
// supplies an individually redacted view. Never modify either source.
export function localView(M,state){
  const v=M.v4Visible(state),map=M.mapOf(state)
  const known=p=>!v.fog||!!p&&M.explored(state,p)
  v.gold=v.gold.slice()
  v.commands=v.commands.slice()
  const e=v.eco={...v.eco}
  for(const k of ['stocks','capitals','projects','heritage'])if(e[k])e[k]=e[k].slice()
  for(let i=1;i<v.gold.length;i++){
    v.gold[i]=0
    e.stocks[i]={wood:0,stone:0,metal:0,gem:0,crystal:0}
    v.commands[i]={points:0,used:false}
    if(!known(map.spawns.find(p=>p.side===i&&p.type==='leader'))){
      for(const k of ['capitals','projects','heritage'])if(e[k])e[k][i]=null
    }
  }
  if(v.fog){
    v.nextId=1+v.units.reduce((n,u)=>Math.max(n,u.id),0)
    if(v.taken)v.taken=v.taken.filter(i=>known(map.loot[i]))
    if(!known(map.treasure))v.opened=false
    const {plots,villages,sources}=map.economy
    v.villages={...v.villages}
    for(const p of villages)if(!known(p))delete v.villages[M.villageKey(p)]
    if(e.forts){
      e.forts={...e.forts}
      for(const p of [...villages,...plots,...sources])if(!known(p))delete e.forts[M.villageKey(p)]
    }
    if(e.caches)e.caches=e.caches.filter(known)
    if(e.owners)e.owners=e.owners.map((side,i)=>side>0&&!known(sources[i])?-1:side)
    if(e.sites)e.sites=e.sites.map((b,i)=>b?.side&&!known(plots[i])?null:b)
  }
  return v
}

function protect(M,start){
  function decide(live,call){
    const v=live.ffaId?live:localView(M,live)
    const mask=observer(M)
    // Only the engine's legal menu uses the actual current board.
    try{return mask.run(live,()=>call(v))}
    finally{mask.close()}
  }
  return live=>{
    const driver=decide(live,start)
    return {next(v=live){return decide(v,view=>driver.next(view))}}
  }
}

function once(body,token,replacement){
  assert.equal(body.split(token).length,2)
  return body.replace(token,()=>replacement)
}
export function fortKernel(){
  // Expose the same synchronous run() used inside wrap(). Browser autoplay
  // has an expedition config with no FFA identifier. The v7 gate in the
  // inherited page limits this path to supported single-surface games.
  const host=once(clean(installDelta.toString()),'||!live.ffaId','||!live.config')
  const mask=once(clean(observer.toString()),'{wrap:host.wrap,','{run:host.run,wrap:host.wrap,')
  const base=once(confirmedKernel(),'const startSentry=','const startFort=')
  const result=['const startSentry=(()=>{',host,mask,clean(localView.toString()),clean(protect.toString()),base,
    'return (M,ctx,spec,record)=>protect(M,startFort(M,ctx,spec,record))','})()'].join('\n')
  assert.doesNotMatch(result,/<\/script|\b(import|export|require|process|workerData|document|fetch|WebSocket|checkpoint|replay|winner)\b|\.(?:rng|seed)\b/)
  return result
}
export function pack(verify=false){
  const prior=training('raider+keep'),weights={...prior.weights,attack:'confirmed'},body=fortKernel()
  assert.deepEqual([prior.source.last,prior.source.split,fort.attack.blind,fort.guard.anchor],[63,'search',0,true])
  const {html,hash}=render(weights,body),js=standalone(weights,body),data=JSON.stringify(weights)+'\n'
  const receipt={revision,name:'fort',hash,file,source:prior.source,parent:pinned,fort,
    mask:'cairn-public.observer per decision, including checked base and Shared fallback',
    weights:digest(weights),kernel:checksum(body),parameters:checksum(data),html:checksum(html),
    pageBytes:Buffer.byteLength(html),js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'cairn.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {name:'fort',key,folder,receipt,weights}
}
if(import.meta.main)console.log(pack(process.argv.includes('--verify')).folder)
