// Recover only archived search observations. One thread, no controller.
// The retrospective contact clock is defined by the original Shared game;
// neither it nor a branch ID, hash or outcome can enter the value vector.
import assert from 'node:assert/strict'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,compress as compressed,packed} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {panel,columns} from './mistvale-evolution-mandate-data.mjs'
import {trials as now} from './mistvale-evolution-joint-student-games.mjs'
import {trials as later} from './mistvale-evolution-entry-games.mjs'
import {trials as buy} from './mistvale-evolution-mandate-games.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['mandate-data','entry-games','joint-student-games','mandate-games','race-view','routing-games',
    'known-forts','runtime','duty-trial'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const home=join(root,'training/mistvale/evolution/horizon-value')
export const steps=[3,5]
const folder=i=>join(home,'observations',revision,'search-'+i)
export function difference(a,b,seat){
  const i=a.findIndex((v,i)=>!isDeepStrictEqual(v,b[i]))
  assert.ok(i>=0&&i<b.length)
  assert.deepEqual(a[i].slice(0,2),[seat,b[i][1]])
  assert.equal(b[i][0],seat)
  return {round:a[i][1],offset:i}
}
export function replay(M,proof,data,wanted,findContact=false){
  const {config,seat,terrain,split,rival}=proof.row
  assert.deepEqual([split,rival,terrain,data.hash],['search','v1312',data.terrain,traceHash(data.trace)])
  const g=open(config),{s}=g,seen=new Set(),n=config.races.length
  const frames={},remaining=new Set(wanted)
  let contact=null,turn=null
  try{
    assert.equal(s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(s.round,r)
      assert.equal(s.phase,'playing')
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(findContact&&contact===null&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const target=s.units.find(u=>u.id===a.target)
        const to=target&&!target.guard&&target.side>=0?(target.side+k)%n:null
        if(to!==null&&to!==k&&(k===seat||to===seat)){
          contact={round:r,offset}
          for(const h of steps)remaining.add(r-1+h)
        }
      }
      if(k===seat&&r!==turn){
        turn=r
        if(remaining.delete(r)){
          const v=g.view()
          v.config.seed=0
          const x=measure(M,v)
          assert.equal(x.round,r)
          assert.ok(Object.values(x).every(Number.isFinite))
          frames[r]={x,offset}
        }
      }
      if(!remaining.size&&(!findContact||contact))break
      g.act(a)
    }
    if(remaining.size){
      assert.notEqual(s.phase,'playing')
      const result=g.result()
      // No remnant driver is called by the read-only replay engine.
      assert.deepEqual({...result,remnantTurns:data.result.remnantTurns},data.result)
      for(const r of remaining){
        assert.ok(result.rounds<=r||result.outAt[seat]!==null&&result.outAt[seat]<=r)
        frames[r]={resolved:result.winner===seat}
      }
    }
    return {frames,contact}
  }finally{g.dispose()}
}

function collect(index){
  assert.ok([2,3,4].includes(index))
  const group='search-'+index
  const t=panel(index),p=readPanel('search',index)
  const reps=[[now,'student'],[later,'defer'],[buy,'swap']].map(([trial,mode])=>[trial,trial.readTrial(group,mode)])
  const plan={revision,index,steps,source:t.summary.hash,control:p.book.hash,trials:reps.map(([,q])=>q.summary.hash)}
  assert.equal(t.plan.panel,p.book.hash)
  function get(j){
    const row=t.rows[j],task=p.env.input.tasks[j],proof=p.env.input.load(task)
    const {data,row:actual}=load(p.env,task)
    const shared=data.shared??data.base
    assert.deepEqual(actual,p.book.rows[j])
    assert.deepEqual([row.i,row.seat,row.players,row.key],[task.i,task.seat,task.players,actual.terrain])
    const trials=reps.map(([exp,q])=>{
      const old=q.jobs[j],u=exp.unpack(old)
      assert.equal(old.base.hash,shared.hash)
      assert.deepEqual(old.proof,proof)
      assert.deepEqual(u.row,q.rows[j])
      return u.data
    })
    const arms=[shared,trials[0],trials[1],data.base,trials[2]],seen=new Set(),unique=[]
    for(const [k,g] of arms.entries()){
      assert.deepEqual([g.hash,g.result.winner===task.seat,g.combat,g.terrain],
        [row.games[k].hash,row.games[k].win,shared.combat,row.key])
      if(seen.has(g.hash))continue
      seen.add(g.hash)
      unique.push({arm:columns[k],data:g})
    }
    return {task,proof,unique}
  }
  return {plan,get,expected:t.rows}
}
function extract(M,{task,proof,unique}){
  const {seat}=task,roots=[],wanted=unique.map(()=>new Set())
  for(const [a,{data:x}] of unique.entries())for(let b=a+1;b<unique.length;b++){
    const d=difference(x.trace,unique[b].data.trace,seat)
    roots.push({a,b,...d})
    for(const h of steps)for(const j of [a,b])wanted[j].add(d.round+h)
  }
  const baseline=replay(M,proof,unique[0].data,wanted[0],true)
  const contact=baseline.contact
  const branches=unique.map(({arm,data},j)=>{
    if(contact)for(const h of steps)wanted[j].add(contact.round-1+h)
    const {frames}=j?replay(M,proof,data,wanted[j]):baseline
    return {arm,hash:data.hash,frames,win:data.result.winner===seat}
  })
  return {...task,key:proof.row.terrain,contact,roots,branches}
}
export function readData(index){
  assert.ok([2,3,4].includes(index))
  const dir=folder(index),plan=read(join(dir,'plan.json')),seal=read(join(dir,'summary.json'))
  assert.deepEqual([plan.revision,plan.index,plan.source,seal.plan],[revision,index,panel(index).summary.hash,digest(plan)])
  const rows=seal.links.map((link,j)=>{
    const row=packed(join(dir,'seats',j+'.json.gz'))
    assert.equal(link,digest([seal.plan,j,row]))
    return row
  })
  assert.equal(rows.length,108)
  assert.equal(new Set(rows.map(t=>t.key)).size,36)
  return {plan,rows,seal}
}
export function generate(index,verify=false){
  const dir=folder(index),sealed=verify||existsSync(join(dir,'summary.json'))
  const {plan,get,expected}=collect(index),key=digest(plan),links=[]
  write(dir,'plan',plan,sealed)
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(let j=0;j<108;j++){
      const file=join(dir,'seats',j+'.json.gz'),stored=existsSync(file)
      if(verify||!stored){
        assert.ok(stored||!sealed)
        const row=extract(M,get(j))
        if(!stored)compressed(file,row)
        else assert.equal(digest(row),digest(packed(file)))
      }
      const row=packed(file)
      assert.deepEqual([row.i,row.seat,row.key],[expected[j].i,expected[j].seat,expected[j].key])
      links.push(digest([key,j,row]))
      if((j+1)%18===0)console.log('search-'+index,j+1+'/108')
    }
    write(dir,'summary',{plan:key,links},sealed)
    return readData(index)
  }finally{undo()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string',default:'2,3,4'},verify:{type:'boolean'}}})
  for(const i of v.index.split(',').map(Number))generate(i,v.verify)
}
