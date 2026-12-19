import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {intent,form} from '../scripts/mistvale-evolution-compass-hard-policy.mjs'
import {option} from '../scripts/mistvale-evolution-compass-hard-windows.mjs'
import {priority} from '../scripts/mistvale-evolution-compass-hard-drive.mjs'

const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const M={distance:(a,b)=>Math.abs(a.x-b.x)}
const troop=(id,x,side=0,type='archer')=>({id,x,y:0,side,type,mp:5,hp:30,reach:2,role:'line'})
const chief=troop(0,0,0,'leader'),boss=troop(10,20,1,'leader')
const frame=(round,x)=>({round,tiles:['.'.repeat(24)],homes:[{...chief},{...boss}],
  units:[chief,...[12,13,14,15].map((x,i)=>troop(i+1,x)),boss,troop(11,x,1)]})
test('Momentum requires a second public observation of the same enemy',()=>{
  const current=frame(5,9)
  const [fixed]=intent(M,current,[frame(4,9)])
  const [moving]=intent(M,current,[frame(4,15)])
  assert.equal(fixed.marching,0)
  assert.equal(moving.marching,1)
  assert.ok(moving.score>fixed.score)
  assert.equal(intent(M,current,[])[0].marching,0)
})
test('An unseen keep can be a scouting objective but cannot justify a strike',()=>{
  const f=frame(5,11)
  f.units=f.units.filter(t=>t!==boss)
  f.tiles=['?'.repeat(24)]
  assert.equal(intent(M,f,[])[0].seen,false)
  assert.equal(priority(M,f,[]),undefined)
  assert.equal(option(M,f,[]),undefined)
})
test('The escort waits for stragglers and releases after the gathering deadline',()=>{
  const crew=new Set([1,2,3,4]),f=frame(3,8)
  assert.equal(form(M,f,crew,{x:3},1,'gather'),false)
  assert.equal(form(M,f,crew,{x:3},4,'gather'),true)
  assert.equal(form(M,f,crew,{x:12},1,'gather'),true)
})
test('Only a living and visible opposing lord is a target for close intervention',()=>{
  const f=frame(4,8)
  assert.equal(priority(M,f,[]).goal.id,boss.id)
  assert.equal(option(M,f,[]).ready,3)
  assert.equal(option(M,f,[]).close,4)
  const censored={...f,units:f.units.slice(0,3).concat([boss])}
  assert.equal(option(M,censored,[]),undefined)
})

const home='training/mistvale/evolution/compass-hard/'
const read=path=>JSON.parse(readFileSync(path+'.json'))
const lookup='1e07b6067f455276daf204314ecaff125d3968e91fca0c9ee843017911a95ffd',second='8f13167330d3ff9f0eb0d9e20007f6321c0296f561ededeba0ca6df24ecc263e'
const assessment=home+'windows/d88c99906d0a78c5a8f53f2eb4b614bb6646fe1c805d326e91885e8da48553ca/selection'
test('Each near-contact re-search uses a measured, replayed opportunity', {skip:!existsSync(assessment+'.json')},()=>{
  const {key,...body}=read(assessment)
  assert.equal(digest(body),key)
  assert.equal(body.plan.key,lookup)
  assert.equal(body.targets.length,14)
  assert.equal(body.assessment.length,28)
  for(const t of body.targets)for(const cut of t.cuts)
    assert.ok(t.list.some(v=>v.n===cut.n&&v.round===cut.round&&v.third<=3))
})
const retry='4c9c9212c4e7517b8829c718f69f2bcd443e1632cbe3ccb7e5c8ea9418620e1d'
for(const [key,n] of [[lookup,28],[second,12],[retry,3]]){
  const dir=home+key+'/'
  test('Independent links, prefix identity and native victory receipts for '+n+' trials',
    {skip:!existsSync(dir+'summary.json')},()=>{
      const plan=read(dir+'plan'),rows=read(dir+'rows'),summary=read(dir+'summary')
      assert.equal(digest(plan),key)
      assert.equal(summary.key,key)
      assert.equal(summary.hash,digest(rows))
      assert.equal(summary.n,n)
      assert.equal(new Set(rows.map(t=>t.id)).size,key===retry?1:n/2)
      for(const r of rows){
        const task=plan.targets.find(t=>t.id===r.id)
        const {data,log,link}=JSON.parse(gunzipSync(readFileSync(dir+r.arm+'/'+r.id+'.json.gz')))
        assert.equal(link,digest([r.key,data,log]))
        assert.equal(link,r.link)
        assert.equal(r.parent,task.parent)
        const expected=key===retry?task.prefixes[plan.arms.indexOf(r.arm)]:key===second?task.cuts[0]:task.prefix
        assert.deepEqual(r.prefix,expected)
        assert.equal(digest(data.trace.slice(0,r.prefix.n)),r.prefix.hash)
        assert.ok(log.every(e=>e.round>=r.start&&e.round<r.start+r.span))
        if(r.actual.result.win)assert.deepEqual(read(dir+'proof-'+r.arm+'-'+r.id),{key:r.key,link})
      }
    })
}
