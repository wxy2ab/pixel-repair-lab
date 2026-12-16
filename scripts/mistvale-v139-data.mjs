import assert from 'node:assert/strict'
import {sha,src,rows,output} from './mistvale-parallel.mjs'
import {sample,rng,races,digest} from './mistvale-v138-maps.mjs'
const file=new URL(import.meta.url)
export const path=k=>new URL('../training/mistvale/q-v139/'+k,file)
export const read=k=>rows(path(k+'.jsonl'))
export const json=k=>JSON.parse(src(path(k+'.json')))
export const write=(k,t)=>output(path(k+'.json'),JSON.stringify(t,null,2)+'\n')
const lines=data=>data.map(t=>JSON.stringify(t)+'\n').join('')
export function save(k,data,info){
  const text=lines(data)
  output(path(k+'.jsonl'),text)
  const meta={...info,sha:sha(text)}
  write(k,meta)
  return meta
}
export function panel(k){
  const data=read(k)
  assert.equal(sha(lines(data)),json(k).sha)
  return data
}
export const hash=(...names)=>sha([src(file),digest('actions','finish','march','intercept','policy','weights'),
  src(new URL('mistvale-v138-ffa.mjs',file)),...names.map(k=>src(new URL('../games/mistvale/v139-'+k+'.js',file)))].join('\n'))
export const trainJob=(e,i)=>sample('pairs139-'+e,i)
export const sets={head:24,transfer:18}
export function schedule(key){
  assert.ok(Object.hasOwn(sets,key))
  const jobs=[]
  // Block rotations give each faction the same number of games at each seat.
  for(const n of [2,3,4]){
    for(let i=0;i<sets[key];i++){
      const deck=rng(['pairs139',key,n,Math.floor(i/6)]).shuffle(races)
      const team=Array.from({length:n},(_,seat)=>deck[(i+seat)%6])
      const {config}=sample('pairs139/'+key+'/'+n,i)
      Object.assign(config,{sides:n,race:team[0],races:team})
      if(i%3===0){
        config.size=4
        config.fog='all'
        config.victory='eliminate'
        config.townLimits={actions:1,trade:1,build:1,train:1,craft:1}
      }
      for(let seat=0;seat<n;seat++)jobs.push({i,seat,config})
    }
  }
  return jobs
}
