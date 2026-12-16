import assert from 'node:assert/strict'
import {M} from './mistvale-v1311-runtime.mjs'
import {panel,json,write} from './mistvale-v1311-data.mjs'
import {panel as older} from './mistvale-v1310-data.mjs'
import {mean,round,sum,choice,dataset} from './fit-mistvale-v1311.mjs'
import {rng,summary} from './mistvale-v138-maps.mjs'
import {archives} from './audit-mistvale-v1310.mjs'
import {usage,load,schedule} from './arena-mistvale-v1311.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {compare} from './strikes-mistvale-v1311.mjs'
const fields=['hit','taken','kills','lost','spent','lords']
const q=r=>M.v1311Q(r.x)
function describe(rows){
  const per=f=>round(mean(rows,f))
  const change={}
  for(const k of fields)if(rows[0]?.r.results[0][k]!==undefined){
    change[k]=per(r=>mean(r.r.results,x=>x[k])-mean(r.base.results,x=>x[k]))
  }
  // Large swings from unrelated upgrades, routing and healing can dwarf
  // an exchange. Keep the full outcome and report these diagnostics too.
  const ordered=rows.map(r=>r.raw).sort((a,b)=>a-b)
  const middle=Math.floor(rows.length/2)
  const median=rows.length?round((ordered[middle]+ordered[Math.floor((rows.length-1)/2)])/2):null
  return {casts:rows.length,raw:per(r=>r.raw),adjusted:per(r=>r.adjusted),median,
    immediate:per(r=>r.x.net),damage:per(r=>r.x.lift),saved:per(r=>r.x.saved),
    limited:per(r=>mean(r.delta,v=>Math.max(-25,Math.min(25,v)))),
    positiveNet:rows.filter(r=>r.x.net>0).length,
    total:round(sum(rows,r=>r.raw)),better:rows.filter(r=>r.raw>0).length,
    worse:rows.filter(r=>r.raw<0).length,stable:rows.filter(r=>r.delta.filter(d=>d>0).length>=7).length,
    original:per(r=>r.delta[0]),change}
}
function interval(data,rows){
  const random=rng(['turn-ci',data.length]),values=[]
  const maps=Object.groupBy(rows,r=>r.map)
  const stats=data.map(t=>{
    const list=maps[t.config.seed]??[]
    return {n:list.length,value:sum(list,r=>r.raw)}
  })
  for(let i=0;i<4000;i++){
    let n=0,v=0
    for(let j=0;j<stats.length;j++){
      const s=random.pick(stats)
      v+=s.value;n+=s.n
    }
    if(n)values.push(v/n)
  }
  if(values.length<3900)return null
  values.sort((a,b)=>a-b)
  return [.025,.975].map(p=>round(values[Math.floor(p*values.length)]))
}
// Retrospective controls get to see all opportunities, including late ones.
// They see features only, never outcomes. Match both cast counts by family.
function matched(turns,selected,metric){
  const free=new Set(turns),out=[]
  for(const kind of ['buff','debuff']){
    const n=selected.filter(r=>r.kind===kind).length
    const candidates=[]
    for(const turn of free){
      const fits=turn.slots.flat().filter(r=>r.kind===kind)
      if(fits.length)candidates.push({turn,r:fits.reduce((a,b)=>metric(a)>=metric(b)?a:b)})
    }
    // Reserve a turn for the other family if taking this one would make
    // it impossible to match both quotas.
    let reserve=candidates.length&&kind==='buff'?
      [...free].filter(t=>t.slots.flat().some(r=>r.kind==='debuff')).length-
      selected.filter(r=>r.kind==='debuff').length:Infinity
    let done=0
    for(const {turn,r} of candidates.sort((a,b)=>metric(b.r)-metric(a.r))){
      if(done===n)break
      if(kind==='buff'&&turn.slots.flat().some(r=>r.kind==='debuff')){
        if(!reserve)continue
        reserve--
      }
      out.push(r);done++;free.delete(turn)
    }
    assert.equal(done,n)
  }
  return {all:describe(out),buff:describe(out.filter(r=>r.kind==='buff')),debuff:describe(out.filter(r=>r.kind==='debuff'))}
}
export function assess(data){
  const turns=dataset(data),selected=[],examples=[]
  for(const t of turns){
    const r=choice(t,q)
    if(!r)continue
    r.map=t.map
    selected.push(r)
    examples.push({map:t.map,i:t.i,round:t.round,seat:t.seat,kind:r.kind,skill:r.cast.skill,
      cast:r.cast,attack:r.attack,x:r.x,delta:r.delta,raw:round(r.raw),q:round(q(r))})
  }
  const groups=key=>Object.fromEntries(Object.entries(Object.groupBy(selected,key)).map(([k,list])=>
    [k,{...describe(list),ci:interval(data,list)}]))
  const greedy=turns.map(t=>choice(t,r=>r.x.net)).filter(Boolean)
  return {maps:data.length,turns:turns.length,options:sum(turns,t=>t.slots.flat().length),
    all:describe(selected),ci:interval(data,selected),perTurn:round(sum(selected,r=>r.raw)/turns.length),
    byKind:groups(r=>r.kind),bySkill:groups(r=>r.cast.skill),greedy:describe(greedy),
    immediate:matched(turns,selected,r=>r.x.net),cost:matched(turns,selected,r=>r.x.surplus),examples}
}
export async function audit(){
  const files={},seen=archives(files)
  const register=(id,data)=>seen.register(id,data.map(t=>({...t,seat:t.seat??0})))
  for(const id of ['train/1','train/2','school','holdout','confirmation','head/base','transfer/base'])
    register('q-v1310/'+id,older(id).filter(t=>!id.endsWith('/base')||!t.seat))
  const result={files,inventory:seen.summary,weights:json('fit').sha}
  assert.deepEqual(M.v1311Weights,json('fit').weights)
  for(const id of ['school','train','exam','holdout']){
    const data=panel(id)
    files[id]=json(id).sha
    register('q-v1311/'+id,data)
    if(id==='exam'||id==='holdout')result[id]=assess(data)
  }
  const strikes=panel('strikes')
  files.strikes=json('strikes').sha
  result.holdout.strikes=compare(strikes)
  assert.deepEqual(result.holdout.strikes,json('strikes').metrics)
  assert.equal(result.holdout.strikes.all.turns,result.holdout.all.casts)
  const all={base:[],final:[]}
  for(const key of ['head','transfer']){
    const arms={},rows={}
    for(const arm of Object.keys(all)){
      const id=key+'/'+arm,data=panel(id),meta=json(id)
      files[id]=meta.sha
      assert.equal(meta.digest,await load(arm))
      assert.deepEqual(data.map(({config,i,seat})=>({config,i,seat})),schedule(key))
      assert.deepEqual(usage(data),meta.usage)
      rows[arm]=data
      all[arm].push(...data)
      arms[arm]={...summary(data),usage:meta.usage}
    }
    register('q-v1311/'+key,rows.base.filter(t=>!t.seat))
    result[key]={...arms,paired:paired(rows.final,rows.base)}
  }
  result.usage=Object.fromEntries(Object.entries(all).map(([k,v])=>[k,usage(v)]))
  return result
}
if(import.meta.main){
  const data=await audit()
  write('audit',data)
  for(const k of ['exam','holdout'])console.log(k,data[k].all,data[k].ci,data[k].byKind)
  for(const k of ['head','transfer'])console.log(k,data[k].paired.all)
}
