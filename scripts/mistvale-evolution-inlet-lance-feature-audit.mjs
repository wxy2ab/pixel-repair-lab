// Read-only SEARCH feature audit. The caller provides opening views only.
// All transforms are checked against the actual policy vectors before use.
import assert from 'node:assert/strict'
import {features} from './mistvale-evolution-inlet-lance-pair-policy.mjs'
import {input,arms} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {predict} from './mistvale-evolution-inlet-shoal-value.mjs'

// Each entry is [raw board field, offset, divisor]. The two area features
// use their actual per-board denominator. Indices are zero based.
const field=[
  ['nearMeet',4,5],['nearHome',20,18],['contactCover',30,40],
  ['terrain_nearCover',6,8],['terrain_goodMeeting',0,12],['terrain_flanks',0,10],
  ['unknown',0,'area'],['water',0,'area'],['bridgePath',0,30],['villagePath',0,10],
  ['shop_income',0,10],['shop_heroLack',0,40],['shop_heroOpen',0,4],
  ['shop_shooters',2,3],['shop_support',0,3],['shop_flying',0,3],['shop_cheap',0,14],
  ['army_healing',0,12],['army_front',0,6],['army_ranged',0,6],['army_shielded',0,5],
  ['army_quick',0,5],['army_gear',0,6],['army_bonus',0,12],['army_penalty',0,10],
  ['matrix_leaderHeal',0,5],['matrix_buffs',0,8],['matrix_debuffs',0,8],
  ['matrix_ownGround',0,16],['enemy_n',0,10],['threatDamage',0,25],['eta',0,10]
]
const shared=[
  ['nearMeet',4,4],['terrain_nearCover',6,8],['matrix_ownGround',10,12],
  ['matrix_buffs',0,8],['matrix_debuffs',0,6],['matrix_danger',0,20],
  ['matrix_favorable',0,8],['shop_heroLack',0,50],['shop_income',0,15],
  ['shop_shooters',2,3],['army_shielded',0,5],['army_healing',0,10]
]
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
const square=(a,b)=>(a-b)**2
const count=(a,f)=>a.filter(f).length
const percent=(n,d)=>d?100*n/d:0
const clip=x=>Math.max(-1,Math.min(1,x))
const freq=a=>Array.from(Map.groupBy(a,t=>t),([value,v])=>[value,v.length])

export function profile(a){
  assert.ok(a.length&&a.every(Number.isFinite),'Expected nonempty finite numeric series')
  const sorted=a.toSorted((a,b)=>a-b),n=a.length,hist=freq(sorted)
  const q=p=>sorted[Math.floor((n-1)*p)],mu=hist.length===1?sorted[0]:mean(a)
  const mode=hist.reduce((a,b)=>a[1]>=b[1]?a:b)
  return {n,min:q(0),p05:q(.05),p25:q(.25),p50:q(.5),p75:q(.75),p95:q(.95),max:q(1),
    mean:mu,sd:Math.sqrt(mean(a.map(v=>square(v,mu)))),unique:hist.length,zero:count(a,x=>x===0),
    mode:mode[0],modeSeats:mode[1],...(hist.length<=32?{hist}:{})}
}

// A boundary value is only clipped when it strictly exceeded the bound.
// Distinct pairs lost counts collisions, not harmless changes of scale.
export function clipping(before,after){
  assert.equal(before.length,after.length)
  for(const [j,v] of before.entries()){
    assert.ok(Number.isFinite(v)&&after[j]===clip(v),'Policy projection mismatch at row '+j)
  }
  const low=count(before,v=>v< -1),high=count(before,v=>v>1)
  const equalPairs=v=>freq(v).reduce((s,[,n])=>s+n*(n-1)/2,0)
  const prior=equalPairs(before),distinguishable=before.length*(before.length-1)/2-prior
  const lost=equalPairs(after)-prior
  return {low,high,n:low+high,percent:percent(low+high,before.length),
    boundary:count(after,v=>Math.abs(v)===1),distinguishable,lost,lostPercent:percent(lost,distinguishable)}
}

// Weighted centered feature energy is the single-coordinate information
// term of ridge, before accounting for correlation with other inputs.
export function energy(values,w){
  assert.ok(values.length===w.length&&w.length&&w.every(t=>Number.isFinite(t)&&t>0))
  const total=w.reduce((a,b)=>a+b,0),center=values.reduce((s,v,i)=>s+v*w[i],0)/total
  return values.every(v=>v===values[0])?0:values.reduce((s,v,i)=>s+w[i]*square(v,center),0)
}

function describe(rows,key){
  const data=rows.map(t=>t.x[key])
  const races=Array.from(Map.groupBy(rows,t=>t.c.race).values(),ts=>profile(ts.map(t=>t.x[key])))
  return {...profile(data),variableRaces:count(races,t=>t.unique>1),
    withinRaceSd:Math.sqrt(races.reduce((s,t)=>s+t.n*t.sd**2,0)/rows.length)}
}
function projection(rows,spec,start,get,w){
  return Object.fromEntries(spec.map(([key,offset,divisor],j)=>{
    const index=start+j
    const before=rows.map(({x})=>(x[key]-offset)/(divisor==='area'?x.width*x.height:divisor))
    const after=rows.map(r=>get(r)[index])
    return [key,{index,offset,divisor,pre:profile(before),output:profile(after),
      clipping:clipping(before,after),energy:energy(after,w)}]
  }))
}

