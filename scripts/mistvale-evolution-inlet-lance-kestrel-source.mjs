// Only consume completed SEARCH pages, behind their data and study seals.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {network} from './mistvale-evolution-inlet-lance-routing.mjs'
import {validateMap,validate} from './mistvale-evolution-inlet-lance-kestrel-schedule.mjs'

const eq=assert.deepEqual
export const pins={
  data:'f378ae973f3454fb9a0dade56ea521f748761a70588c08ea86aa8a96454e0f64',
  source:'a96b19f158a55fba3c7f7a837a906ffe582be0c2d20b6fce4cde01271a95b540',
  teacher:'a392b82ffb297232c528fb5c5c9bfb9c08d8a5bf77d1a4eba58f6439336d73ff',
  fill:'a2df779f194616ff898d2462ee8a7f949f469e5ba5d4d619b8742776c039ee0b',network
}
const data=join(home,'lance-harbor-data',pins.data),source=join(home,'lance-delay-study',pins.source)
const teacher=join(home,'shoal-study',pins.teacher),fill=join(home,'lance-harbor-fill',pins.fill)
export function weights(){
  const models=get(teacher,'models'),plan=get(teacher,'plan'),s=get(teacher,'summary')
  eq([plan.split,digest(plan),digest(models),digest(models.map.model)],['search',s.plan,s.models,network])
  return models.map.model
}
export const ready=n=>existsSync(join(data,'series-'+n+'.json'))&&existsSync(join(source,'through-'+n+'.json'))
export function pages(n){
  assert.ok(Number.isInteger(n)&&n>=10&&n<=30&&ready(n))
  const p=get(data,'plan'),q=get(source,'plan'),s=get(source,'through-'+n)
  eq([p.revision,p.split,p.source,q.split,s.plan,s.last],[pins.data,'search',digest(q),'search',p.source,n])
  let chain=p.source
  const seen=new Set(),out=[]
  for(let j=0;j<27+n;j++){
    const tag=j<27?'grid-'+(184+j):'series-'+(j-26)
    const meta=get(data,tag),r=get(source,tag),views=get(data,'views-'+tag)
    const group=j<17?'train':j<21?'cal':j<27?'grid':j<36?'series':'later'
    eq([r.chain,r.tag,r.group,meta.tag,meta.group,meta.source,meta.views,views.length],
      [chain,tag,group,tag,group,digest(r),digest(views),72])
    chain=meta.source
    const maps=Array.from(Map.groupBy(views.map((t,k)=>({...t,k})),t=>t.terrain).values())
    eq(maps.length,24)
    for(const a of maps){
      const {terrain,i}=a[0]
      assert.ok(!seen.has(terrain));seen.add(terrain)
      eq(a.map(t=>[t.i,t.seat,t.view.c.n]),a.map((_,k)=>[i,k,a.length]))
    }
    function reveal(){
      const ys=get(data,'labels-'+tag)
      eq([ys.length,digest(ys)],[72,meta.labels])
      eq(digest(views.map(({i,seat,terrain,view:{c,x,incumbent}},k)=>
        ({i,seat,terrain,view:{c,x,incumbent},results:ys[k]}))),r.seal)
      for(const a of maps)validateMap(a.map(t=>ys[t.k]))
      return ys
    }
    out.push({tag,group,views,maps,stamp:digest(meta),reveal})
  }
  eq(chain,s.chain)
  return out
}
export function strong(){
  const p=get(fill,'plan'),rows=[]
  eq([p.split,p.revision],['search',pins.fill])
  let chain=digest(p)
  for(let idx=0;idx<96;idx++){
    const r=get(fill,'closed-'+idx)
    eq([r.chain,r.idx,r.j],[chain,idx,p.order[idx]])
    chain=digest(r)
    if(r.seat===null){eq(r.panel,null);continue}
    const d=join(fill,'map-'+r.j),t=get(d,'ticket'),q=get(d,'panel')
    eq({...t,panel:digest(q)},r)
    eq(Object.keys(q.results).sort(),['base','caravan','foundry','guild','line'])
    for(const y of Object.values(q.results))validate(y,r.seat,q.view.c.n)
    rows.push({idx,j:r.j,seat:r.seat,terrain:r.terrain,stamp:chain,view:q.view,results:q.results})
  }
  eq(chain,get(fill,'summary').chain)
  eq(rows.length,63)
  return rows
}
