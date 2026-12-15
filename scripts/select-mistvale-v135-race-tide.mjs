// Retain both opponents when resampling a single opening.
import assert from 'node:assert/strict'
import {src,rows,output,sha} from './mistvale-parallel.mjs'
const dir=new URL('../training/mistvale/q-v135/races/',import.meta.url)
const file=k=>new URL('tide-'+k,dir)
const win=t=>Number(t.seat===t.result.winner)
const sum=xs=>xs.reduce((a,b)=>a+b,0)
function compare(group,mode){
  const read=name=>{
    const key=group+'-'+name
    assert.equal(sha(src(file(key+'.jsonl'))),JSON.parse(src(file(key+'.json'))).sha)
    return rows(file(key+'.jsonl'))
  }
  const base=read('front'),trial=read(mode)
  assert.equal(trial.length,48)
  const maps=new Map(),byRival={v124:0,v131:0}
  for(const [i,t] of trial.entries()){
    for(const key of ['openingHash','terrainHash','rival','config','seat'])assert.deepEqual(t[key],base[i][key])
    const entry=maps.get(t.config.seed)??{}
    assert.ok(!Object.hasOwn(entry,t.rival))
    const gain=win(t)-win(base[i])
    byRival[t.rival]+=gain
    entry[t.rival]=gain
    maps.set(t.config.seed,entry)
  }
  assert.equal(maps.size,24)
  const gain=[...maps.values()].map(m=>m.v124+m.v131)
  assert.ok(gain.every(Number.isInteger))
  let state=510142
  const sample=()=>Math.floor(((state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32)*maps.size)
  const deltas=Array.from({length:4000},()=>Math.round(1000*sum(gain.map(()=>gain[sample()]))/48)/10).sort((a,b)=>a-b)
  const wins=sum(trial.map(win))
  return {wins,prior:sum(base.map(win)),timeouts:trial.filter(t=>t.result.reason==='timeout').length,
    gained:trial.filter((t,i)=>win(t)&&!win(base[i])).length,lost:trial.filter((t,i)=>!win(t)&&win(base[i])).length,
    byRival,gapCI:[deltas[99],deltas[3900]]}
}
const train={magic:compare('train','magic'),bow:compare('train','bow')}
const choice=Object.keys(train).filter(k=>Math.min(...Object.values(train[k].byRival))>=0&&train[k].wins>=train[k].prior+2)
  .sort((a,b)=>train[b].wins-train[a].wins||train[a].timeouts-train[b].timeouts)[0]
const confirm=choice?compare('confirm',choice):null
const selected=confirm&&confirm.gapCI[0]>0&&Math.min(...Object.values(confirm.byRival))>0?choice:'front'
const report={train,choice:choice??null,confirm,selected}
console.log(report)
output(file('selection.json'),JSON.stringify(report,null,2)+'\n')
