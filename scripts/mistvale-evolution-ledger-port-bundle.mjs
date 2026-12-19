// The classic script only needs a public offer to score an action. Optional
// offer/hold helpers use the host's actual engine on its current visible view.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'
import {Script} from 'node:vm'
import {createHash} from 'node:crypto'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book} from './mistvale-evolution-ledger-cycle.mjs'
import {portable} from './mistvale-evolution-ledger-learn.mjs'
import {ledgerVector,rate,advise,select} from './mistvale-evolution-ledger-policy.mjs'
export const home=join(root,'training/mistvale/evolution/ledger-port')
export const batch='b22521fa0c7feee53d3cff46311308bffc7e0d00bcbff448eea4214dad884443'
export const weights='851cdc86a1f69f084d2551c23136fe34ee77abd66c2859de030e3586f45e0315'
const revision=version([import.meta.url,...['ledger-cycle','ledger-policy','ledger-play','ledger-learn']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])
export const checksum=s=>createHash('sha256').update(s).digest('hex')
export const clean=s=>s.replaceAll('\r\n','\n')
export function validate(player){
 assert.deepEqual(Object.keys(player).sort(),['draft','save','supply'])
 for(const row of Object.values(player)){
   assert.deepEqual(Object.keys(row).sort(),['minimum','w'])
   assert.ok(Number.isFinite(row.minimum)&&row.minimum>0)
   assert.ok(Array.isArray(row.w)&&row.w.length===41&&Array.from(row.w).every(Number.isFinite))
 }
 return player
}
export function model(){
 const c=book(35)
 assert.equal(c.key,batch)
 assert.equal(c.summary.player,weights)
 assert.deepEqual(c.player,portable(c.model))
 assert.equal(digest(c.player),weights)
 return validate(c.player)
}
// Every field sent to the policy-only test is explicit. A full proposal
// can also be passed to the public API without copying any unrelated keys.
export function project(p){
 if(!p)return null
 function numbers(t,keys){
   const out={}
   for(const k of keys){
     if(!Number.isFinite(t[k]))throw Error('Invalid public number '+k)
     out[k]=t[k]
   }
   return out
 }
 const board=numbers(p.board,['cap','players','round','army','heroes','ranged','guards','healers',
    'ready','enemies','fronts','danger','near','hp','evade','gold','mobility','potion','points','remaining'])
 if(typeof p.board.fog!=='boolean')throw Error('Invalid public flag')
 board.fog=p.board.fog
 board.stocks=numbers(p.board.stocks,['crystal','gem'])
 const unit=t=>numbers(t,['hp','reach','heal','mp','damage'])
 const original={unit:unit(p.original.unit),cost:numbers(p.original.cost,['gold']),
    action:{kind:p.original.action.kind==='hireHero'?'hireHero':'recruit'}}
 const choices={}
 for(const k of ['draft','save','supply']){
   const q=p.choices[k]
   if(!q)continue
   const out={cost:numbers({gold:q.cost.gold??0},['gold'])}
   if(q.unit)out.unit=unit(q.unit)
   if(q.action)out.action={kind:q.action.kind==='hireHero'?'hireHero':'other',type:q.action.type==='tailwind'?'tailwind':'other'}
   choices[k]=out
 }
 return {board,original,choices}
}
export function body(integrated=false){
 const source=clean(readFileSync(new URL('./mistvale-evolution-ledger-play.mjs',import.meta.url),'utf8'))
  .replace(/^import .+$/gm,'').replace(/^export /gm,'').replace(/^ *\/\/.*$/gm,'').trim()
 const stop=source.indexOf('function ledger(')
 assert.ok(stop>0)
 const out=[...([project,ledgerVector,rate,advise,select].map(f=>clean(f.toString()))),
   integrated?source:source.slice(0,stop)].join('\n')
 assert.doesNotMatch(out,/<\/script|\b(?:require|import|export|process|workerData|fetch|module|simulate|winner|checkpoint|trainingRows|terrain|trace|replay|results|readFileSync|retry|recover|ranking|refine|losses|WebSocket|eval)\b/)
 assert.doesNotMatch(out,/\.(?:rng|seed)\b/)
 return out
}
export function render(player){
 validate(player)
 const js=["(()=>{'use strict'",body(),'const player='+JSON.stringify(player),
  'function inspect(proposal){',
  '  const p=project(proposal),vectors={}',
  '  for(const k of names)if(p?.choices[k])vectors[k]=ledgerVector(p,k)',
  '  return {...advise(player,p),vectors}',
  '}',
  'globalThis.MistvaleLedger=Object.freeze({',
  '  select:p=>select(player,project(p)),advise:p=>advise(player,project(p)),',
  '  ledgerVector:(p,k)=>ledgerVector(project(p),k),offer,hold,eligible,inspect',
  '})','})()',''].join('\n')
 new Script(js,{filename:'ledger.js'})
 return js
}
export function bundle(verify=false){
 const player=model(),text=render(player),data=JSON.stringify(player)+'\n'
 const meta={revision,cycle:batch,weights,sha256:checksum(text),bytes:Buffer.byteLength(text),
   weightBytes:Buffer.byteLength(data),dimensions:41,heads:Object.keys(player),api:'MistvaleLedger',promotion:false}
 const key=digest(meta),dir=join(home,'candidate',key)
 if(!verify)mkdirSync(dir,{recursive:true})
 store(dir,'ledger.js',text,verify)
 store(dir,'weights.json',data,verify)
 write(dir,'manifest',meta,verify)
 return {dir,key,meta,text,player}
}
if(import.meta.main){
 const {dir,meta}=bundle(process.argv.includes('--verify'))
 console.log(dir,meta.sha256,meta.bytes,meta.weightBytes)
}
