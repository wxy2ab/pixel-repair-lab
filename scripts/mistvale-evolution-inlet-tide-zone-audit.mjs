// Rebuild decisions for all opponents (also those that never attacked)
// directly from pre-action boards. No engine or model fitting is involved.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {distance} from './mistvale-evolution-inlet-tide-field.mjs'
import {zones} from './mistvale-evolution-inlet-tide-zone.mjs'

export const root=join(home,'..','inlet-tide-zone','a69b910f96c864d58df6a12a1c549652de7bc80ceb13c3a3420072f2e060a0b6')
const sha=b=>createHash('sha256').update(b).digest('hex')
const checked=(filename,key,packed=false)=>{
  const raw=readFileSync(filename),b=packed?gunzipSync(raw):raw
  assert.equal(sha(b),key)
  return JSON.parse(b)
}

export function summarize(rows){
  const sum=f=>rows.reduce((a,r)=>a+f(r),0),n=rows.length
  if(!n)return {n}
  const inbound=sum(r=>r.d!==null),hits=sum(r=>r.d!==null&&r.d<=3)
  const brier=sum(r=>(r.q-+(r.d!==null&&r.d<=3))**2)/n
  return {n,inbound,hits,observed:hits/n,predicted:sum(r=>r.q)/n,brier,
    meanGap:inbound?sum(r=>r.d??0)/inbound:null,meanMass:inbound?sum(r=>r.d===null?0:r.mass)/inbound:null}
}

export function run(verify=false){
  const summary=get(root,'summary'),ticket=checked(join(root,'ticket.json'),summary.ticket)
  const plan=checked(join(root,'plan.json'),ticket.plan),model=checked(join(root,'model.json'),ticket.model)
  const rows=[]
  assert.deepEqual(plan.review,[205,210])
  for(let i=205;i<=210;i++){
    const page=checked(join(home,'tide-ahead',plan.source,i+'.json.gz'),plan.pages[i-184].key,true)
    const archive=checked(join(home,'tide-archive',plan.archive,i+'.json.gz'),page.source,true)
    let j=0
    for(const g of archive.batch){
      const prev=[]
      for(const {seat,offset,x} of g.views){
        const {memory,sides}=zones(model,x,prev[seat])
        prev[seat]=memory
        const t=page.rows[j++]
        assert.deepEqual([g.i,seat,x.round,offset,sides.length],[t.i,t.seat,t.r,t.offset,t.target.length])
        for(const [k,p] of sides.entries()){
          const label=t.target[k]
          const d=label.at===null?null:distance(p.at,label.at)
          rows.push({q:p.joint,d,mass:p.mass,n:t.n,visible:x.groups[k+1].units.length>0})
        }
      }
    }
    assert.equal(j,page.rows.length)
  }
  const all=summarize(rows),py=summary.review.all.zone
  assert.deepEqual([all.n,all.inbound,all.hits],[summary.review.windows,py.n,py.hits])
  assert.ok(Math.abs(all.meanMass-py.prob)<1e-10&&Math.abs(all.meanGap-py.mean)<1e-10)
  const out={model:ticket.model,ticket:summary.ticket,all,
    players:[2,3,4].map(n=>summarize(rows.filter(r=>r.n===n))),
    hidden:summarize(rows.filter(r=>!r.visible)),visible:summarize(rows.filter(r=>r.visible)),
    bins:[0,1,2,3,4,5].map(k=>summarize(rows.filter(r=>Math.min(5,Math.floor(r.q*10))===k)))}
  save(root,'joint',out,verify)
  return out
}
if(import.meta.main)console.log(run(process.argv.includes('--verify')))
