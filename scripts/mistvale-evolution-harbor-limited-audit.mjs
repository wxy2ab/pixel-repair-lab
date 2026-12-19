// Inspect the no-win maps after all games are sealed. Never used for sampling.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {names} from './mistvale-evolution-harbor-limited-games.mjs'
import {book} from './mistvale-evolution-harbor-limited-distribution.mjs'

const receipt='d8244ef6682fd7426c62519c6168378b61c70a44bb3f72407e9961f6db2529a7'
const groups=(xs,key,fn)=>Object.fromEntries([...Map.groupBy(xs,key)].map(([k,g])=>[k,fn(g)]))
export function breakdown(xs){
  const count=f=>xs.filter(f).length
  return {n:xs.length,win:count(t=>t.win),earlyCraft:count(t=>t.earlyCraft),
    firstCraftWhenDue:count(t=>t.firstCraftWhenDue),wind:count(t=>t.launched),
    before:count(t=>t.wound),fatal:count(t=>t.fatalBefore),
    attack:count(t=>t.out),firstKill:count(t=>t.out?.killed),launchKill:count(t=>t.converted)}
}

export function audit(){
  const {dir,key,rows,summary}=book(6)
  const folder=join(dir,'contact-'+receipt),plan=get(folder,'plan')
  const stats=get(folder,'summary'),cs=get(folder,'rows')
  assert.deepEqual([digest(plan),plan.source,plan.hash],[receipt,key,summary.hash])
  assert.deepEqual([stats.receipt,stats.hash,cs.length],[receipt,digest(cs),rows.length])
  const known=new Set(rows.filter(r=>r.results.base.win).map(r=>r.terrain))
  const trials=rows.flatMap((r,j)=>names.map(arm=>{
    const {i,seat,terrain,players}=r,{contact,launch}=cs[j]
    assert.deepEqual([i,seat,players,launch],[cs[j].i,cs[j].seat,cs[j].players,r.trials[arm].choice.q.launch])
    const {request,game,link}=packed(join(dir,arm,i+'-'+seat+'.json.gz'))
    assert.equal(link,r.trials[arm].link)
    assert.equal(link,digest([request,game]))
    const c=contact[arm]
    assert.equal(c.hash,r.results[arm].hash)
    const craft=game.data.trace.find(([k,,a])=>k===seat&&a.kind==='economy'&&a.op==='craft'&&a.type==='tailwind')
    const earlyCraft=!!craft&&craft[1]<launch,firstCraftWhenDue=craft?.[1]===launch
    assert.equal(earlyCraft,!!r.trials[arm].effect.craft)
    return {i,seat,terrain,players,arm,earlyCraft,firstCraftWhenDue,...c}
  }))
  const missing=trials.filter(t=>!known.has(t.terrain))
  return {all:breakdown(trials),missing:breakdown(missing),
    maps:groups(missing,t=>t.i,breakdown),players:groups(missing,t=>t.players,breakdown)}
}
if(import.meta.main)console.log(JSON.stringify(audit(),null,2))
