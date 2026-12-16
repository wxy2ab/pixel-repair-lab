import assert from 'node:assert/strict'
import {maps} from './mistvale-v131-maps.mjs'
import {src,rows,sha,output} from './mistvale-parallel.mjs'
import {digest as prior} from './arena-mistvale-v136.mjs'
const file=new URL(import.meta.url)
export const path=k=>new URL('../training/mistvale/q-v137/'+k,file)
export const read=k=>rows(path(k+'.jsonl'))
export const json=k=>JSON.parse(src(path(k+'.json')))
export const lines=data=>data.map(t=>JSON.stringify(t)+'\n').join('')
export const write=(k,obj)=>output(path(k+'.json'),JSON.stringify(obj,null,2)+'\n')
export const save=(k,data,extra)=>{
  const text=lines(data)
  output(path(k+'.jsonl'),text)
  const meta={...extra,sha:sha(text)}
  write(k,meta)
  return meta
}
export const won=t=>t.result.winner===t.seat
export const timeout=t=>t.result.reason==='timeout'
export const rival=k=>k==='transfer'||k==='replay'?'v131':'v135'
export const baselinePath=k=>k==='replay'?'../q-v135/replay/final':k+'/base'
export const hash=modules=>sha([prior('final'),...modules.map(m=>src(new URL('../games/mistvale/v137-'+m+'.js',file)))].join('\n'))
export const summary=a=>({games:a.length,wins:a.filter(won).length,timeouts:a.filter(timeout).length})
export const panels={school:36,dev:24,extra:24,final:48,transfer:24,stress:24}
export function schedule(key){
  if(key==='replay')return panel(baselinePath(key)).map(({i,seat,config})=>({i,seat,config}))
  assert.ok(Object.hasOwn(panels,key))
  const start=Object.keys(panels).indexOf(key),test=start>=3
  const jobs=[]
  for(const n of [2,3,4]){
    for(const [i,c] of maps(test?'test':'dev',n,panels[key],(2100+start*40)*12).entries()){
      const seed=2020000000+start*15000000+(n-2)*5000000+(i*1941691+2749297)%5000000
      const config={...c,seed}
      if(c.townLimits?.actions===1&&i>=12&&i%6!==2)config.fog=i%6===0?'off':'partial'
      if(key==='stress'){
        config.fog='all';config.size=4;config.victory='eliminate'
        config.townLimits=i%2?{actions:1,trade:1}:{actions:2,trade:1,build:1,train:1,craft:1}
        if(config.mode==='city'){config.buildings=6;config.project=i%3?'trade':'beacon'}
      }
      for(let seat=0;seat<n;seat++)jobs.push({config,i,seat})
    }
  }
  return jobs
}
export function panel(key){
  const records=read(key),meta=json(key)
  assert.equal(meta.sha,sha(lines(records)),key)
  return records
}
