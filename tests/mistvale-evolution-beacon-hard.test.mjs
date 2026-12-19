import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {sell} from '../scripts/mistvale-evolution-beacon-hard-arsenal.mjs'
import {team,march,supply} from '../scripts/mistvale-evolution-beacon-hard-policy.mjs'

const unit=(id,x,y=0)=>({id,side:0,hp:30,x,y,mp:5})
const chief=unit(1,0),lord={...unit(2,32),side:2}
const d=(u,t)=>Math.abs(u.x-t.x)+Math.abs(u.y-t.y)
const troops=[1,2,3,5,11,22,26].map((x,i)=>unit(i+3,x))
const context={chief,line:troops,foes:[],range:new Map(troops.map(t=>[t,{reach:3,mp:5}]))}
test('Retain a local reserve, and exclude any ally able to hit a direct menace to the commander',()=>{
  const options={max:50,lane:0,n:7}
  assert.deepEqual(team({distance:d},context,lord,options).map(t=>t.u.x),[26,22,11])
  const enemy=unit(10,4),c={...context,foes:[enemy],range:new Map(context.range)}
  c.range.set(enemy,{mp:5,reach:2})
  assert.deepEqual(team({distance:d},c,lord,options).map(t=>t.u.x),[26,22])
})
test('Sell only surplus materials with an executable current quote',()=>{
  const M={ecoStock:()=>({wood:20,stone:30,metal:37,gem:8,crystal:4}),townBlocked:()=>false,
    economy:{quote:(s,a)=>a.type==='stone'?{gold:5}:a.type==='metal'?{gold:15}:null}}
  assert.equal(sell(M,{eco:{}}).action.type,'metal')
  assert.equal(sell({...M,townBlocked:()=>true},{eco:{}}),undefined)
  assert.equal(sell({...M,economy:{quote:()=>null}},{eco:{}}),undefined)
})
test('March only on actual recipients that spent movement and are still outside range',()=>{
  const rear={...troops.at(-1),mp:1}
  const c={...context,line:[rear],range:new Map([[rear,{mp:5,reach:3}]])}
  const s={commands:[{points:2}]},M={distance:d,commandTypes:{march:{cost:2}},recipients:()=>[rear]}
  assert.equal(march(M,s,c,lord,new Set([rear.id]),{}).action.id,rear.id)
  assert.equal(march(M,s,c,lord,new Set(),{}),undefined)
  s.commands[0].used=true
  assert.equal(march(M,s,c,lord,new Set([rear.id]),{}),undefined)
})
test('Actual team damage can justify area healing, with no fabricated inventory',()=>{
  const state={eco:{sites:[]},bag:{daybreak:1}}
  const M={usable:()=>true,v11Orders:{item:(u,item)=>({item})}}
  const units=[chief,...troops.slice(0,2)]
  const c={units,chief,meta:new Map(units.map(t=>[t,{hurt:16}]))}
  assert.equal(supply(M,state,c,45).item,'daybreak')
  assert.equal(supply(M,state,c,50),undefined)
  assert.equal(supply({...M,usable:()=>false},state,c,45),undefined)
})
const home='training/mistvale/evolution/beacon-hard/'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=x=>JSON.parse(readFileSync(x+'.json'))
const pack=x=>JSON.parse(gunzipSync(readFileSync(x+'.json.gz')))
const registered=[
  ['0e2b89cae760a0de120a969f1873312cbb0c763919c858909f8535b5da575a5d',15],
  ['d8fb2b017b27ebb43b2cf46a3a9343ad302b70f3bee8da96b97147113cf8ca3b',16],
  ['a7569c37162c893400a5e825b54d12c427339ba9c5ede883364f281e79986227',16],
]
for(const [key,n]of registered)test('Independently verify '+key.slice(0,12)+' prefixes and receipts',
  {skip:!existsSync(home+key+'/summary.json')},()=>{
    const dir=home+key+'/',plan=read(dir+'plan'),rows=read(dir+'rows'),summary=read(dir+'summary')
    assert.equal(digest(plan),key)
    assert.equal(digest(rows),summary.hash)
    assert.equal(rows.length,n)
    for(const [i,t]of plan.targets.entries()){
      const {data,log,link,frames,measurement}=pack(dir+t.arm)
      const record=rows[i]
      assert.equal(digest([key,t]),record.key)
      assert.equal(digest([record.key,data,log]),record.link)
      assert.equal(link,record.link)
      assert.equal(digest(frames),measurement)
      assert.equal(measurement,record.measurement)
      assert.equal(digest(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
      assert.ok(log.every(e=>e.round>=t.start))
      if(record.actual.result.win||summary.proofs.includes(t.arm))
        assert.deepEqual(read(dir+'proof-'+t.arm+'-'+t.id),{key:record.key,link})
    }
  })
