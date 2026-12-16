import assert from 'node:assert/strict'
import {src,rows,sha,output} from './mistvale-parallel.mjs'
import {releaseHash} from './arena-mistvale-v137.mjs'
import {panel as previous} from './mistvale-v137-panels.mjs'
const file=new URL(import.meta.url)
export const path=k=>new URL('../training/mistvale/q-v138/'+k,file)
export const json=k=>JSON.parse(src(path(k+'.json')))
export const write=(k,data)=>output(path(k+'.json'),JSON.stringify(data,null,2)+'\n')
export const read=k=>rows(path(k+'.jsonl'))
export const lines=a=>a.map(t=>JSON.stringify(t)+'\n').join('')
export function panel(k){
  const data=read(k)
  assert.equal(sha(lines(data)),json(k).sha,k)
  return data
}
export function save(k,data,meta){
  const text=lines(data)
  output(path(k+'.jsonl'),text)
  const info={...meta,sha:sha(text)}
  write(k,info)
  return info
}
export const digest=(...modules)=>sha([releaseHash(),src(file),
  ...modules.map(m=>src(new URL('../games/mistvale/v138-'+m+'.js',file)))].join('\n'))
export const won=t=>t.result.winner===t.seat
export const timeout=t=>t.result.reason==='timeout'
export const summary=a=>({games:a.length,wins:a.filter(won).length,timeouts:a.filter(timeout).length,
  activeTimeouts:a.filter(t=>timeout(t)&&t.result.outAt[t.seat]===null).length,
  majorityTimeouts:a.filter(t=>timeout(t)&&2*t.result.hp[t.seat]>t.result.hp.reduce((a,b)=>a+b)).length})
export function rng(key){
  let z=parseInt(sha('currents138/'+key).slice(0,8),16)
  const uniform=()=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296}
  return {u:uniform,pick:a=>a[Math.floor(uniform()*a.length)],shuffle:a=>{
    const copy=a.slice()
    for(let i=copy.length-1;i;i--){
      const j=Math.floor(uniform()*(i+1))
      ;[copy[i],copy[j]]=[copy[j],copy[i]]
    }
    return copy
  }}
}
export const sets={random:36,shift:18,mirror:12,tide:60}
export const opponent=k=>k==='mirror'?'fixed':'v135'
export const races=[0,1,2,3,4,5]
// Deterministic streams rather than a finite list of known training maps.
// Board seed, spawn order, task and resource caps use independent draws.
function board(split,i,n,team,hard=false){
  const {pick,u}=rng([split,n,i,'rules'])
  const seed=1000+Math.floor(rng([split,n,i,'terrain']).u()*2147480000)
  const size=hard?4:pick([3,4]),mode=pick(['war','city'])
  const c={seed,sides:n,races:team,race:team[0],size,richness:pick([1,2,3]),mode,
    victory:hard?'eliminate':pick(['leaders','eliminate']),fog:hard?'all':pick(['off','partial','all','all'])}
  if(mode==='city'){
    c.buildings=hard?6:pick([2,3,4,5,6])
    c.project=pick(['beacon','trade','off','either'])
  }
  if(hard)c.townLimits={actions:pick([1,2]),trade:1,build:1,train:1,craft:1,project:1}
  else if(u()<.83){
    const t=c.townLimits={actions:pick([1,1,2,3,4]),trade:pick([1,1,2])}
    for(const k of ['build','train','craft','project'])if(u()<.4)t[k]=pick([1,2])
  }
  return c
}
export function schedule(key){
  if(key==='history')return previous('relay/base').map(({i,config,seat})=>({i,config,seat}))
  assert.ok(Object.hasOwn(sets,key))
  const jobs=[]
  for(const n of key==='tide'?[4]:[2,3,4]){
    for(let i=0;i<sets[key];i++){
      const deck=rng([key,n,Math.floor(i/6),'factions']).shuffle(races)
      const seats=rng([key,n,Math.floor(i/6),'rotation']).shuffle(races)
      const team=seats.slice(0,n).map(j=>deck[(i+j)%6])
      if(key==='tide'){
        const seat=i%4,idx=team.indexOf(4)
        if(idx>=0)team[idx]=team[seat]
        team[seat]=4
      }
      const config=board(key,i,n,team,key==='shift')
      for(let seat=0;seat<n;seat++)if(key!=='tide'||team[seat]===4)jobs.push({i,config,seat})
    }
  }
  return jobs
}
export function sample(epoch,i){
  const split='training/'+epoch
  const {pick,shuffle,u}=rng([split,i,'teams'])
  const tide=u()<.35,n=tide?4:pick([2,3,4])
  const seat=pick([...Array(n).keys()]),team=shuffle(races).slice(0,n)
  if(tide){
    const old=team.indexOf(4)
    if(old>=0)team[old]=team[seat]
    team[seat]=4
  }
  const enemy=pick(['v135','v135','v135','v135','fixed','v131'])
  return {i,config:board(split,i,n,team),seat,enemy}
}
