import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {M,dir} from '../scripts/mistvale-v10-runtime.mjs'
import {wide10} from '../scripts/mistvale-v10-drills.mjs'

const read=name=>readFileSync(new URL(name,dir),'utf8').replaceAll('\r\n','\n')
const hash=str=>createHash('sha256').update(str).digest('hex')
const fit=JSON.parse(read('fit.json'))
const rows=name=>read(name+'.jsonl').trim().split('\n').map(JSON.parse)
const training=[...rows('capped'),...rows('supply')],sentry=rows('sentry')

test('V10 fits only the original training replays, with frozen weights',()=>{
  for(const [name,digest] of Object.entries(fit.provenance))assert.equal(hash(read(name+'.jsonl')),digest)
  assert.equal(hash(JSON.stringify(M.v10Model)),fit.sha256)
  assert.equal(M.v10Model.advantages.length,7)
  assert.equal(M.v10Model.risk.trees.length,32)
  const unique=new Set([...training,...sentry].map(r=>r.i))
  assert.equal(unique.size,168)
  assert.equal(new Set([...training,...sentry].map(r=>r.opening)).size,unique.size)
  assert.ok([...unique].every(i=>i>=12000&&i<14500))
  assert.throws(()=>wide10(-1))
  assert.throws(()=>wide10(16000))
})

test('V10 retains all seven options and legal use of town slots on every paired opening',()=>{
  const groups=Map.groupBy(training,x=>x.i)
  assert.equal(groups.size,60)
  const chosen=[]
  for(const [i,g] of groups){
    assert.deepEqual(g.map(r=>r.k),[0,1,2,3,4,5,6])
    const {s,meta}=wide10(i)
    const x=M.v10Context(s)
    assert.equal(meta.fog,'all')
    assert.equal(meta.sides,4)
    assert.ok([2,3].includes(x[0])&&[1,2].includes(x[1]))
    const opening=hash(JSON.stringify(s))
    for(const r of g){
      assert.deepEqual(r.x,x)
      assert.equal(r.opening,opening)
      assert.equal(r.log.length,r.rounds)
      for(const [town,trade] of r.log)assert.ok(town>=trade&&town<=x[0]&&trade<=x[1])
      assert.equal(r.decisive,r.won&&r.rounds*5<=r.limit*2&&r.losses<=1&&r.max>0&&r.hp*4>=r.max*3)
    }
    const option=M.v10Choice(x,M.v10Model)
    assert.equal(option,fit.options.find(([id])=>id===i)[1])
    chosen.push(g[option])
  }
  assert.equal(chosen.filter(r=>r.won).length,fit.optionFit.wins)
  assert.equal(chosen.reduce((n,r)=>n+r.losses,0),fit.optionFit.losses)
  assert.equal(fit.optionFit.wins,groups.size)
  assert.ok(fit.optionFit.losses<fit.limited[0].losses)
})

test('V10 predicts next-reply losses on a separate block and beats the constant prior',()=>{
  const check=sentry.filter(r=>r.i>=13000)
  assert.equal(check.length,36)
  const obs=check.flatMap(r=>r.exposure)
  assert.equal(obs.length,fit.validation.units)
  let error=0,dead=0
  for(const record of obs){
    assert.equal(record.length,22)
    const p=M.v10Risk(record.slice(0,-1),M.v10Model.risk)
    const target=record.at(-1)
    assert.ok(p>=0&&p<=1&&[0,1].includes(target))
    error+=(p-target)**2
    dead+=target
  }
  assert.equal(dead,fit.validation.deaths)
  assert.equal(Math.round(error/obs.length*1e6)/1e6,fit.validation.brier)
  assert.ok(fit.validation.brier<fit.validation.flatBrier)
})

test('V10 keeps the reserve opening and does not mutate the live board during selection',()=>{
  const {s}=wide10(12000)
  const before=structuredClone(s)
  const reserved=M.v10Guide(s,0),screen=M.v10Turn(s)
  assert.equal(screen.plan.name,'screen')
  assert.deepEqual(screen.next(s),reserved.next(s))
  assert.deepEqual(s,before)
  assert.throws(()=>M.v10Guide(s,10))
})

test('two-action specialization learns from paired games and keeps every opening separate from the audit panels',()=>{
  const coast=rows('coast'),hills=rows('highland'),contact=rows('contact')
  assert.deepEqual([coast.length,hills.length,contact.length],[96,96,52])
  const all=[...training,...coast,...hills,...contact]
  const groups=Map.groupBy(all,r=>r.i)
  assert.equal(groups.size,108)
  const selected=[]
  for(const [index,options] of groups){
    const {s}=wide10(index)
    const k=M.v10Opening(s,M.v10Model)
    const row=options.find(r=>r.k===k)
    assert.ok(row&&index<15000)
    assert.equal(row.opening,hash(JSON.stringify(s)))
    assert.equal(fit.selectedOptions.find(x=>x[0]===index)[1],k)
    assert.ok(row.won)
    selected.push(row)
    for(const r of options){
      assert.equal(r.opening,row.opening)
      assert.deepEqual(r.x,row.x)
      assert.ok(r.log.every(([town,trades])=>town<=r.x[0]&&trades<=r.x[1]&&trades<=town))
    }
  }
  assert.equal(selected.reduce((n,r)=>n+r.losses,0),fit.selected.losses)
  for(const [name,options] of Object.entries(M.v10Model.local)){
    assert.ok(['coast','highland'].includes(name))
    assert.equal(options.length,4)
    for(const cell of options)for(const row of cell){
      assert.ok(Number.isFinite(row.q)&&row.wins>=0&&row.wins<=6)
      assert.ok(M.v10Names[row.k])
    }
  }
})

test('coastal breakout and interception adapt to visible contact across turns',()=>{
  for(const [i,k] of [[12052,8],[12066,9]]){
    const {s}=wide10(i)
    let guard=0,march=0
    while(s.phase==='playing'&&s.round<=6){
      const round=s.round
      const c=M.v7Context(M.v4Visible(s))
      const near=c.foes.some(u=>M.distance(c.chief,u)<=5)
      // The initial guard expires after five turns even when still outnumbered.
      const hold=round<=5&&(round===1||c.line.length<7||(k===8?near:!c.foes.length))
      const control=M.v10Turn(s)
      assert.equal(control.index,k)
      const reference=M.v10Guide(s,hold?5:3)
      if(hold)++guard
      else ++march
      let steps=0
      do{
        const a=s.side?M.ai(s):control.next(s)
        if(!s.side)assert.deepEqual(a,reference.next(s))
        assert.ok(a&&M.act(s,a)&&++steps<=6*s.units.length+150)
      }while(s.phase==='playing'&&s.round===round)
      assert.ok(M.valid(s))
    }
    assert.ok(guard&&march)
  }
})
