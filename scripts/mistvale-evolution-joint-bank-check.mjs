// Confirm the archived 7-88 recovery and test its sensitivity to combat rolls.
// Stream zero was selected by search and cannot contribute to the comparison.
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
import {boost} from './mistvale-evolution-joint-boost.mjs'

const id='7-88',arms=['base','early','bank','limit3']
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-duty-hard.mjs',
  'mistvale-evolution-duty-tandem-check.mjs','mistvale-evolution-duty-flank-check.mjs',
  'mistvale-evolution-joint-boost.mjs',...files])
const bind=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
const wind=a=>a.kind==='use'&&a.item==='tailwind'

// Only the boost controller stops spending after the third use in a turn.
// Preserve crafting, stock, the threshold to launch, and the unmodified
// fallback. The paired traces below check that it really omitted the use.
export function limit3(M,ctx){
  return live=>{
    let spent=0
    const engine=Object.create(M,{usable:{value:(s,u,item,...rest)=>
      (item!=='tailwind'||spent<3)&&M.usable(s,u,item,...rest)}})
    const notify=e=>{
      if(wind(e.action))spent++
      ctx.notify(e)
    }
    return boost(engine,{...ctx,notify},undefined,'bank')(live)
  }
}
function setup(config,reference,stream){
  const g=open(config)
  try{
    assert.deepEqual(initial(g.s),reference)
    g.s.rng=offsetCombat(reference.combat,stream)
    assert.deepEqual(initial(g.s),{...reference,combat:g.s.rng})
    return g
  }catch(e){g.dispose();throw e}
}
function simulate(M,proof,reference,stream,name){
  const run=bind(config=>setup(config,reference,stream),play,digest,assert,adaptiveDriver,traceHash)
  return run(M,proof,ctx=>name==='base'?v=>ctx.fallback(v):
    name==='limit3'?limit3(M,ctx):boost(M,ctx,undefined,name))
}
function source(){
  const db=hard(),ids=['1-92','2-13','2-76','4-24',id]
  const rows=db.rows.filter(t=>ids.includes(t.id))
  assert.deepEqual(rows.map(t=>t.id),ids)
  const record=rows.at(-1),{proof,base}=record
  const code=version(['mistvale-evolution-joint-boost-check.mjs','mistvale-evolution-joint-boost.mjs',...files])
  const key=digest([code,db.key,rows.map(t=>[t.base.hash,t.proof])])
  const dir=join(root,'training/mistvale/evolution/joint-boost',key)
  const summary=read(join(dir,'summary.json'))
  assert.equal(summary.key,key)
  assert.equal(summary.revision,code)
  const witness={}
  for(const style of ['early','bank']){
    const row=summary.games.find(t=>t.id===id&&t.style===style)
    const data=packed(join(dir,style,id+'.json.gz'))
    assert.equal(row.hash,digest(data))
    assert.deepEqual(row.game,check(record,data))
    assert.equal(row.game.win,style==='bank')
    witness[style]=data
  }
  const g=open(proof.row.config)
  let origin
  try{origin=initial(g.s)}finally{g.dispose()}
  assert.equal(origin.combat,base.combat)
  assert.equal(proof.row.config.races.length,2)
  const plan={id,revision,source:key,proof:digest(proof),terrain:base.terrain,seat:proof.row.seat,
    base:base.hash,witness:digest(witness),origin,arms,streams:Array.from({length:9},(_,i)=>i)}
  return {plan,record,witness}
}
export function uses(trace,seat){
  return trace.flatMap(([k,round,a],offset)=>k===seat&&wind(a)?[{round,offset}]:[])
}
export function branch(bank,limited,seat){
  const winds=uses(bank.trace,seat),groups=Map.groupBy(winds,t=>t.round)
  const fourth=[...groups.values()].find(g=>g.length>=4)?.[3]
  if(!fourth){
    assert.deepEqual(limited,bank)
    return null
  }
  const {round,offset}=fourth
  assert.ok(bank.events.some(e=>e.offset===offset&&e.refills===4&&wind(e.action)))
  assert.deepEqual(bank.trace.slice(0,offset),limited.trace.slice(0,offset))
  assert.deepEqual(limited.trace[offset].slice(0,2),[seat,round])
  assert.equal(uses(limited.trace,seat).filter(e=>e.round===round).length,3)
  return {round,offset,prefix:traceHash(bank.trace.slice(0,offset)),instead:limited.trace[offset][2]}
}
// Replay legal commands independently for diagnostic HP. Neither player's
// live controller is given the hidden state used by this observer.
function damage(proof,reference,stream,data){
  const {seat,config}=proof.row,g=setup(config,reference,stream)
  try{
    const foe=g.s.units.find(u=>u.side!==seat&&u.type==='leader').id
    const hp=()=>g.s.units.find(u=>u.id===foe)?.hp??0
    const hits=[]
    for(const [offset,[k,round,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,round)
      const before=hp()
      g.act(a)
      if(k===seat&&(hp()!==before||a.kind==='attack'&&a.target===foe))
        hits.push({round,offset,kind:a.kind,id:a.id,before,after:hp()})
    }
    assert.deepEqual(g.result(),data.result)
    return hits
  }finally{g.dispose()}
}
function validate(source,stream,games){
  const {record:{proof,base},witness,plan}=source
  const combat=offsetCombat(plan.origin.combat,stream)
  assert.deepEqual(Object.keys(games),arms)
  assert.deepEqual(games.base.events,[])
  if(!stream){
    assert.deepEqual(games.base.trace,base.trace)
    assert.deepEqual(games.base.result,base.result)
    assert.deepEqual(games.early,witness.early)
    assert.deepEqual(games.bank,witness.bank)
  }
  const row={stream,combat}
  for(const [name,data] of Object.entries(games)){
    assert.equal(data.combat,combat)
    assert.equal(data.terrain,plan.terrain)
    const result=check({proof,base:games.base},data)
    const winds=uses(data.trace,plan.seat),hits=damage(proof,plan.origin,stream,data)
    row[name]={...result,winds,hits}
  }
  row.change=branch(games.bank,games.limit3,plan.seat)
  if(!stream){
    assert.ok(row.bank.win&&!row.early.win&&!row.base.win)
    assert.equal(row.bank.winds.length,4)
    assert.equal(row.change.offset,row.bank.winds.at(-1).offset)
  }
  return row
}
export function compare(rows){
  assert.deepEqual(rows.map(t=>t.stream),Array.from({length:9},(_,i)=>i))
  assert.equal(new Set(rows.map(t=>t.combat)).size,9)
  const fresh=rows.slice(1),count=f=>fresh.filter(f).length
  const stats={pairs:fresh.length,branches:count(t=>t.change),
    samePrefix:count(t=>t.change&&t.change.prefix===rows[0].change.prefix)}
  for(const name of arms){
    stats[name]={wins:count(t=>t[name].win),timeouts:count(t=>t[name].timeout),
      gainedByBank:count(t=>t.bank.win&&!t[name].win),lostByBank:count(t=>!t.bank.win&&t[name].win),
      both:count(t=>t.bank.win&&t[name].win),neither:count(t=>!t.bank.win&&!t[name].win),
      attackOnBranch:count(t=>t.change&&t[name].hits.some(h=>h.round===t.change.round&&h.kind==='attack'))}
  }
  return stats
}
export function run({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const src=source(),{plan}=src,key=digest(plan)
  const dir=join(root,'training/mistvale/evolution/joint-bank-check',id,key)
  const sealed=verify||existsSync(join(dir,'summary.json'))
  const M=runtime(),restore=installKnownForts(M),unlock=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const rows=[]
    for(const stream of plan.streams){
      const games={},links={}
      for(const name of arms){
        const file=join(dir,'games',stream+'-'+name+'.json.gz'),input=digest([key,stream,name])
        if(!existsSync(file)){
          assert.ok(!sealed)
          const data=simulate(M,src.record.proof,plan.origin,stream,name)
          compress(file,{data,link:digest([input,data])})
        }
        const {data,link}=packed(file)
        assert.equal(link,digest([input,data]))
        games[name]=data
        links[name]=link
      }
      const row=validate(src,stream,games)
      rows.push({...row,links})
      console.log(JSON.stringify([stream,...arms.map(name=>row[name].win)]))
    }
    const summary={key,hash:digest(rows),selected:rows[0],shifted:compare(rows)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify({dir,shifted:summary.shifted}))
    return {dir,summary,rows}
  }finally{restore();unlock()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  run(values)
}
