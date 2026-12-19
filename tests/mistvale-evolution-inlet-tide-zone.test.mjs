import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {distance,point,field} from '../scripts/mistvale-evolution-inlet-tide-field.mjs'
import {select,zone,zones} from '../scripts/mistvale-evolution-inlet-tide-zone.mjs'
import {summarize} from '../scripts/mistvale-evolution-inlet-tide-zone-audit.mjs'

const root=new URL('../training/mistvale/evolution/inlet-tide-zone/a69b910f96c864d58df6a12a1c549652de7bc80ceb13c3a3420072f2e060a0b6/',import.meta.url)
const hash=b=>createHash('sha256').update(b).digest('hex')
function load(name,key){
  const b=readFileSync(new URL(name+'.json',root))
  if(key)assert.equal(hash(b),key)
  return JSON.parse(b)
}
const summary=load('summary'),ticket=load('ticket',summary.ticket)
const plan=load('plan',ticket.plan),model=load('model',ticket.model)
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,JSON.stringify([x,y]))

test('unconditional risk treats missing attacks and distance-zero hits differently',()=>{
  const rows=[null,0,3,4].map(d=>({d,q:.2,mass:.6}))
  const r=summarize(rows)
  assert.deepEqual([r.n,r.inbound,r.hits],[4,3,2])
  close(r.observed,.5)
  close(r.predicted,.2)
  close(r.brier,.34)
  close(r.meanGap,7/3)
  assert.equal(summarize([rows[0]]).meanGap,null)
})

test('hex radius and expected error match exhaustive enumeration at borders and odd columns',()=>{
  for(const [w,h] of [[1,1],[2,7],[13,10],[14,11]]){
    const cells=Array.from({length:w*h},(_,k)=>(k*277+5)%31+1)
    const total=cells.reduce((a,b)=>a+b,0)
    const norm=cells.map(v=>v/total)
    for(const alpha of [0,.12,1]){
      const best=select(w,h,norm,alpha)
      for(let i=0;i<norm.length;i++){
        const ds=norm.map((_,j)=>distance(point(i,w),point(j,w)))
        const mass=norm.reduce((s,p,j)=>s+p*(ds[j]<=3),0)
        const error=norm.reduce((s,p,j)=>s+p*ds[j],0)
        assert.ok(best.value>=mass-alpha*error-1e-12)
        if(i===best.index){close(best.mass,mass);close(best.error,error)}
      }
    }
  }
})

function board(round=1){
  return {w:15,h:10,ground:'?'.repeat(150),round,leaders:1,wind:0,points:3,rich:1,
    groups:[{home:31,units:[[31+round,1,47,48,5,2,0,0,0,24,0,8,0,0,0,0]]},{home:118,units:[]}]}
}

test('hidden adversary gets a distribution before any attack, without label or private access',()=>{
  const b=board()
  const frame=field(b)[0]
  const forbidden=()=>{throw Error('private field accessed')}
  for(const k of ['at','time','lord','hits','other','events','out'])Object.defineProperty(frame,k,{get:forbidden})
  const p=zone(model,b,frame)
  close(p.cells.reduce((u,v)=>u+v,0),1)
  close(p.joint,p.inbound*p.mass)
  assert.ok(p.cells.every(x=>x>0)&&p.mass<=1&&p.joint>0)
  assert.deepEqual(p.at,point(p.index,b.w))
  assert.deepEqual(zones(model,b).sides[0],p)
  const first=zones(model,b).memory,next=board(2)
  assert.deepEqual(zones(model,next,first).sides[0],zone(model,next,field(next,first.mem)[0],first.refs[0]))
  assert.deepEqual(zones(model,board(3),first),zones(model,board(3)))
  assert.throws(()=>zone(model,{...b,ground:'!'+b.ground.slice(1)},frame),/terrain/)
})

test('frozen calibration, regression baseline, and deployable model contain no sample rows',()=>{
  assert.deepEqual([plan.train,plan.cal,plan.review],[[184,200],[201,204],[205,210]])
  assert.deepEqual(Object.keys(model).sort(),['alpha','factor','nets','power','teams','terrain'])
  assert.equal(ticket.best,ticket.candidates.findIndex(c=>c.objective===Math.min(...ticket.candidates.map(t=>t.objective))))
  const {zone,old,rounded}=summary.review.all
  assert.equal(zone.n,5240)
  assert.equal(summary.review.windows,16959)
  assert.ok(zone.withinThree>rounded.withinThree&&zone.withinThree>old.withinThree)
  assert.ok(zone.mean<rounded.mean&&zone.mean<old.mean)
})

test('JS public views reproduce every fixed Python checkpoint from raw SEARCH archives',()=>{
  const samples=load('sample',summary.sample)
  const archive=new URL('../../inlet/tide-archive/'+plan.archive+'/',root)
  let found=0
  for(let index=205;index<=210;index++){
    const bytes=gunzipSync(readFileSync(new URL(index+'.json.gz',archive)))
    assert.equal(hash(bytes),JSON.parse(readFileSync(new URL('batch-'+index+'.json',archive))).key)
    for(const g of JSON.parse(bytes).batch){
      const checks=samples.filter(s=>s.key[0]===g.i)
      for(const s of checks){
        const [,seat,r,j,n]=s.key
        const b=g.views.find(t=>t.seat===seat&&t.x.round===r).x
        const prior=g.views.find(t=>t.seat===seat&&t.x.round===r-1)
        const memory=prior?zones(model,prior.x).memory:null
        const {sides}=zones(model,b,memory)
        assert.equal(sides.length,n-1)
        assert.deepEqual(sides[j-1].at,s.at)
        close(sides[j-1].mass,s.mass)
        found++
      }
    }
  }
  assert.equal(found,samples.length)
  assert.ok(found>=50)
})
