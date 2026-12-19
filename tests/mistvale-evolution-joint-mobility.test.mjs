import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {movementTurn,mobility,repeat,extended,warning,signals,replay} from '../scripts/mistvale-evolution-joint-mobility.mjs'
import {cohort} from '../scripts/mistvale-evolution-joint-audit.mjs'
import {dir} from '../scripts/mistvale-evolution-duty-games.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

const source=join(dir,'joint-audit','5b088c216ca486e66a4845a03faa8b18b580f474cdf49f0babccd58e8e74c462','rows.json')
test('refill must change the right actor and precede another move',()=>{
  const team=[{id:3,side:0,hp:20,x:0,y:0,mp:7},{id:8,side:0,hp:20,x:5,y:0,mp:1}]
  const [chief,wing]=team,log=movementTurn(team)
  const resolve=log.before(team,{kind:'use',id:3,item:'tailwind'},4)
  wing.mp=7
  resolve()
  assert.equal(mobility(log.evidence(wing)),false)
  log.record(chief,{kind:'move',x:3,y:0},5)
  assert.equal(mobility(log.evidence(chief)),false)
  log.record(wing,{kind:'move',x:12,y:0},6)
  wing.x=12
  const proof=log.evidence(wing)
  assert.deepEqual(proof.boosts,[{offset:4,item:'tailwind',via:3,gain:6}])
  assert.equal(proof.from.x,5)
  assert.ok(extended({...proof,bound:7,launchGap:8}))
  assert.ok(!extended({...proof,bound:8,launchGap:8}))
  assert.equal(mobility(movementTurn(team).evidence(wing)),false)
})
test('an action reset is not a repeat unless the unit attacked before it',()=>{
  const u={id:2,side:0,hp:22,x:2,y:5,mp:0,acted:true}
  const log=movementTurn([u])
  const use={kind:'use',item:'skyhorn',id:2}
  for(const offset of [1,3]){
    u.acted=true
    const resolve=log.before([u],use,offset)
    u.acted=false
    resolve()
    assert.equal(repeat(log.evidence(u)),offset===3)
    log.record(u,{kind:'attack'},offset+1)
  }
  assert.equal(log.evidence(u).resets.length,1)
  assert.equal(mobility(log.evidence(u)),false)
})
test('public supply warnings cannot read enemy inventories, RNG or unknown plots',()=>{
  const m={rules:{victory:'leaders'},economy:{plots:[{x:10},{x:40}]}}
  const M={v4Visible:v=>v,mapOf:()=>m,explored:(_,u)=>u.x<30,distance:(u,v)=>Math.abs(u.x-v.x),
    stats:u=>u,abilities:()=>[],formation:()=>null}
  const foe={side:1,x:20,reach:2,hp:40,mp:5}
  const v={fog:true,round:7,units:[{side:0,type:'leader',hp:46,x:0},foe,{...foe,x:40,get mp(){throw Error('hidden unit')}}],
    eco:{sites:[{type:'sanctum',side:1,level:3,branch:1}]}}
  Object.defineProperty(v.eco.sites,1,{get(){throw Error('hidden building')}})
  for(const k of ['bag','rng','config'])Object.defineProperty(v,k,{get(){throw Error(k)}})
  const t=warning(M,v)
  assert.deepEqual([t.legs,t.shrineLegs,t.likely,t.supply,t.exposed],[4,4,false,true,true])
  v.eco.sites[0].branch=2
  assert.equal(warning(M,v).supply,false)
  v.round=11
  assert.equal(warning(M,v).exposed,false)
})
test('early rush is verified from an actual archived two-strike kill',
  {skip:!existsSync(source)&&'Optional historical audit'},()=>{
    const labels=read(source).find(t=>t.id==='2-13'),record=cohort().rows.find(t=>t.id===labels.id)
    const engine=runtime(),restore=installKnownForts(engine)
    try{
      const r=replay(engine,record,labels),s=signals([r]),cycle=r.cycles.at(-1)
      assert.equal(cycle.hits.length,2)
      assert.equal(cycle.hits[0].boosts.length,3)
      assert.equal(cycle.hits[1].resets.length,1)
      assert.equal(s.fatal.repeated,1)
      assert.equal(s.firstTurn.beyond,1)
      assert.equal(s.warning.near.atDeath,0)
      assert.equal(s.warning.unguardedOpening.atDeath,1)
    }finally{restore()}
  })

test('only 22 out of 61 original losses have proven strikes beyond nominal range',
  {skip:!existsSync(join(dir,'joint-audit','5b088c216ca486e66a4845a03faa8b18b580f474cdf49f0babccd58e8e74c462',
    'mobility','89f6c8c040d84e44a695aec6651c3c0787119a744e1fc6eba97b1188d48a096c','rows.json'))&&'Optional mobility archive'},()=>{
    const data=join(dir,'joint-audit','5b088c216ca486e66a4845a03faa8b18b580f474cdf49f0babccd58e8e74c462',
      'mobility','89f6c8c040d84e44a695aec6651c3c0787119a744e1fc6eba97b1188d48a096c')
    const rows=read(join(data,'rows.json')),s=signals(rows)
    assert.deepEqual(s,read(join(data,'summary.json')).stats.all)
    assert.deepEqual([s.maps,s.intervals,s.heavyWithinTwo,s.heavyWithinThree],[61,1143,46,53])
    assert.deepEqual([s.all.beyond,s.lord.beyond,s.fatal.beyond],[22,17,12])
    const missed=rows.filter(t=>!t.cycles.at(-1).opening.likely)
    assert.equal(missed.length,7)
    assert.deepEqual(missed.filter(t=>t.cycles.at(-1).opening.exposed).map(t=>t.id),
      ['1-92','2-13','2-76','4-24','7-88'])
    assert.equal(missed.filter(t=>t.cycles.at(-1).opening.visible===0).length,2)
    const widened=rows.flatMap(t=>t.cycles.filter(c=>c.opening.exposed||(c.opening.legs??Infinity)<=2))
    assert.equal(widened.length,450)
    assert.ok(rows.every(t=>widened.includes(t.cycles.at(-1))))
  })
