import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {home,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as archive,data} from './mistvale-evolution-inlet-tide-ahead.mjs'
import {predict} from './mistvale-evolution-inlet-tide-sense.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
const src=k=>readFileSync(new URL(k,import.meta.url),'utf8').replaceAll('\r\n','\n')
const revision=sha(src('mistvale_tide_intent.py')+sha(src('mistvale_hex_learn.py')))
export const root=join(home,'tide-intent',revision)
const eq=assert.deepEqual
const raw=k=>sha(readFileSync(join(root,k+'.json'),'utf8').trimEnd())
export function loadModel(k='teams'){
  const q=get(root,'ticket'),p=get(root,'plan'),s=get(root,'summary')
  eq([raw('ticket'),raw('plan'),raw(k),raw('sample'),p.source,p.split,p.revision,p.pages],
    [s.ticket,q.plan,q.hashes[k],s.sample,archive.split(/[\\/]/).at(-1),'search',revision,get(archive,'summary').pages.slice(0,17)])
  return get(root,k)
}
export function parity(){
  const model=loadModel(),test=get(root,'sample')
  let error=0,n=0
  const lookup=new Map(test.map(([ids,...r])=>[ids.join('/'),r]))
  for(let k=205;k<=210;k++)for(const r of data(k))for(const [j,t] of r.target.entries()){
    const mark=lookup.get([r.i,r.seat,r.r,j+1].join('/'))
    if(!mark)continue
    const {p,at}=predict(model,t)
    const v=mark.flat()
    error=Math.max(error,...[...p,...at].map((x,i)=>Math.abs(x-v[i])))
    n++
  }
  eq(n,test.length)
  assert.ok(error<1e-9&&n>=90)
  return {n,error}
}
if(import.meta.main)console.log(root,JSON.stringify(parity()))
