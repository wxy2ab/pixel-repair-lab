// Read-only, retrospective SEARCH comparison. No engine, future panel,
// all-page fit or new game is loaded. Refit each mask only through page 202.
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {digest,get,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {train,assess,heads} from './mistvale-evolution-inlet-rival-learn.mjs'
import {best,predict} from './mistvale-evolution-inlet-rival-model.mjs'

const data=join(home,'rival-data/72940b6a657525f8f09318c3f636059cbd6ad92f05d929bee02215ff653226ff')
const fit=join(home,'rival-fit/5735deaecfaccc64be730f3465f14851c41c1395de461dd0471926ae6d23f5d3')
const eq=assert.deepEqual
const sum=a=>a.reduce((s,x)=>s+x,0)
const round=t=>+t.toFixed(6)
const masks={full:[],noTurn:[24,25],noRank:[17,18,44],neither:[17,18,24,25,44],
  noRelative:[24],noActed:[25]}
const methods=[...Object.keys(masks),'seat','original','distance','distanceTieMean']
const draws=10000,seed=917407
function load(){
  const src=get(data,'plan'),plan=get(fit,'plan'),seal=get(fit,'summary')
  eq([src.split,src.revision,src.first,src.fitThrough,src.last],['search',basename(data),184,202,210])
  eq([plan.split,plan.revision,plan.penalty,plan.source,seal.plan],['search',basename(fit),3,digest(src),digest(plan)])
  const initial=get(fit,'initial'),report=get(fit,'report')
  eq([digest(initial),digest(report)],[seal.initial,seal.report])
  const past=[],later=[],ids=new Set(),terrains=new Set()
  let chain=digest(src)
  for(let index=src.first;index<=src.last;index++){
    const page=get(data,'page-'+index)
    eq([page.index,page.chain,page.maps.length],[index,chain,36])
    for(const m of page.maps){
      assert.ok(!ids.has(m.i)&&!terrains.has(m.terrain))
      ids.add(m.i);terrains.add(m.terrain)
      eq(m.rows.length,m.n)
      for(const r of m.rows){
        eq(new Set(r.choices.map(t=>t.side)).size,r.choices.length)
        for(const [i,{side,x}] of r.choices.entries()){
          assert.ok(side>0&&side<m.n&&x.every(Number.isFinite))
          eq([x.length,x[17],x[18],x[24],x[25],x[44]],
            [45,+(i===0),i/2,+((side-1)/(m.n-1)).toFixed(5),+((r.seat+side)%m.n<r.seat),+(!!x[6]&&i===0)])
        }
      }
      const group=index<=src.fitThrough?past:later
      group.push({...m,index})
    }
    chain=digest(page)
  }
  eq([get(data,'summary'),seal.source,past.length,later.length],[{total:2916,chain},chain,684,288])
  return {past,later,plan,initial,report,seal}
}
function mask(maps,omit){
  if(!omit.length)return maps
  return maps.map(m=>({...m,rows:m.rows.map(r=>({...r,choices:r.choices.map(t=>{
    const x=t.x.slice()
    for(const j of omit)x[j]=0
    return {...t,x}
  })}))}))
}
function modelsFor(past,penalty,initial){
  const full=train(past,penalty)
  eq(full,initial)
  const models={full}
  for(const [name,omit] of Object.entries(masks))if(omit.length){
    models[name]=train(mask(past,omit),penalty)
    for(const h of heads)assert.ok(omit.every(i=>models[name][h][i]===0))
  }
  return models
}
function check(model,maps,report){
  const multi=maps.filter(m=>m.n>2)
  const subsets={all:maps,multi,open:multi.filter(m=>m.rule==='leaders'&&!m.limited),
    clear:multi.filter(m=>m.fog==='off'),fog:multi.filter(m=>m.fog!=='off')}
  for(const [key,part] of Object.entries(subsets))eq(assess(model,part),report[key])
  return multi
}
function scoreMap(m,models,head){
  const hits=Object.fromEntries(methods.map(k=>[k,0]))
  const ties=Object.fromEntries(Object.keys(models).map(k=>[k,{rows:0,expected:0}]))
  const pair={both:0,fullOnly:0,seatOnly:0,wrong:0}
  let events=0,distanceTies=0,noneOnEvent=0,unconditionalHits=0,noEvent=0,noEventOK=0
  for(const r of m.rows){
    const c=r.choices,y=r[head]
    if(c.length<2||y===-2)continue
    const full=predict(models.full[head],c),k=best(full.p),abstain=full.p[k]<=full.none
    if(y===-1){noEvent++;noEventOK+=+abstain;continue}
    events++
    noneOnEvent+=+abstain
    unconditionalHits+=+(!abstain&&k===y)
    const seat=best(c.map(t=>-((r.seat+t.side)%m.n)))
    const d=c.map(t=>t.x[20]),nearest=Math.min(...d),tied=d.filter(x=>x===nearest).length
    distanceTies+=+(tied>1)
    hits.original+=+(y===0)
    hits.seat+=+(y===seat)
    hits.distance+=+(d.indexOf(nearest)===y)
    hits.distanceTieMean+=+(d[y]===nearest)/tied
    pair[k===y?seat===y?'both':'fullOnly':seat===y?'seatOnly':'wrong']++
    for(const [name,model] of Object.entries(models)){
      // The masked columns have exactly zero fitted weights in both heads.
      const p=name==='full'?full.p:predict(model[head],c).p
      const a=best(p),n=p.filter(x=>x===p[a]).length
      hits[name]+=+(a===y)
      ties[name].rows+=+(n>1)
      ties[name].expected+=+(p[y]===p[a])/n
    }
  }
  return {index:m.index,n:m.n,open:!m.limited&&m.rule==='leaders',clear:m.fog==='off',
    events,hits,ties,pair,distanceTies,noneOnEvent,unconditionalHits,noEvent,noEventOK}
}
// Same sampled map indices for every method. Preserve page and player
// composition, retaining zero-event maps and all seats in each sampled map.
function bootstrap(rows){
  let state=seed
  function random(){
    state^=state<<13;state^=state>>>17;state^=state<<5
    return (state>>>0)/4294967296
  }
  const groups=[...Map.groupBy(rows,t=>t.index+'/'+t.n).values()]
    .map(g=>g.map(t=>[t.events,...methods.map(k=>t.hits[k])]))
  const samples=methods.map(()=>new Float64Array(draws)),totals=new Float64Array(methods.length+1)
  for(let r=0;r<draws;r++){
    totals.fill(0)
    for(const group of groups)for(let i=0;i<group.length;i++){
      const t=group[Math.floor(random()*group.length)]
      for(let j=0;j<t.length;j++)totals[j]+=t[j]
    }
    assert.ok(totals[0]>0)
    for(let j=0;j<samples.length;j++)samples[j][r]=totals[j+1]/totals[0]
  }
  const limits=x=>{
    x.sort()
    return [round(x[Math.floor(.025*x.length)]),round(x[Math.ceil(.975*x.length)-1])]
  }
  const full=samples[methods.indexOf('full')],seat=samples[methods.indexOf('seat')]
  return Object.fromEntries(methods.map((k,i)=>{
    const z=samples[i]
    return [k,{rateCI:limits(z.slice()),minusSeatCI:limits(z.map((v,j)=>v-seat[j])),
      fullMinusThisCI:limits(z.map((v,j)=>full[j]-v))}]
  }))
}
function block(rows,intervals=false){
  const events=sum(rows.map(t=>t.events)),positive=rows.filter(t=>t.events)
  const maps=rows.length,eventMaps=positive.length
  const total=fn=>round(sum(rows.map(fn)))
  const pair=Object.fromEntries(Object.keys(rows[0].pair).map(k=>[k,total(t=>t.pair[k])]))
  const bands=intervals?bootstrap(rows):{}
  const results=Object.fromEntries(methods.map(k=>{
    const hits=total(t=>t.hits[k])
    return [k,{hits,rate:round(hits/events),...bands[k]}]
  }))
  const ties=Object.fromEntries(Object.keys(masks).map(k=>[k,{
    rows:total(t=>t.ties[k].rows),expected:total(t=>t.ties[k].expected)}]))
  const macro=key=>round(sum(positive.map(t=>t.hits[key]/t.events))/eventMaps)
  return {maps,eventMaps,events,pair,results,macro:{full:macro('full'),seat:macro('seat')},ties,
    distanceTies:total(t=>t.distanceTies),noneOnEvent:total(t=>t.noneOnEvent),
    unconditionalHits:total(t=>t.unconditionalHits),noEvent:total(t=>t.noEvent),noEventOK:total(t=>t.noEventOK)}
}
export function ablate(){
  const {past,later,initial,plan,report,seal}=load()
  const models=modelsFor(past,plan.penalty,initial),multi=check(models.full,later,report)
  const results={}
  for(const head of heads){
    const rows=multi.map(m=>scoreMap(m,models,head))
    const all=block(rows,true),z=report.multi[head]
    eq([all.events,all.results.full.hits,all.results.original.hits,all.noEvent+all.events,
      all.noEventOK+all.unconditionalHits],[z.events,z.predicted,z.rank0,z.opportunities,z.correct])
    const groups={three:t=>t.n===3,four:t=>t.n===4,open:t=>t.open,other:t=>!t.open,
      clear:t=>t.clear,fog:t=>!t.clear}
    const parts=Object.fromEntries(Object.entries(groups).map(([k,fn])=>{
      const z=block(rows.filter(fn),k!=='other')
      const subset=Object.fromEntries(['full','seat','noTurn','noRank','neither','original','distance'].map(name=>
        [name,z.results[name].hits]))
      return [k,{maps:z.maps,eventMaps:z.eventMaps,events:z.events,hits:subset,pair:z.pair,
        fullMinusSeatCI:z.results.full.minusSeatCI??null}]
    }))
    results[head]={all,parts,multi:Object.fromEntries(Object.keys(models).map(k=>[k,assess(models[k],multi)[head]]))}
  }
  return {split:'search',source:seal.source,initial:seal.initial,report:seal.report,penalty:plan.penalty,
    historical:{fit:[184,202],review:[203,210]},bootstrap:{draws,seed,strata:['index','n']},
    masks,results,models}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  console.log(JSON.stringify(ablate()))
}
