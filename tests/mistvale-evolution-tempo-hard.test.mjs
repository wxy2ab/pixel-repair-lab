import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {allocation,choose,deploy} from '../scripts/mistvale-evolution-tempo-hard-policy.mjs'
import {heading} from '../scripts/mistvale-evolution-tempo-hard-pivot.mjs'
import {totals} from '../scripts/mistvale-evolution-tempo-hard-review.mjs'
const role=(type,role,cost,hp,reach=1,heal=0)=>({type,role,r:{cost,hp,reach,heal,mp:5,attacks:[{reach}]}})
const options=[role('foot','line',12,30),role('pike','line',15,38),role('bow','bow',14,26,3),role('aid','mend',16,27,2,5)]
test('A missing front, then healer, then archer. Cost can rule out the preferred type',()=>{
  const need={shield:1,want:2,healer:0,aid:1}
  assert.equal(choose(options,need,'balance').type,'pike')
  assert.equal(choose(options.filter(t=>t.r.cost<=14),need,'balance').type,'foot')
  assert.equal(choose(options,need,'archers').type,'bow')
  assert.equal(choose(options,{...need,shield:2},'balance').type,'aid')
  assert.equal(choose(options,{...need,shield:2,healer:1},'balance').type,'bow')
})
const M={distance:(a,b)=>Math.abs(a.x-b.x),formation:u=>options.find(t=>t.type===u.type)?.role,
  twilightUnit:(_,u)=>u,stats:u=>u.r??options.find(t=>t.type===u.type)?.r??options[0].r,
  recruitTypes:()=>options.map(t=>t.type),recruitCells:()=>[{x:2,y:1},{x:3,y:1}],explored:(_,p)=>p.x!==2}
test('Only live visible physical shooters contribute to ranged pressure',()=>{
  const enemy={side:1,type:'bow',hp:25,x:1}
  const s={fog:true,units:[enemy,{...enemy,x:2},{...enemy,hp:0},{...enemy,r:{attacks:[{magic:true,reach:3}]}}]}
  assert.equal(allocation(M,s).ranged,1)
  s.units.push({side:0,hp:40,type:'leader',x:4})
  s.gold=[11]
  assert.equal(deploy(M,s,s,'balance'),undefined)
  s.gold=[15]
  assert.deepEqual(deploy(M,s,s,'balance').action,{kind:'recruit',x:3,y:1,z:0,type:'pike'})
})
test('Reserves distinguish nearby pressure from the distant visible army and can hold a direction',()=>{
  const c={chief:{x:0},foes:[{side:1,x:6,hp:25,type:'leader'},{side:2,x:18,hp:78,type:'leader'}]}
  assert.equal(heading(M,c,'strong').side,2)
  assert.equal(heading(M,c,'near').side,1)
  assert.equal(heading(M,c,'strong',1).side,1)
  c.foes.shift()
  assert.equal(heading(M,c,'near',1).side,2)
  c.foes=[]
  assert.equal(heading(M,c,'strong'),undefined)
})
test('Do not count nonphysical attacks as actual opportunities or post-move screens',()=>{
  const frame={round:3,attacks:[0,2],sales:25,paid:30,aid:1,ward:0,recruits:['bow','aid'],
    incoming:[{seat:0,physical:true,ranged:true,covered:true,after:true},{seat:2,ranged:true,physical:false}]}
  const a=totals([frame])
  assert.deepEqual([a.physical,a.screen,a.after,a.ranged,a.screenRanged],[1,1,1,1,1])
  assert.equal(a.byAttacker[2],1)
})
const home='training/mistvale/evolution/tempo-hard/'
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const key='47f471f5fa3559e5716e5b37bc8f9702c81cf19a152db8fa0a943e93565bee59',dir=home+key+'/'
const read=f=>JSON.parse(readFileSync(dir+f+'.json'))
const pack=f=>JSON.parse(gunzipSync(readFileSync(dir+f+'.json.gz')))
test('Check training enrollment, sealed command prefixes and all four matched deployment cells',
  {skip:!existsSync(dir+'summary.json')},()=>{
    const plan=read('plan'),rows=read('rows')
    assert.equal(hash(plan),key)
    assert.equal(hash(rows),read('summary').hash)
    assert.equal(rows.length,8)
    for(const [i,r] of rows.entries()){
      const {data,log,link}=pack(r.arm+'/'+r.id)
      assert.equal(hash([key,plan.targets[i]]),r.key)
      assert.equal(hash([r.key,data,log]),link)
      assert.equal(link,r.link)
      assert.equal(hash(data.trace.slice(0,r.prefix.n)),r.prefix.hash)
      if(r.arm!=='balance')continue
      const other=pack('archers/'+r.id).data.trace
      const n=data.trace.findIndex((t,j)=>JSON.stringify(t)!==JSON.stringify(other[j]))
      const [seat,round,cmd]=data.trace[n]
      assert.equal(cmd.type,'gravepike')
      assert.deepEqual(other[n],[seat,round,{...cmd,type:'archer'}])
    }
  })
