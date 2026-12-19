import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {gap,zones} from './mistvale-evolution-rendezvous-zones.mjs'

const revision=version([import.meta.url,...['zones','outcomes','labels'].map(t=>'mistvale-evolution-rendezvous-'+t+'.mjs')])
export const dir=join(home,'fit',revision)

export function errors(p,a,seat,players){
  const own=gap(p.own,a.own),foe=gap(p.foe,a.foe)
  const correct=(p.side+seat)%players===a.other
  const max=Math.max(own,foe)
  return {correct,max,own,foe,hit:correct&&max<=3}
}
export function samples(data,labeled){
  const clock=[],contacts=[],locations=[]
  for(const [j,r] of data.rows.entries()){
    const row=labeled.set[j]
    assert.equal(row.id,r.id)
    const history=[]
    for(const [k,t] of row.decisions.entries()){
      const {offset,observation:s}=r.frames[k]
      assert.deepEqual([offset,s.round],[t.offset,t.round])
      history.push(s)
      if(history.length>3)history.shift()
      const design=zones(history),a=t.actual
      assert.ok(design)
      const key=r.terrain
      clock.push({key,x:design.context,y:[+!!a]})
      if(!a)continue
      contacts.push({key,x:design.context,y:[a.step,+a.initiated]})
      for(const p of design.plans){
        const {correct,max,hit}=errors(p,a,r.seat,s.players)
        locations.push({key,x:p.x,y:[+hit,correct?Math.exp(-max/5):0]})
      }
    }
  }
  return {clock,contacts,locations}
}

// Extremely randomized regression trees. Each tree samples whole maps,
// never individual seat/turn rows. Splits optimize primary squared error.
// Secondary outputs are leaf averages on the very same examples.
export function fit(items,{trees=64,leaf=18,depth=10,draws=26,seed=82}={}){
  assert.ok(items.length&&items[0].x.length)
  const n=items[0].x.length,d=items[0].y.length
  assert.ok(d>=1&&d<=3)
  const maps=new Map(),mean=Array(d).fill(0)
  for(const t of items){
    assert.ok(t.x.length===n&&t.y.length===d&&t.x.every(Number.isFinite)&&t.y.every(Number.isFinite))
    if(!maps.has(t.key))maps.set(t.key,[])
    maps.get(t.key).push(t)
    for(let k=0;k<d;k++)mean[k]+=t.y[k]/items.length
  }
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  function build(set,h){
    const sum=Array(d).fill(0)
    for(const t of set)for(let k=0;k<d;k++)sum[k]+=t.y[k]
    const avg=sum[0]/set.length
    let top=1e-8,index=-1,value=0
    if(set.length>=leaf*2&&h<depth&&avg>0){
      for(let j=0;j<draws;j++){
        const col=Math.floor(random()*n)
        const sample=()=>set[Math.floor(random()*set.length)].x[col]
        const a=sample(),b=sample()
        const cut=a===b?a:a+(b-a)*random()
        let left=0,total=0
        for(const {x,y} of set)if(x[col]<=cut){left++;total+=y[0]}
        const right=set.length-left
        if(left<leaf||right<leaf)continue
        const gain=(total-avg*left)**2*set.length/(left*right)
        if(gain>top){top=gain;index=col;value=cut}
      }
    }
    if(index<0)return sum.map(v=>v/set.length)
    const left=[],right=[]
    for(const t of set)(t.x[index]<=value?left:right).push(t)
    return [index,value,build(left,h+1),build(right,h+1)]
  }
  const out=[]
  for(let i=0;i<trees;i++){
    const set=[]
    for(const rows of maps.values())if(random()<.78)set.push(...rows)
    out.push(build(set.length?set:items,0))
  }
  return {n,mean,trees:out}
}
export function train(verify=false){
  const release=verify?()=>{}:lock(dir)
  try{
    const data=frames('train'),targets=outcomes(data)
    const {clock,contacts,locations}=samples(data,targets)
    const terrains=[...new Set(data.rows.map(t=>t.terrain))]
    assert.equal(terrains.length,108)
    const plan={revision,targets:targets.seal,terrains,source:data.seal,
      clock:clock.length,contacts:contacts.length,locations:locations.length}
    write(dir,'plan',plan,verify)
    const model={clock:fit(clock,{seed:505,leaf:20}),when:fit(contacts,{seed:506,leaf:22}),
      locations:fit(locations,{seed:507,leaf:34,trees:84,depth:12,draws:32})}
    write(dir,'model',model,verify)
    const seal={plan:digest(plan),model:digest(model)}
    write(dir,'seal',seal,verify)
    console.log(JSON.stringify({dir,clock:plan.clock,contacts:plan.contacts,locations:plan.locations,...seal}))
  }finally{release()}
}
export function frozen(){
  const plan=read(join(dir,'plan.json')),model=read(join(dir,'model.json')),seal=read(join(dir,'seal.json'))
  assert.equal(plan.revision,revision)
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model)})
  return {plan,model,seal}
}
if(import.meta.main)train(process.argv.includes('--verify'))