// Check whether clipping loses distinctions that remain after conditioning
// on related public inputs. This is still a per-field test, not evidence of
// collisions between entire model vectors or of a drop in win rate.
export function residual(rows,key,group,encoded){
  let seats=0,groups=0,distinguishable=0,lost=0
  for(const part of Map.groupBy(rows,group).values()){
    const raw=part.map(t=>t.x[key]),actual=part.map(encoded)
    if(new Set(raw).size===1)continue
    const pairs=v=>freq(v).reduce((s,[,n])=>s+n*(n-1)/2,0)
    const prev=pairs(raw),next=pairs(actual)
    distinguishable+=raw.length*(raw.length-1)/2-prev
    lost+=next-prev
    if(next>prev){groups++;seats+=part.length}
  }
  return {groups,seats,distinguishable,lost,lostPercent:percent(lost,distinguishable)}
}

export function analyze(model,views){
  const keys=Object.keys(views[0].x).sort()
  const gaps={win:{before:[],after:[]},timeout:{before:[],after:[]}}
  const rows=views.map(view=>{
    const {c,x,incumbent}=view
    assert.deepEqual(Object.keys(x).sort(),keys)
    const {field:pair,rules}=features(view),{vector}=input(model,c,x,incumbent)
    assert.deepEqual([rules.length,pair.length,vector.base.length],[22,54,31])
    assert.deepEqual(pair.slice(0,22),rules)
    const scores={base:{win:0,timeout:0},...Object.fromEntries(predict(model,c,x).map(t=>[t.arm,t]))}
    for(const a of arms){
      assert.deepEqual(vector[a].slice(0,28),vector.base.slice(0,28))
      if(a===incumbent)continue
      for(const [key,j] of [['win',29],['timeout',30]]){
        gaps[key].before.push(4*(scores[a][key]-scores[incumbent][key]))
        gaps[key].after.push(vector[a][j])
      }
    }
    return {c,x,pair,market:vector.base}
  })
  const raw=Object.fromEntries(keys.map(k=>[k,describe(rows,k)]))
  const pair=projection(rows,field,22,t=>t.pair,rows.map(t=>3/t.c.n))
  const market=projection(rows,shared,11,t=>t.market,rows.map(()=>.12))
  const marketScene=projection(rows.map(t=>({...t,x:t.c})),[
    ['rich',2,2.5],['build',0,3],['trade',0,3],['train',0,3]
  ],7,t=>t.market,rows.map(()=>.12))
  const conditional={
    bonusGivenRaceAndBuffs:residual(rows,'army_bonus',t=>[t.c.race,t.x.matrix_buffs].join('/'),t=>t.pair[pair.army_bonus.index]),
    coverGivenRaceAndFog:residual(rows,'terrain_nearCover',t=>[t.c.race,t.c.fog].join('/'),t=>t.pair[pair.terrain_nearCover.index]),
    groundGivenRaceAndCover:residual(rows,'matrix_ownGround',t=>[t.c.race,t.x.terrain_nearCover].join('/'),t=>t.pair[pair.matrix_ownGround.index]),
    enemyGivenPlayersAndFog:residual(rows,'enemy_n',t=>[t.c.n,t.c.fog].join('/'),t=>t.pair[pair.enemy_n.index])
  }
  const estimates=Object.fromEntries(Object.entries(gaps).map(([k,{before,after}])=>
    [k,{pre:profile(before),output:profile(after),clipping:clipping(before,after)}]))
  const fog=Object.fromEntries(Array.from(Map.groupBy(rows,t=>t.c.fog),([k,ts])=>
    [k,Object.fromEntries(['contactCover','terrain_nearCover','matrix_ownGround','enemy_n'].map(key=>
      [key,profile(ts.map(t=>t.x[key]))]))]))
  return {seats:rows.length,raw,pair,market,marketScene,estimates,fog,conditional}
}

// Deliberately stop the generator before requesting the next batch.
export function trainingPages(source){
  const pages=[],views=[],maps=new Set()
  for(const {tag,group,pairs} of source){
    assert.deepEqual([tag,group,pairs.length],['grid-'+(184+pages.length),'train',72])
    pages.push(tag)
    for(const {view,terrain} of pairs){
      assert.ok(view.c.slots>0)
      views.push(view)
      maps.add(terrain)
    }
    if(tag==='grid-200')break
  }
  assert.deepEqual([pages.length,maps.size,views.length],[17,408,1224])
  return {pages,views,maps:maps.size}
}
export async function audit(){
  const {history}=await import('./mistvale-evolution-inlet-lance-pair-data.mjs')
  const {freeze}=await import('./mistvale-evolution-inlet-lance-routing-study.mjs')
  const {pages,views,maps}=trainingPages(history(9))
  return {pages,maps,...analyze(freeze().model,views)}
}

if(import.meta.main){
  const data=await audit()
  if(process.argv.includes('--json'))console.log(JSON.stringify(data))
  else{
    console.log('SEARCH grid 184–200',data.maps,'maps',data.seats,'seats')
    for(const kind of ['pair','market']){
      const table=Object.entries(data[kind]).map(([key,t])=>{
        const r=data.raw[key],p=t.output
        return {index:t.index,key,min:r.min,p50:r.p50,p95:r.p95,max:r.max,raw:r.unique,
          active:p.unique,sd:+p.sd.toFixed(5),clipped:t.clipping.n,
          clippedPct:+t.clipping.percent.toFixed(2),lostPairPct:+t.clipping.lostPercent.toFixed(2)}
      })
      console.log(kind)
      console.table(table)
    }
  }
}
