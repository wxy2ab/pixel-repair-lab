import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {choice,reinforce} from '../scripts/mistvale-evolution-sentry-hard-policy.mjs'
import {detachment} from '../scripts/mistvale-evolution-sentry-hard-lance.mjs'
import {better} from '../scripts/mistvale-evolution-sentry-hard-report.mjs'
const make=(type,role,r)=>({type,role,r:{hp:28,cost:15,mp:5,reach:1,heal:0,attacks:[{damage:8,strikes:3}],...r}})
const list=[make('foot','line',{hp:36}),make('horse','rider',{mp:9,reach:3}),
  make('medic','mend',{heal:6,reach:2})]
test('Rank actual recruit types for missing line, support or distance',()=>{
  assert.equal(choice(list,{n:10,screen:0,medic:1,ranged:6},'mixed').type,'foot')
  assert.equal(choice(list,{n:10,screen:4,medic:0,ranged:6},'mixed').type,'medic')
  assert.equal(choice(list,{n:10,screen:1,medic:2,ranged:3},'wing').type,'horse')
})
test('Do not spend an unavailable future trade or use an unexplored cell',()=>{
  const M={recruitTypes:()=>['foot'],twilightUnit:(s,t)=>t,stats:()=>list[0].r,formation:()=>list[0].role,
    recruitCells:()=>[{x:0,y:1},{x:2,y:4}],explored:(s,p)=>p.x>0}
  const s={units:[],gold:[14],fog:true}
  assert.equal(reinforce(M,s,s,'mixed'),undefined)
  s.gold[0]=15
  assert.deepEqual(reinforce(M,s,s,'mixed'),{kind:'recruit',type:'foot',x:2,y:4,z:0})
})
test('Detach only fresh unengaged units without taking the three nearest defenders',()=>{
  const M={distance:(a,b)=>Math.abs(a.x-b.x)}
  const line=Array.from({length:8},(_,i)=>({id:i+1,x:i+1,hp:25,mp:4}))
  line[4].acted=true
  const range=new Map(line.map(u=>[u,{hp:26,mp:4,reach:1}]))
  const c={chief:{x:0},foes:[],line,range,meta:new Map([[line[5],{reach:1}]])}
  assert.deepEqual(detachment(M,c,{x:12},new Set([8])).map(t=>t.id),[7,4])
})
test('An earlier win outranks a longer loss, survival breaks a rank tie',()=>{
  const a=(win,rank,survived)=>({result:{win},rank,survived})
  assert.ok(better(a(true,1,31),a(false,2,58)))
  assert.ok(better(a(false,2,51),a(false,2,41)))
  assert.ok(!better(a(false,3,52),a(false,2,41)))
})
const home='training/mistvale/evolution/sentry-hard/'
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=f=>JSON.parse(readFileSync(f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(f)))
const key='cbeae7886f975479c144c7b9e7db44a4acf22c97a80933aa70bf212e799e2d06'
test('All opening signatures, seat-prefix commands and final traces verify',
  {skip:!existsSync(home+key+'/summary.json')},()=>{
    const dir=home+key+'/',plan=read(dir+'plan'),s=read(dir+'summary'),rows=read(dir+'rows')
    assert.equal(hash(plan),key)
    assert.equal(hash(rows),s.hash)
    assert.equal(rows.length,12)
    for(const [i,r]of rows.entries()){
      const t=plan.targets[i],{data,log,link}=pack(dir+t.arm+'/'+t.id+'.json.gz')
      assert.equal(r.key,hash([key,t]))
      assert.equal(link,hash([r.key,data,log]))
      assert.equal(r.link,link)
      assert.equal(hash(data.trace.slice(0,t.prefix.n)),t.prefix.hash)
      assert.ok(!r.split||r.split.offset>=t.prefix.n)
      const digest=createHash('sha256')
      for(const a of data.trace)digest.update(JSON.stringify(a)+'\n')
      assert.equal(digest.digest('hex'),r.actual.result.hash)
      if(r.actual.result.win)assert.deepEqual(read(dir+'proof-'+t.arm+'-'+t.id),{key:r.key,link})
    }
  })
