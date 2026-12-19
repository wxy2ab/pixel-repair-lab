import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {objective,repeatUnit,shouldRefill,expedition} from '../scripts/mistvale-evolution-expedition-policy.mjs'

const p=x=>({x,y:0,z:0})
const distance=(a,b)=>Math.abs(a.x-b.x)
const unit=(id,x,side=0)=>({...p(x),id,side,hp:40,mp:5})
const leader=(id,x,side)=>({...unit(id,x,side),type:'leader'})
const s={fog:true},chief=leader(1,0,0)
const M={distance,explored:(_,t)=>t.x<=40}
test('A first public destination is not a lock on an absent or invisible leader',()=>{
  const first=leader(2,15,1),next=leader(3,35,2)
  const a={side:1,goal:first,lord:first,guarded:10,units:[first]}
  const b={side:2,goal:next,lord:next,guarded:1,units:[next]}
  const c={s,chief,line:[],ranked:[a,b],range:new Map([[first,{reach:3,mp:5}],[next,{reach:2,mp:6}]])}
  assert.equal(objective(M,c,{mode:'near'}).side,1)
  assert.equal(objective(M,c,{mode:'flank'}).side,2)
  assert.equal(objective(M,c,{mode:'weak'}).side,2)
  first.x=44
  assert.equal(objective(M,c,{mode:'near'},1).side,2)
  a.goal=null
  assert.equal(objective(M,c,{mode:'danger'},1).side,2)
  b.goal=null
  assert.equal(objective(M,c,{mode:'danger'}),undefined)
})

test('Recharge uses an exhausted unit with a legal current shot and positive net damage',()=>{
  const units=[unit(4,2),unit(5,4),unit(6,5),unit(7,6),unit(8,7)]
  for(const u of units)u.acted=u.id!==8
  const boss=leader(2,7,1),range=new Map(units.map(u=>[u,{attacks:[{reach:3}]}]))
  const engine={...M,inReach:(_,a,b,r)=>distance(a,b)<=r,
    forecast:(_,u)=>({attacker:u.id===5?3:9,defender:u.id===7?60:0}),expected:x=>x}
  assert.equal(repeatUnit(engine,{s,line:units,range},boss).u.id,6)
  const seen=units.filter(t=>t.id===4||t.id>=7)
  assert.equal(repeatUnit(engine,{s,line:seen,range},boss),undefined)
  assert.equal(repeatUnit({...engine,explored:()=>false},{s,line:units,range},boss),undefined)
})

test('Costs of group movement are reserved for the group, except at a visible objective',()=>{
  assert.equal(shouldRefill(2,false,0),false)
  assert.equal(shouldRefill(3,false,4),true)
  assert.equal(shouldRefill(1,true,5),true)
  assert.equal(shouldRefill(9,true,10),false)
})

test('Earlier turns use the existing player untouched before the first strategy window',()=>{
  const driver={next:()=>({kind:'end'})},ctx={fallback:()=>driver}
  const start=expedition(M,ctx,[{start:4,stop:9},{start:7,stop:15}])
  assert.equal(start({round:1}),driver)
  assert.equal(start({round:16}),driver)
})
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const dir='training/mistvale/evolution/expedition/a717f51b5028f48470f5475cc4df05e62c7bdb15d1c45776f1a0a4cabcc9802d/'
const json=f=>JSON.parse(readFileSync(dir+f+'.json'))
const packed=r=>JSON.parse(gunzipSync(readFileSync(dir+r.arm+'/'+r.id+'.json.gz')))
test('All sealed generations extend legal training prefixes and have a receipt per winning path',
  {skip:!existsSync(dir+'step-1.json')},()=>{
    const plan=json('plan')
    assert.equal(plan.previous,'ccce602da66d103c8bea1f6b6dc6311e11a9fbce756385d133f4a790f6ae7efe')
    assert.equal(plan.targets.length,7)
    let prior=hash(plan),last=[]
    for(let n=1;existsSync(dir+'step-'+n+'.json');n++){
      const {summary,rows}=json('step-'+n)
      assert.equal(summary.parent,prior)
      assert.equal(summary.step,n)
      assert.equal(summary.hash,hash(rows))
      assert.deepEqual(rows.slice(0,last.length),last)
      assert.equal(rows.length,summary.n)
      for(const r of rows.slice(last.length)){
        const {link,data,log}=packed(r)
        assert.equal(link,r.link)
        assert.equal(hash([r.key,data,log]),r.link)
        if(r.parent){
          const origin=last.find(t=>t.link===r.parent)
          assert.equal(origin.id,r.id)
          assert.deepEqual(origin.cut,r.prefix)
          const old=packed(origin).data.trace.slice(0,r.prefix.n)
          assert.deepEqual(old,data.trace.slice(0,r.prefix.n))
          assert.equal(old.at(-1)[2].kind,'end')
          assert.equal(r.policy.at(-1).start,r.prefix.round+1)
        }
        if(r.actual.result.win){
          assert.equal(data.result.winner,plan.targets.find(t=>t.id===r.id).seat)
          assert.deepEqual(json('proof-'+r.arm+'-'+r.id),{key:r.key,link:r.link})
        }
      }
      prior=hash(summary)
      last=rows
    }
  })
