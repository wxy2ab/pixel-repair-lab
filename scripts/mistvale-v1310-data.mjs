import {path as parent,hash as predecessor} from './mistvale-v139-data.mjs'
import {sample} from './mistvale-v138-maps.mjs'
import {sha,src,rows,output} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
export const path=k=>parent('../q-v1310/'+k)
export const read=k=>rows(path(k+'.jsonl'))
export const json=k=>JSON.parse(src(path(k+'.json')))
export const write=(k,t)=>output(path(k+'.json'),JSON.stringify(t,null,2)+'\n')
const lines=a=>a.map(t=>JSON.stringify(t)+'\n').join('')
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
export const hash=(...names)=>sha([src(new URL(import.meta.url)),predecessor('skills','plans','weights','policy'),
  ...names.map(k=>src(new URL('../games/mistvale/v1310-'+k+'.js',import.meta.url)))].join('\n'))
export const trainJob=(epoch,i)=>sample('foresight-1310/'+epoch,i)
