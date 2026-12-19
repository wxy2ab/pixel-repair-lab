// Retrospective only. The first incoming attack against the exposed unit
// tests the pressure estimate without using the subsequent search branch.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {attack} from './mistvale-evolution-beacon-cover-report.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
import {home as arena} from './mistvale-evolution-crossfire-trial-run.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['crossfire-review','crossfire-trial-run',
  'beacon-cover-report','rank-boards','known-forts','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const review=['7c12763852f216d04917578492ff9025480d4686d0d0b7d6f5de81ee2b72e1ce',
  'd35ee0f50a072f591fbe3a2b12fb2e866857633640cccb2f553015dd69c80ac7',
  'b51b70329fd6db450253905d3676baddca143f3cfdc7c68a2425169a4c118a7f',
  'fa20678cde20ad917a298781dac1793c2dda941be2b7c2b5b1604b47582e08a4']
const development='c1f77f12261388807ed8174f2a4df8fb8a9d46c1744f8d496648dc8c3adc160b'
function load(dir,key){
  const plan=get(dir,'plan'),rows=get(dir,'rows'),s=get(dir,'summary')
  assert.equal(key,digest(plan))
  assert.equal(s.key,key)
  assert.equal(s.hash,digest(rows))
  return {plan,rows,hash:s.hash}
}
const firing=(M,a)=>a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
export function classify(M,t,base,hunt){
  const {i,seat,players,point,results}=t
  const {round,base:rank,unit,hunt:option}=point.proposal
  const top=rank[0],target=option.attack.target
  assert.ok(rank.some(a=>a.id===target))
  const fire=s=>s.orders.filter(a=>firing(M,a)&&a.target===target).map(a=>a.id)
  const incoming=base.hits.filter(a=>a.target===unit.id)
  const first=incoming[0],side=(seat+top.side)%players
  const pos=first&&{x:first.from[0],y:first.from[1]}
  return {i,seat,players,round,offset:point.offset,unit:unit.id,target,top:top.id,side,
    sides:new Set(rank.map(a=>a.side)).size,foes:rank.length,
    fired:fire(base),reordered:fire(hunt),gone:!base.end.threat,after:!hunt.end.threat,
    pickedHit:incoming.some(a=>a.actor===target),topHit:incoming.some(a=>a.actor===top.id),
    first:first?{actor:first.actor,seat:first.seat,from:first.from,side:first.seat===side,
      exact:first.actor===top.id,listed:rank.some(a=>a.id===first.actor),
      short:rank.slice(0,3).some(a=>a.id===first.actor),
      error:M.distance(top,pos),center:M.distance(unit,pos)}:null,
    flip:results.hunt.win!==(results.base??results.staged).win}
}
export function measure(rows){
  const count=(a,f)=>a.filter(f).length
  const arrivals=rows.filter(t=>t.first)
  const multi=arrivals.filter(t=>t.sides>1)
  return {n:rows.length,attacked:arrivals.length,topGone:count(rows,t=>t.gone),
    attackedTarget:count(rows,t=>t.fired.length),topEver:count(rows,t=>t.topHit),targetEver:count(rows,t=>t.pickedHit),
    firstTop:count(arrivals,t=>t.first.exact),firstThree:count(arrivals,t=>t.first.short),
    listed:count(arrivals,t=>t.first.listed),correctSide:count(arrivals,t=>t.first.side),
    competing:multi.length,correctCompeting:count(multi,t=>t.first.side),
    withinOne:count(arrivals,t=>t.first.error<=1),centerOne:count(arrivals,t=>t.first.center<=1),
    sameCell:count(arrivals,t=>t.first.error===0),goneWhenTopPicked:count(rows,t=>t.target===t.top&&t.gone),
    pickedTop:count(rows,t=>t.target===t.top)}
}
function window(M,g,trace,t){
  const {offset,proposal:p}=t.point,target=p.hunt.attack.target
  const hp=id=>g.s.units.find(u=>u.id===id)?.hp??0
  const life=()=>({threat:hp(p.base[0].id),target:hp(target)})
  const orders=[],hits=[],history=[hp(target)]
  let end
  for(const [k,r,a] of trace.slice(offset)){
    if(end&&k===t.seat)break
    assert.deepEqual([g.side,g.s.round],[k,r])
    if(k===t.seat)orders.push(a)
    else{
      end??=life()
      if(firing(M,a)&&a.target===p.unit.id)hits.push({...attack(M,g.s,a),seat:k})
    }
    assert.ok(g.act(a))
    if(k===t.seat&&firing(M,a)&&a.target===target)history.push(hp(target))
  }
  return {end:end??life(),orders,hits,history}
}
function inspect(M,config,t,prior){
  const g=open(config),f=t.i+'-'+t.seat+'.json.gz'
  try{
    const trace=(file,link)=>{
      const o=packed(file)
      assert.equal(o.link,link)
      assert.equal(o.link,digest([o.request,o.game]))
      return o.game.data.trace
    }
    const original=trace(join(arena,'../pivot/arena',prior,'stay',f),t.original)
    const candidate=trace(join(arena,development,'games',f),t.link)
    const prefix=original.slice(0,t.point.offset)
    assert.equal(t.point.hash,digest(prefix))
    assert.deepEqual(candidate.slice(0,t.point.offset),prefix)
    for(const [,,a] of prefix)assert.ok(g.act(a))
    const snapshot=g.snapshot(),base=window(M,g,original,t)
    g.restore(snapshot)
    const hunt=window(M,g,candidate,t)
    return {...classify(M,t,base,hunt),hp:base.history,revisedHP:hunt.history,
      goneTarget:!base.end.target,goneRevised:!hunt.end.target}
  }finally{g.dispose()}
}
export function run(verify=false){
  const M=runtime(),restore=installKnownForts(M)
  try{
    const refs=review.map(key=>load(join(home,'review',key),key))
    const dev=load(join(arena,development),development)
    const plan={revision,review,development,hashes:[...refs,dev].map(d=>d.hash)}
    const key=digest(plan),dir=join(home,'zone',key)
    write(dir,'plan',plan,verify)
    const train=refs.flatMap(d=>d.rows.filter(t=>t.hits.hunt).map(t=>classify(M,t,t.hits.base,t.hits.hunt)))
    const sets=new Map()
    const panel=dev.rows.flatMap((t,j)=>{
      if(!t.point?.proposal.hunt)return []
      const task=dev.plan.tasks[j]
      if(!sets.has(task.index))sets.set(task.index,boards(task.index,{worker:true}))
      const proof=sets.get(task.index).load(task)
      assert.deepEqual([proof.row.split,task.i,task.seat,task.terrain],['dev',t.i,t.seat,t.terrain])
      return [inspect(M,proof.row.config,t,dev.plan.prior)]
    })
    const flip=panel.filter(t=>t.flip),rows={train,panel}
    const summary={key,hash:digest(rows),train:measure(train),dev:measure(panel),flips:measure(flip),
      gone:flip.filter(t=>t.goneTarget).length,revised:flip.filter(t=>t.goneRevised).length}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
