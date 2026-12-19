// Fixed training-only panel. Every dynamic trial starts from turn one.
// The archived comparisons are never provided to the live controller.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {compileFunction} from 'node:vm'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {initial} from './mistvale-evolution-duty-tandem-check.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check,files} from './mistvale-evolution-rendezvous-play.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {reach} from './mistvale-evolution-joint-reach.mjs'

const ids=['1-92','2-13','2-76','4-24','7-88']
const book=join(root,'training/mistvale/evolution')
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-duty-hard.mjs',
  'mistvale-evolution-duty-tandem-check.mjs','mistvale-evolution-duty-flank-check.mjs',
  'mistvale-evolution-joint-reach.mjs',...files])
const bind=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
const paired='8bf8a64d5df56714c51c56c86fc1bf85adf59765c09ed236b7c0874dad185f98'

function load(){
  const db=hard(),records=db.rows.filter(t=>ids.includes(t.id))
  assert.deepEqual(records.map(t=>t.id),ids)
  const code=version(['mistvale-evolution-joint-boost-check.mjs','mistvale-evolution-joint-boost.mjs',...files])
  const bank=digest([code,db.key,records.map(t=>[t.base.hash,t.proof])])
  const original=join(book,'joint-boost',bank)
  const panel=read(join(original,'summary.json'))
  assert.equal(panel.key,bank)
  const dir=join(book,'joint-bank-check',ids.at(-1),paired)
  assert.equal(digest(read(join(dir,'plan.json'))),paired)
  const prior=read(join(dir,'rows.json'))
  assert.equal(digest(prior),read(join(dir,'summary.json')).hash)
  const tasks=records.flatMap(record=>{
    const {proof,id}=record,g=open(proof.row.config)
    let origin
    try{origin=initial(g.s)}finally{g.dispose()}
    assert.equal(origin.combat,record.base.combat)
    const full=packed(join(original,'bank',id+'.json.gz'))
    const row=panel.games.find(t=>t.style==='bank'&&t.id===id)
    assert.equal(digest(full),row.hash)
    assert.deepEqual(check(record,full),row.game)
    return Array.from({length:id===ids.at(-1)?9:1},(_,stream)=>{
      function reference(arm){
        const file=join(dir,'games',stream+'-'+arm+'.json.gz')
        const {data,link}=packed(file)
        assert.equal(link,prior[stream].links[arm])
        assert.equal(link,digest([digest([paired,stream,arm]),data]))
        return data
      }
      const base=stream?reference('base'):record.base
      const previous=stream?reference('bank'):full
      const info={stream,id,origin,proof:digest(proof),base:base.hash,previous:previous.hash}
      return {info,proof,base,previous}
    })
  })
  const plan={revision,source:db.key,bank,paired,tasks:tasks.map(t=>t.info)}
  return {tasks,plan}
}
function playOne(M,{proof,info:{origin,stream}}){
  const start=config=>{
    const g=open(config)
    try{
      assert.deepEqual(initial(g.s),origin)
      g.s.rng=offsetCombat(origin.combat,stream)
      assert.deepEqual(initial(g.s),{...origin,combat:g.s.rng})
      return g
    }catch(e){g.dispose();throw e}
  }
  const run=bind(start,play,digest,assert,adaptiveDriver,traceHash)
  return run(M,proof,ctx=>reach(M,ctx))
}
export function validate(task,data){
  const {proof,base,previous,info:{id,origin,stream}}=task,seat=proof.row.seat
  assert.equal(base.combat,offsetCombat(origin.combat,stream))
  assert.equal(base.terrain,proof.row.terrain)
  const ref={proof,base}
  const original=check(ref,{...base,events:[]}),bank=check(ref,previous),result=check(ref,data)
  assert.equal(data.events.filter(t=>t.opening).length,Number(!!data.events.length))
  if(data.events.length)assert.ok(data.events[0].opening)
  const decisions=[]
  for(const [round,events] of Map.groupBy(data.events,t=>t.round)){
    const {plan,team}=events[0]
    const {pick,plans,held,goal}=plan
    assert.deepEqual(pick,plans.reduce((a,b)=>a.value>=b.value?a:b))
    assert.equal(plans[0].n,0)
    const used=events.filter(t=>t.action.kind==='use'&&t.action.item==='tailwind')
    assert.ok(used.length<=pick.n)
    for(const id of pick.shooters)assert.ok(team.some(u=>u.id===id&&u.need<=pick.n+pick.wait))
    decisions.push({round,held,goal,...pick,used:used.length,optionCount:plans.length})
  }
  const uses=data.trace.flatMap(([k,r,a])=>k===seat&&a.kind==='use'&&a.item==='tailwind'?[r]:[])
  return {id,stream,original,bank,result,decisions,uses,sameBank:data.hash===bank.hash}
}
export function run({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {plan,tasks}=load(),key=digest(plan)
  const dir=join(book,'joint-reach-check',key)
  const sealed=verify||existsSync(join(dir,'summary.json')),unlock=sealed?()=>{}:lock(dir)
  const M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,sealed)
    const rows=[]
    for(const job of tasks){
      const {id,stream}=job.info,input=digest([key,job.info])
      const file=join(dir,'games',id+'-'+stream+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!sealed)
        const data=playOne(M,job)
        compress(file,{data,link:digest([input,data])})
      }
      const {data,link}=packed(file)
      assert.equal(link,digest([input,data]))
      const row=validate(job,data)
      rows.push({...row,link})
      console.log(JSON.stringify([id,stream,row.result.win,row.sameBank,row.uses]))
    }
    function stats(entries){
      const count=f=>entries.filter(f).length
      return {count:entries.length,base:count(t=>t.original.win),bank:count(t=>t.bank.win),
        dynamic:count(t=>t.result.win),gained:count(t=>t.result.win&&!t.original.win),
        lost:count(t=>!t.result.win&&t.original.win),sameBank:count(t=>t.sameBank)}
    }
    const summary={key,hash:digest(rows),selected:stats(rows.filter(t=>!t.stream)),
      shifted:stats(rows.filter(t=>t.stream)),scope:'Five selected training losses and eight paired combat streams on a single known case.'}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify({dir,summary}))
    return {dir,rows,summary}
  }finally{restore();unlock()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  run(values)
}
