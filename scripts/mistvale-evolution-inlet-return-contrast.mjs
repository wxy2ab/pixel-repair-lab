// Compare actual commands, including actions by V13.12 after handoff.
// Trigger counts alone omit its own recruits and town investments.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const home=join(root,'training/mistvale/evolution')
const earlyKey='d25d56f151d4f0577a0cc2441073dd513bfcb97c5dedf77083f4a0dc2cec7689'
const read=(name,key)=>{
  const dir=join(home,'inlet-return-'+name,key)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),plan.split,digest(rows),summary.key],[key,'search',summary.hash,key])
  return {dir,key,plan,rows,summary}
}
const second=read('early',earlyKey),p=second.plan,first=read('field',p.parent)
assert.deepEqual([p.fieldHash,first.rows.length,second.rows.length],[first.summary.hash,16,16])
const plan={split:'search',revision:version([import.meta.url]),earlyKey,hash:second.summary.hash,
  first:p.parent,firstHash:p.fieldHash,window:[4,9]}
const key=digest(plan),dir=join(home,'inlet-return-contrast',key)
function describe({dir,key},{map,seat},ref,arm){
  const {one,link,receipt}=verified(dir,key,map,seat,arm)
  const d=one.data,t=terminal(d,seat)
  assert.deepEqual([t,link,receipt.hash,d.repairs],[ref.result,ref.link,d.hash,[]])
  const steps=d.trace.filter(([k])=>k===seat)
  const actions=steps.filter(([,r])=>r>=plan.window[0]&&r<=plan.window[1]).map(([, ,a])=>a)
  const n=(kind,ops)=>actions.filter(a=>a.kind===kind&&(!ops||ops.includes(a.op))).length
  const counts={build:n('economy',['build','upgrade','capital']),sell:n('economy',['sell']),
    recruit:n('recruit'),hero:n('hireHero'),attack:n('attack'),move:n('move')}
  const next=r=>steps.filter(([,round])=>round===r).map(([, ,a])=>a)
  return {hash:t.hash,win:t.win,timeout:t.timeout,out:d.result.outAt[seat],
    firstAttack:steps.find(([, ,a])=>a.kind==='attack')?.[1]??null,
    counts,r4:next(4),r5:next(5)}
}
const rows=p.tasks.map((t,j)=>{
  const {map,seat,old}=t,f=first.rows[j],e=second.rows[j]
  assert.deepEqual([e.i,e.seat,f.i,f.seat,e.old.field,t.field],[map.i,seat,map.i,seat,t.field,{result:f.result,link:f.link}])
  const {source,key}=old.caravan
  const dir=join(home,'inlet',source,p[source],String(map.index),key)
  const caravan=describe({dir,key},t,old.caravan,'caravan')
  const field=describe(first,t,f,f.arm),early=describe(second,t,e,e.arm)
  assert.equal(early.hash!==caravan.hash,!!e.divergence)
  return {i:map.i,seat,exit:f.exit,caravan,field,early}
})
function summary(items){
  const total=Object.fromEntries(['caravan','field','early'].map(k=>{
    const a=items.map(t=>t[k])
    const attacks=a.map(t=>t.firstAttack).filter(t=>t!==null).sort((x,y)=>x-y)
    return [k,{wins:a.filter(t=>t.win).length,atCap:a.filter(t=>t.timeout).length,
      firstAttackRounds:attacks,counts:Object.fromEntries(Object.keys(a[0].counts).map(x=>
        [x,a.reduce((n,t)=>n+t.counts[x],0)]))}]
  }))
  return {n:items.length,oneFoe:items.filter(t=>t.exit.waves===1).length,
    direct:items.filter(t=>t.exit.direct).length,matchingVariants:items.filter(t=>t.early.hash===t.field.hash).length,total}
}
const groups=Object.fromEntries([...Map.groupBy(rows,t=>t.exit.mode)].map(([k,a])=>[k,summary(a)]))
const report={key,hash:digest(rows),all:summary(rows),groups}
for(const [name,value] of Object.entries({plan,rows,summary:report}))write(dir,name,value,process.argv.includes('--verify'))
console.log(JSON.stringify(report))
