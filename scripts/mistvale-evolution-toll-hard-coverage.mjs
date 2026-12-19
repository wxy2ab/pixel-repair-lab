// Historical *membership* audit only. It reuses sealed older receipts.
// It does not simulate the original 1024 games or grant a new score.
import assert from 'node:assert/strict'
import {relative,join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {dir as base} from './mistvale-evolution-race-recover.mjs'
import {cutoff} from './mistvale-evolution-duel-book.mjs'
import {dir as follow} from './mistvale-evolution-duel-pursuit.mjs'
import {dir as contact} from './mistvale-evolution-contact-expand.mjs'
import {home as rendez} from './mistvale-evolution-rendezvous-play.mjs'
import {dir as learning} from './mistvale-evolution-observe-search.mjs'
import {home as forks} from './mistvale-evolution-fork-panel.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {previous,home} from './mistvale-evolution-toll-hard-games.mjs'
import {recovery} from './mistvale-evolution-toll-hard-review.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

export function ledger(ids){
 const entries=[],pending=new Set(ids)
 assert.equal(pending.size,ids.length)
 function append(name,solved,remaining,count){
   const unique=new Set(solved)
   assert.equal(unique.size,solved.length)
   for(const id of solved)assert.ok(pending.delete(id),'Unknown or repeated assignment '+id)
   assert.deepEqual([...pending],remaining)
   assert.equal(ids.length-pending.size,count)
   entries.push({name,solved,added:solved.length,count})
 }
 return {entries,append}
}
export function coverage(verify=false){
 const sources={},readAt=(name,file,hash)=>{
   const state=read(file),stamp=digest(state)
   if(hash)assert.equal(hash,stamp)
   sources[name]={path:relative(root,file).replaceAll('\\','/'),stamp}
   return state
 }
 const target='8ab1552c6b4a1441e0ea30ddb8a3f1be7f9fa3b6faa2b14594184a9a56829789'
 const directory=join(learning,'rescue','44ad8209edaa270e23c0ebfec971b423df08e3e4a46838217a4833d3dd5f4072')
 const observe=readAt('observe',join(directory,'history',target+'.json'),target)
 const fork=readAt('fork',join(forks,'progress/history',observe.baseline+'.json'),observe.baseline)
 const folder=join(forks,'../portfolio/continuation')
 const two=readAt('second',join(folder,'round-2.json'),fork.baseline)
 const one=readAt('first',join(folder,'round-1.json'),two.parent)
 const config=readAt('config',join(folder,'config.json'),one.parent)
 const inventory=readAt('inventory',join(forks,'../branch/inventory/history',config.key+'.json'),config.key)
 const ids=inventory.games.map(g=>g.id)
 assert.equal(ids.length,1024)
 assert.deepEqual(inventory.total,config.total)
 assert.equal(inventory.total.pending,0)
 const {entries,append}=ledger(ids)
 append('inventory',inventory.games.filter(t=>t.solvedBy).map(t=>t.id),inventory.remaining,inventory.total.won)
 const closed=new Set([...one.trials,...two.trials].filter(t=>t.win).map(t=>t.id))
 append('portfolio',inventory.remaining.filter(t=>closed.has(t)),two.unresolved,two.summary.won)
 append('fork',Object.keys(fork.solved),fork.remaining,fork.summary.won)
 const won=t=>{assert.equal(t.result.win,true);return t.id}
 append('observe',observe.extra.map(won),observe.remaining,observe.won)
 const race=readAt('race',join(base,'history',cutoff+'.json'),cutoff)
 append('horizon and race',race.library.map(won),race.remaining,race.stats.won)
 const pursuit=readAt('pursuit',join(follow,'summary.json'))
 assert.deepEqual(pursuit.library.map(won),pursuit.newWins)
 append('pursuit',pursuit.newWins,pursuit.remaining,pursuit.stats.won)
 const state=readAt('contact',join(contact,'pass-2','summary.json'))
 const ar=readAt('contactRows',join(contact,'pass-2','rows.json'),state.hash)
 assert.deepEqual(ar.map(t=>t.id),pursuit.remaining)
 append('contact',ar.filter(t=>t.history[t.best].result.win).map(t=>t.id),state.remaining,state.stats.total)
 const key='292137ed13f29dffefed5dbf86149c2115eb126061b1a694836feedb66d9be49'
 const {key:tag,...result}=readAt('rendezvous',join(rendez,'recovery',key,'summary.json'))
 assert.equal(tag,key);assert.equal(digest(result),key)
 assert.deepEqual(result.ids,state.remaining)
 append('rendezvous',result.winners.map(won),result.remaining,1024-result.remaining.length)
 const prior=load(previous),current=load(recovery)
 assert.deepEqual(prior.ids,result.remaining)
 assert.deepEqual(current.ids,result.remaining)
 assert.equal(current.previous,previous)
 assert.deepEqual(current.best.filter(t=>!current.added.includes(t.id)),prior.best)
 append('through previous',prior.best.map(won),prior.remaining,prior.training.after)
 append('toll',current.best.filter(t=>current.added.includes(t.id)).map(won),current.remaining,current.training.after)
 const audit={previous,recovery,total:ids.length,ids:digest(ids),sources,entries}
 write(join(home,'recovery',recovery),'coverage',audit,verify)
 return entries.map(t=>[t.name,t.added,t.count])
}
if(import.meta.main)console.log(coverage(parseArgs({options:{verify:{type:'boolean'}}}).values.verify))
