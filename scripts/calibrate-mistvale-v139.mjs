// A single substitution can miss an effect that repeats over a whole
// battle. Compare two degrees of intervention in independent full games.
// The release panels are neither loaded nor used to set the threshold.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {sample,rng,races,summary,won} from './mistvale-v138-maps.mjs'
import {json,save,read,write,hash} from './mistvale-v139-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
import {battle} from './arena-mistvale-v139.mjs'
import {publish} from './fit-mistvale-v139.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('threshold139/')
export function fixtures(){
  return Array.from({length:72},(_,i)=>{
    const n=i%3+2,block=Math.floor(i/18),seat=Math.floor(i/3)%n
    const deck=rng(['calibration139',block,n]).shuffle(races)
    const team=Array.from({length:n},(_,j)=>deck[(Math.floor(i/3)+n+j-seat)%6])
    const {config}=sample('calibration139',i)
    Object.assign(config,{sides:n,races:team,race:team[0]})
    return {config,i,seat}
  })
}
export function select(rows,fit){
  const f=fixtures()
  const names=['open','cautious']
  const options={open:0,cautious:fit.weights.margin||3}
  const scores={}
  for(const name of names){
    const data=rows.filter(r=>r.arm===name)
    assert.deepEqual(data.map(({config,i,seat})=>({config,i,seat})),f)
    scores[name]={margin:options[name],...summary(data),
      adopted:data.flatMap(r=>r.trace).filter(v=>v.name!=='base').length}
  }
  let gained=0,lost=0
  for(let i=0;i<f.length;i++){
    const a=rows[i*2],b=rows[i*2+1]
    assert.equal(a.arm,'open')
    assert.equal(b.arm,'cautious')
    for(const k of ['terrainHash','openingHash'])assert.equal(a[k],b[k])
    if(won(a)&&!won(b))gained++
    if(!won(a)&&won(b))lost++
  }
  const {open:a,cautious:b}=scores
  const pick=b.wins>a.wins||b.wins===a.wins&&b.timeouts<a.timeouts?'cautious':'open'
  return {scores,pick,gained,lost,margin:options[pick]}
}
export const released=()=>({...json('fit/2').weights,margin:json('control/selection').margin})
if(worker||import.meta.main){
  const key='control/calibration',fit=json('fit/2')
  const jobs=fixtures().flatMap(t=>['open','cautious'].map(arm=>({...t,arm})))
  const digest=sha([hash('skills','plans','policy'),src(file),JSON.stringify(fit.weights)].join('/'))
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,'threshold139/'+digest,jobs,t=>battle(t,'head','final',
      {...fit.weights,margin:t.arm==='open'?0:fit.weights.margin||3}),process.argv[2])
  if(data){
    const selection=select(data,fit)
    const meta=save(key,data,{digest,...selection})
    const model=publish({...fit.weights,margin:selection.margin})
    write('control/selection',{input:meta.sha,...selection,model})
    console.log(selection,model)
  }
}
